import { Queue, Worker, type Job, type JobsOptions } from "bullmq";
import { getRedisConfig } from "./redis";
import {
  checkAndDispatchPlanExpiryAlerts,
  type PlanExpiryScanResult,
} from "@/lib/cron/plan-expiry-monitor";

export const PLAN_EXPIRY_QUEUE_NAME = "plan-expiry-cron";

export interface PlanExpiryJobData {
  triggeredAt?: string;
  isManual?: boolean;
}

const globalForQueue = globalThis as unknown as {
  planExpiryQueueInstance: Queue<PlanExpiryJobData, PlanExpiryScanResult> | undefined;
};

const DEFAULT_PLAN_EXPIRY_JOB_OPTIONS: JobsOptions = {
  attempts: 3,
  backoff: {
    type: "exponential",
    delay: 5000,
  },
  removeOnComplete: {
    count: 100,
    age: 7 * 24 * 3600, // 7 days
  },
  removeOnFail: {
    count: 200,
    age: 30 * 24 * 3600,
  },
};

export const planExpiryQueue: Queue<PlanExpiryJobData, PlanExpiryScanResult> =
  globalForQueue.planExpiryQueueInstance ??
  new Queue<PlanExpiryJobData, PlanExpiryScanResult>(PLAN_EXPIRY_QUEUE_NAME, {
    connection: getRedisConfig(),
    defaultJobOptions: DEFAULT_PLAN_EXPIRY_JOB_OPTIONS,
  });

if (process.env.NODE_ENV !== "production") {
  globalForQueue.planExpiryQueueInstance = planExpiryQueue;
}

/**
 * Registers the daily plan expiry monitor as a repeatable BullMQ job.
 * Scheduled to trigger once every day at 09:00 AM.
 */
export async function setupPlanExpiryCron(): Promise<void> {
  try {
    // In BullMQ v5, repeat patterns are specified with { pattern: '0 9 * * *' }
    await planExpiryQueue.add(
      "daily-plan-expiry-scan",
      {
        triggeredAt: new Date().toISOString(),
      },
      {
        repeat: {
          pattern: "0 9 * * *", // 09:00 AM daily
        },
        jobId: "daily_plan_expiry_cron_job",
      }
    );

    console.log("⏰ [PlanExpiryCron] Repeatable job scheduled: Daily at 09:00 AM (0 9 * * *)");
  } catch (err: unknown) {
    console.error("[PlanExpiryCron] Failed to register repeatable cron schedule:", err);
  }
}

/**
 * Creates and starts a BullMQ Worker instance for the plan expiry queue.
 */
export function createPlanExpiryWorker(): Worker<PlanExpiryJobData, PlanExpiryScanResult> {
  const worker = new Worker<PlanExpiryJobData, PlanExpiryScanResult>(
    PLAN_EXPIRY_QUEUE_NAME,
    async (job: Job<PlanExpiryJobData, PlanExpiryScanResult>) => {
      console.log(`[PlanExpiryWorker] Executing plan expiry scan job (ID: ${job.id})...`);
      const result = await checkAndDispatchPlanExpiryAlerts();
      return result;
    },
    {
      connection: getRedisConfig(),
      concurrency: 1, // Run 1 scan at a time to prevent concurrent duplicate scans
    }
  );

  worker.on("completed", (job, result) => {
    console.log(
      `[PlanExpiryWorker]: Job ${job.id} completed. Checked: ${result?.totalChecked ?? 0}, Alerted: ${result?.totalAlerted ?? 0}, Skipped Duplicates: ${result?.totalSkippedDuplicates ?? 0}`
    );
  });

  worker.on("failed", (job, err) => {
    console.error(`[PlanExpiryWorker]: Job ${job?.id} failed with error:`, err);
  });

  return worker;
}
