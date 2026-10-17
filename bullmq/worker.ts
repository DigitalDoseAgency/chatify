import { Worker, type Job, UnrecoverableError } from "bullmq";
import { getRedisConfig } from "./redis";
import {
  CAMPAIGN_QUEUE_NAME,
  type CampaignMessageJobData,
  type CampaignJobResult,
} from "./types";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  getCampaignMessageById,
  markCampaignMessageProcessing,
  markCampaignMessageSent,
  markCampaignMessageRetrying,
  markCampaignMessageFailed,
  getCampaignMessageStats,
  resetProcessingCampaignMessagesToPending,
} from "@/lib/db/queries/campaign-messages";
import {
  getCampaignById,
  updateCampaignStatus,
} from "@/lib/db/queries/campaigns";
import { sendWhatsAppCampaignMessage } from "@/lib/meta/messages";

/**
 * Concurrency & Rate Limit Configuration
 * Ensures we do not overwhelm Meta WhatsApp Cloud API (standard tier ~80 msgs/sec).
 */
const WORKER_CONCURRENCY = parseInt(
  process.env.BULLMQ_CONCURRENCY || "5",
  10,
);
const RATE_LIMIT_MAX = parseInt(
  process.env.BULLMQ_RATE_LIMIT_MAX || "10",
  10,
);
const RATE_LIMIT_DURATION_MS = parseInt(
  process.env.BULLMQ_RATE_LIMIT_DURATION_MS || "1000",
  10,
);

/**
 * Core processor for an individual campaign message.
 * Can be invoked by BullMQ workers or by in-process fallback dispatchers.
 */
