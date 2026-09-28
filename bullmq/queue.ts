import { Queue, type JobsOptions } from "bullmq";
import { getRedisConfig, redisConnection, testRedisConnection } from "./redis";
import { processSingleCampaignMessage } from "./worker";
import {
  CAMPAIGN_QUEUE_NAME,
  type CampaignMessageJobData,
  type CampaignJobResult,
  type QueueHealthStats,
} from "./types";
import {
  getCampaignByIdAndUser,
  updateCampaignStatus,
} from "@/lib/db/queries/campaigns";
import { getTargetAudienceContacts } from "@/lib/db/queries/contacts";
import {
  bulkInsertCampaignMessages,
  getCampaignMessages,
  getFailedCampaignMessages,
  resetFailedCampaignMessagesToPending,
} from "@/lib/db/queries/campaign-messages";
import { type NewCampaignMessage } from "@/lib/db/schema";
import { cleanPhoneNumber } from "@/lib/meta/constants";
import { startCampaignDispatch } from "@/lib/campaigns/campaign-dispatcher";

const globalForQueue = globalThis as unknown as {
  campaignQueueInstance: Queue<CampaignMessageJobData, CampaignJobResult> | undefined;
};

const DEFAULT_JOB_OPTIONS: JobsOptions = {
  // Retry 3 times with exponential backoff on temporary failures (2s, 4s, 8s)
  attempts: parseInt(process.env.BULLMQ_MAX_RETRIES || "3", 10),
  backoff: {
    type: "exponential",
    delay: parseInt(process.env.BULLMQ_BACKOFF_DELAY_MS || "2000", 10),
  },
  // Keep completed jobs for 24 hours (max 5000)
  removeOnComplete: {
    count: 5000,
    age: 24 * 3600,
  },
  // Keep failed jobs for 7 days (max 10000)
  removeOnFail: {
    count: 10000,
    age: 7 * 24 * 3600,
  },
};

/**
 * Singleton instance of BullMQ Campaign Messages Queue
 */
export const campaignQueue: Queue<CampaignMessageJobData, CampaignJobResult> =
  globalForQueue.campaignQueueInstance ??
  new Queue<CampaignMessageJobData, CampaignJobResult>(CAMPAIGN_QUEUE_NAME, {
    connection: getRedisConfig(),
    defaultJobOptions: DEFAULT_JOB_OPTIONS,
  });

if (process.env.NODE_ENV !== "production") {
  globalForQueue.campaignQueueInstance = campaignQueue;
}

/**
 * Enqueue bulk messages for a WhatsApp Campaign
 * 1. Fetches campaign details and target contacts matching demographic criteria
 * 2. Prepares campaign_messages records in database with 'pending' status
 * 3. Enqueues deterministic BullMQ jobs for asynchronous sending
 * 4. Updates campaign status to 'active'
 */
export async function enqueueCampaignMessages(
  campaignId: string,
  userId: string,
): Promise<{
  success: boolean;
  totalRecipients: number;
  enqueuedJobs: number;
  message?: string;
}> {
  // 1. Verify Campaign ownership
  const campaign = await getCampaignByIdAndUser(campaignId, userId);
  if (!campaign) {
    throw new Error("Campaign not found or unauthorized.");
  }

  // 2. Fetch target audience contacts
  const customPhoneNumbers =
    ((campaign.whatsappTemplateData as Record<string, unknown>)
      ?.customPhoneNumbers as string[]) || [];

  const criteria = {
    category: Array.isArray(campaign.category)
      ? (campaign.category as string[])
      : null,
    gender: campaign.gender,
    ageRange: campaign.ageRange,
    customPhoneNumbers,
  };

  const targetContacts = await getTargetAudienceContacts(userId, criteria);

  if (!targetContacts || targetContacts.length === 0) {
    throw new Error(
      "No contacts matched the audience filters for this campaign. Please add contacts or adjust target criteria.",
    );
  }

  // 3. Check for existing messages to prevent duplicate initialization
  const existingMessages = await getCampaignMessages(campaignId, 10000, 0);
  const existingPhoneSet = new Set(
    existingMessages.map((m) => cleanPhoneNumber(m.customerPhoneNumber)),
  );

  // Filter out any contacts already created for this campaign
  const contactsToInsert = targetContacts.filter(
    (c) => !existingPhoneSet.has(cleanPhoneNumber(c.phoneNumber)),
  );

  let allCampaignMessages = [...existingMessages];

  if (contactsToInsert.length > 0) {
    const recordsToInsert: NewCampaignMessage[] = contactsToInsert.map((contact) => ({
      campaignId,
      customerPhoneNumber: cleanPhoneNumber(contact.phoneNumber) || contact.phoneNumber.trim(),
      status: "pending",
      demographics: {
        name: contact.name,
        category: contact.category,
        age: contact.age,
        gender: contact.gender,
        location: contact.location,
        company: contact.company,
      },
    }));

    const inserted = await bulkInsertCampaignMessages(recordsToInsert);
    allCampaignMessages = [...allCampaignMessages, ...inserted];
  }

  // 4. Prepare BullMQ Jobs
  // Only queue messages that are 'pending' or 'retrying'
  const pendingMessages = allCampaignMessages.filter(
    (m) => m.status === "pending" || m.status === "retrying",
  );

  if (pendingMessages.length === 0) {
    return {
      success: true,
      totalRecipients: allCampaignMessages.length,
      enqueuedJobs: 0,
      message: "All recipients for this campaign have already been processed.",
    };
  }

  const templateData = (campaign.whatsappTemplateData ||
    null) as CampaignMessageJobData["templateData"];
  const templateVariables = (campaign.whatsappTemplateVariables ||
    null) as Record<string, unknown> | null;
  const optOutKeywords = Array.isArray(campaign.optOutKeywords)
    ? (campaign.optOutKeywords as string[])
    : ["STOP", "UNSUBSCRIBE"];

  const jobs = pendingMessages.map((msg) => {
    const demo = (msg.demographics || {}) as Record<string, unknown>;
    const jobData: CampaignMessageJobData = {
      campaignId,
      userId,
      campaignMessageId: msg.id,
      customerPhoneNumber: msg.customerPhoneNumber,
      recipientName: (demo.name as string) || null,
      templateData,
      templateVariables,
      demographics: demo,
      optOutKeywords,
    };

    return {
      name: `send-msg-${msg.customerPhoneNumber}`,
      data: jobData,
      opts: {
        // Deterministic unique Job ID prevents duplicate jobs in Redis
        jobId: `campaign:${campaignId}:msg:${msg.id}`,
      },
    };
  });

  // 5. Add jobs: Use BullMQ Redis if available, or fallback to in-process adaptive dispatcher
  let queueMethod = "BullMQ Queue";
  const redisTest = await testRedisConnection();

  if (redisTest.connected) {
    await campaignQueue.addBulk(jobs);
    console.log(`[Queue]: Enqueued ${jobs.length} jobs to BullMQ Redis.`);
  } else {
    queueMethod = "Adaptive Throttled Dispatcher";
    console.log(
      `[Queue]: Redis server is offline (${redisTest.error}). Executing broadcast via adaptive throttled dispatcher.`,
    );
    await startCampaignDispatch(campaignId, userId);
  }

  // 6. Update Campaign Status to 'active'
  await updateCampaignStatus(campaignId, "active");

  return {
    success: true,
    totalRecipients: allCampaignMessages.length,
    enqueuedJobs: jobs.length,
    message: `Dispatched ${jobs.length} messages via ${queueMethod}.`,
  };
}

