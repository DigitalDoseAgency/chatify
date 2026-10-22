import { Queue, type JobsOptions } from "bullmq";
import { getRedisConfig } from "./redis";

export const BILLING_QUEUE_NAME = "billing-events";

export interface BillingWebhookJobData {
  eventId: string;
  eventType: string;
  payload: Record<string, unknown>;
  receivedAt: string;
}

export interface BillingJobResult {
  success: boolean;
  eventId: string;
  eventType: string;
  subscriptionId?: string;
  userId?: string;
  error?: string;
}

const globalForQueue = globalThis as unknown as {
  billingQueueInstance: Queue<BillingWebhookJobData, BillingJobResult> | undefined;
};

const DEFAULT_BILLING_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 2000,
  },
  removeOnComplete: {
    count: 2000,
    age: 24 * 3600,
  },
  removeOnFail: {
    count: 5000,
    age: 7 * 24 * 3600,
  },
};

export const billingQueue: Queue<BillingWebhookJobData, BillingJobResult> =
  globalForQueue.billingQueueInstance ??
  new Queue<BillingWebhookJobData, BillingJobResult>(BILLING_QUEUE_NAME, {
    connection: getRedisConfig(),
    defaultJobOptions: DEFAULT_BILLING_JOB_OPTIONS,
  });

if (process.env.NODE_ENV !== "production") {
  globalForQueue.billingQueueInstance = billingQueue;
}

/**
 * Enqueue a billing webhook event to BullMQ
 */
export async function enqueueBillingWebhookEvent(data: BillingWebhookJobData): Promise<string> {
  const job = await billingQueue.add("process-billing-webhook", data, {
    jobId: `bill_evt_${data.eventId}`,
  });
  return job.id as string;
}
