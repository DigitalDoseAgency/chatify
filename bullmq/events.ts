import { QueueEvents } from "bullmq";
import { getRedisConfig } from "./redis";
import { CAMPAIGN_QUEUE_NAME } from "./types";

/**
 * BullMQ QueueEvents listener for Campaign Messages
 * Provides real-time job lifecycle observability and monitoring
 */
export function createCampaignQueueEvents(): QueueEvents {
  const queueEvents = new QueueEvents(CAMPAIGN_QUEUE_NAME, {
    connection: getRedisConfig(),
  });

  queueEvents.on("failed", ({ jobId, failedReason }) => {
    console.error(`[BullMQ Event]: Job ${jobId} failed. Reason: ${failedReason}`);
  });

  queueEvents.on("stalled", ({ jobId }) => {
    console.warn(`[BullMQ Event]: Job ${jobId} stalled; re-queued for processing.`);
  });

  queueEvents.on("error", (err) => {
    console.error("[BullMQ Event Listener Error]:", err.message);
  });

  return queueEvents;
}