export async function processSingleCampaignMessage(
  data: CampaignMessageJobData,
  opts?: { attempts?: number; currentAttempt?: number },
): Promise<CampaignJobResult> {
  const {
    campaignId,
    userId,
    campaignMessageId,
    customerPhoneNumber,
    recipientName,
    templateData,
    templateVariables,
    demographics,
  } = data;

  const timestamp = new Date().toISOString();

  // 1. Check Campaign Status in DB: Do not send if paused or cancelled
  const campaign = await getCampaignById(campaignId);
  if (!campaign || campaign.status === "inactive") {
    console.log(
      `[Worker]: Campaign ${campaignId} is currently paused or inactive. Message ${campaignMessageId} retained in pending status.`,
    );
    await resetProcessingCampaignMessagesToPending(campaignId);
    return {
      success: false,
      campaignMessageId,
      customerPhoneNumber,
      skipped: true,
      error: "Campaign is currently paused or inactive.",
      timestamp,
    };
  }

  // 2. Idempotency Check: Verify current message state from DB
  const existingMsg = await getCampaignMessageById(campaignMessageId);
  if (!existingMsg) {
    console.warn(
      `[Worker]: Campaign message record ${campaignMessageId} not found in DB. Skipping.`,
    );
    return {
      success: false,
      campaignMessageId,
      customerPhoneNumber,
      skipped: true,
      error: "Message record not found in database.",
      timestamp,
    };
  }

  // If already sent or delivered, prevent duplicate WhatsApp dispatch
  if (
    existingMsg.status === "sent" ||
    existingMsg.status === "delivered" ||
    existingMsg.status === "read"
  ) {
    console.log(
      `[Worker]: Message ${campaignMessageId} to ${customerPhoneNumber} already marked as "${existingMsg.status}". Skipping duplicate send.`,
    );
    return {
      success: true,
      campaignMessageId,
      customerPhoneNumber,
      metaMessageId: existingMsg.metaMessageId || undefined,
      skipped: true,
      timestamp,
    };
  }

  // 3. Mark database record as 'processing'
  await markCampaignMessageProcessing(campaignMessageId);

  // 4. Fetch User's WhatsApp Business API Credentials
  const credentials = await getBusinessCredentialsByUserId(userId);
  if (!credentials || !credentials.phoneNumberId || !credentials.accessToken) {
    const errorMsg =
      "WhatsApp Business API credentials (phone_number_id or access_token) not found. Please connect your WhatsApp account.";
    await markCampaignMessageFailed(campaignMessageId, errorMsg);
    // UnrecoverableError tells BullMQ to immediately fail without retrying
    throw new UnrecoverableError(errorMsg);
  }

  // 5. Dispatch message via Meta WhatsApp Cloud API / Marketing Messages API
  const dispatchResult = await sendWhatsAppCampaignMessage({
    phoneNumberId: credentials.phoneNumberId,
    accessToken: credentials.accessToken,
    to: customerPhoneNumber,
    category: data.category || templateData?.category,
    optimizationSpec: data.optimizationSpec,
    templateData,
    templateVariables: (templateVariables as Record<string, string>) || null,
    recipientName,
    contactCategory: (demographics?.category as string) || null,
    demographics,
  });

  // 6. Handle Successful Delivery
  if (dispatchResult.success) {
    await markCampaignMessageSent(
      campaignMessageId,
      dispatchResult.metaMessageId,
    );

    // Check if campaign broadcast is fully complete
    try {
      const stats = await getCampaignMessageStats(campaignId);
      if (stats.isCompleted) {
        const finalStatus = stats.sent > 0 || stats.delivered > 0 ? "completed" : "failed";
        await updateCampaignStatus(campaignId, finalStatus);
        console.log(
          `[Worker]: Campaign ${campaignId} broadcast completed. Status: "${finalStatus}". Total: ${stats.total}, Dispatched: ${stats.sent + stats.delivered}, Failed: ${stats.failed}.`,
        );
      }
    } catch (statsErr) {
      console.warn("[Worker]: Error checking campaign completion:", statsErr);
    }

    return {
      success: true,
      campaignMessageId,
      customerPhoneNumber,
      metaMessageId: dispatchResult.metaMessageId,
      timestamp,
    };
  }

  // 7. Handle Failures & Retry Lifecycle
  const errorMsg = dispatchResult.error || "WhatsApp Cloud API dispatch failed";
  const maxAttempts = opts?.attempts || 3;
  const currentAttempt = opts?.currentAttempt || 1;

  if (dispatchResult.isPermanentFailure) {
    // Permanent failure (e.g. invalid phone number, template not found, token revoked)
    console.error(
      `[Worker]: Permanent failure for ${customerPhoneNumber}: ${errorMsg}. Halting retries.`,
    );
    await markCampaignMessageFailed(campaignMessageId, errorMsg);
    throw new UnrecoverableError(errorMsg);
  }

  // Temporary failure (e.g. rate limit, 5xx server error, network timeout)
  if (currentAttempt < maxAttempts) {
    console.warn(
      `[Worker]: Temporary failure for ${customerPhoneNumber} (Attempt ${currentAttempt}/${maxAttempts}): ${errorMsg}. Retrying...`,
    );
    await markCampaignMessageRetrying(
      campaignMessageId,
      errorMsg,
      currentAttempt,
    );
    return {
      success: false,
      campaignMessageId,
      customerPhoneNumber,
      error: errorMsg,
      isRateLimit: dispatchResult.isRateLimit,
      timestamp,
    };
  } else {
    // Final attempt failed
    console.error(
      `[Worker]: Exhausted all ${maxAttempts} retry attempts for ${customerPhoneNumber}: ${errorMsg}`,
    );
    await markCampaignMessageFailed(campaignMessageId, errorMsg);
    return {
      success: false,
      campaignMessageId,
      customerPhoneNumber,
      error: errorMsg,
      isPermanentFailure: true,
      isRateLimit: dispatchResult.isRateLimit,
      timestamp,
    };
  }
}

/**
 * BullMQ Job Processor wrapper
 */
export async function processCampaignMessageJob(
  job: Job<CampaignMessageJobData, CampaignJobResult>,
): Promise<CampaignJobResult> {
  return processSingleCampaignMessage(job.data, {
    attempts: job.opts.attempts || 3,
    currentAttempt: job.attemptsMade + 1,
  });
}

/**
 * Creates and initializes the BullMQ Campaign Worker instance
 */
export function createCampaignWorker(): Worker<
  CampaignMessageJobData,
  CampaignJobResult
> {
  const worker = new Worker<CampaignMessageJobData, CampaignJobResult>(
    CAMPAIGN_QUEUE_NAME,
    async (job) => processCampaignMessageJob(job),
    {
      connection: getRedisConfig(),
      concurrency: WORKER_CONCURRENCY,
      limiter: {
        max: RATE_LIMIT_MAX,
        duration: RATE_LIMIT_DURATION_MS,
      },
    },
  );

  worker.on("ready", () => {
    console.log(
      `[BullMQ Worker]: Listening on "${CAMPAIGN_QUEUE_NAME}" (Concurrency: ${WORKER_CONCURRENCY}, RateLimit: ${RATE_LIMIT_MAX} msg/${RATE_LIMIT_DURATION_MS}ms)`,
    );
  });

  worker.on("error", (err) => {
    console.error("[BullMQ Worker Error]:", err);
  });

  return worker;
}