/**
 * Re-enqueues only failed messages for a given campaign
 */
export async function retryFailedCampaignMessages(
  campaignId: string,
  userId: string,
): Promise<{
  success: boolean;
  retriedCount: number;
  message?: string;
}> {
  const campaign = await getCampaignByIdAndUser(campaignId, userId);
  if (!campaign) {
    throw new Error("Campaign not found or unauthorized.");
  }

  const failedMessages = await getFailedCampaignMessages(campaignId);
  if (!failedMessages.length) {
    return {
      success: true,
      retriedCount: 0,
      message: "No failed messages found to retry.",
    };
  }

  // Reset failed messages in DB back to 'pending'
  await resetFailedCampaignMessagesToPending(campaignId);

  const templateData = (campaign.whatsappTemplateData ||
    null) as CampaignMessageJobData["templateData"];
  const templateVariables = (campaign.whatsappTemplateVariables ||
    null) as Record<string, unknown> | null;
  const optOutKeywords = Array.isArray(campaign.optOutKeywords)
    ? (campaign.optOutKeywords as string[])
    : ["STOP", "UNSUBSCRIBE"];

  const retryTimestamp = Date.now();
  const jobs = failedMessages.map((msg) => {
    const demo = (msg.demographics || {}) as Record<string, unknown>;
    const jobData: CampaignMessageJobData = {
      campaignId,
      userId,
      campaignMessageId: msg.id,
      customerPhoneNumber: msg.customerPhoneNumber,
      recipientName: (demo.name as string) || null,
      templateData,
      templateVariables,
      demographics: demo,
      optOutKeywords,
    };

    return {
      name: `retry-msg-${msg.customerPhoneNumber}`,
      data: jobData,
      opts: {
        jobId: `campaign:${campaignId}:msg:${msg.id}:retry:${retryTimestamp}`,
      },
    };
  });

  const redisTest = await testRedisConnection();
  if (redisTest.connected) {
    await campaignQueue.addBulk(jobs);
    await updateCampaignStatus(campaignId, "active");
  } else {
    await startCampaignDispatch(campaignId, userId);
  }

  return {
    success: true,
    retriedCount: jobs.length,
    message: `Re-enqueued ${jobs.length} failed messages for retry.`,
  };
}

/**
 * Get current Queue Health Statistics and job counts
 */
export async function getQueueHealth(): Promise<QueueHealthStats> {
  try {
    const isPaused = await campaignQueue.isPaused();
    const counts = await campaignQueue.getJobCounts(
      "waiting",
      "active",
      "completed",
      "failed",
      "delayed",
    );

    return {
      queueName: CAMPAIGN_QUEUE_NAME,
      isRedisConnected: true,
      waiting: counts.waiting || 0,
      active: counts.active || 0,
      completed: counts.completed || 0,
      failed: counts.failed || 0,
      delayed: counts.delayed || 0,
      paused: isPaused,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Redis connection error";
    console.error("[Queue Health Error]:", errorMsg);
    return {
      queueName: CAMPAIGN_QUEUE_NAME,
      isRedisConnected: false,
      waiting: 0,
      active: 0,
      completed: 0,
      failed: 0,
      delayed: 0,
      paused: false,
    };
  }
}
