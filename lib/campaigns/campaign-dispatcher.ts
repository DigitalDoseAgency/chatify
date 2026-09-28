/**
 * Centralized Campaign Dispatcher Engine
 * Handles throttled, rate-limited, and pausable broadcast execution across all recipients.
 * Protects against Meta Cloud API rate limits with adaptive backoff and enforces campaign daily limits.
 */

import {
  getCampaignById,
  updateCampaignStatus,
} from "@/lib/db/queries/campaigns";
import {
  getPendingAndRetryingCampaignMessages,
  resetProcessingCampaignMessagesToPending,
  getCampaignDispatchesCountToday,
  getCampaignMessageStats,
} from "@/lib/db/queries/campaign-messages";
import { processSingleCampaignMessage } from "@/bullmq/worker";
import { type CampaignMessageJobData } from "@/bullmq/types";

// Global registry of active dispatch controllers (HMR & multi-import safe)
const globalForDispatcher = globalThis as unknown as {
  campaignDispatchers?: Map<
    string,
    { controller: AbortController; startedAt: number }
  >;
};

if (!globalForDispatcher.campaignDispatchers) {
  globalForDispatcher.campaignDispatchers = new Map();
}

const activeDispatchers = globalForDispatcher.campaignDispatchers;

/**
 * Returns whether a campaign has an active in-process dispatcher running.
 */
export function isCampaignDispatching(campaignId: string): boolean {
  return activeDispatchers.has(campaignId);
}

/**
 * Halts an active campaign broadcast immediately.
 * 1. Aborts the in-process dispatcher signal
 * 2. Removes the dispatcher from the active registry
 * 3. Resets any messages left in 'processing' status back to 'pending'
 * 4. Sets campaign status in the database to 'inactive'
 */
export async function pauseCampaignDispatch(
  campaignId: string,
): Promise<{ success: boolean; message: string }> {
  const active = activeDispatchers.get(campaignId);
  if (active) {
    try {
      active.controller.abort();
    } catch (e) {
      console.warn(`[CampaignDispatcher] Error aborting controller for ${campaignId}:`, e);
    }
    activeDispatchers.delete(campaignId);
  }

  // Reset any message currently stuck in 'processing' back to 'pending'
  await resetProcessingCampaignMessagesToPending(campaignId);

  // Update status in database to 'inactive'
  await updateCampaignStatus(campaignId, "inactive");

  return {
    success: true,
    message: "Campaign paused successfully. In-flight messages preserved.",
  };
}

/**
 * Resumes broadcast dispatching for an inactive/paused campaign.
 * 1. Updates campaign status to 'active'
 * 2. Fetches remaining pending/retrying messages
 * 3. Starts the throttled dispatcher loop
 */
export async function resumeCampaignDispatch(
  campaignId: string,
  userId: string,
): Promise<{ success: boolean; enqueuedCount: number; message: string }> {
  // If already dispatching, return active
  if (activeDispatchers.has(campaignId)) {
    return {
      success: true,
      enqueuedCount: 0,
      message: "Campaign is already actively dispatching.",
    };
  }

  // Ensure status in DB is active
  await updateCampaignStatus(campaignId, "active");

  return startCampaignDispatch(campaignId, userId);
}

/**
 * Launches the in-process throttled campaign dispatcher.
 */
export async function startCampaignDispatch(
  campaignId: string,
  userId: string,
): Promise<{ success: boolean; enqueuedCount: number; message: string }> {
  // 1. Verify campaign exists and belongs to user
  const campaign = await getCampaignById(campaignId);
  if (!campaign || campaign.userId !== userId) {
    throw new Error("Campaign not found or unauthorized.");
  }

  // 2. Fetch pending messages
  const pendingMessages = await getPendingAndRetryingCampaignMessages(campaignId);
  if (!pendingMessages || pendingMessages.length === 0) {
    // If no pending messages, check if already completed
    const stats = await getCampaignMessageStats(campaignId);
    if (stats.isCompleted) {
      await updateCampaignStatus(campaignId, "completed");
    }
    return {
      success: true,
      enqueuedCount: 0,
      message: "No pending messages remaining for this campaign.",
    };
  }

  // 3. Set up AbortController
  if (activeDispatchers.has(campaignId)) {
    activeDispatchers.get(campaignId)?.controller.abort();
    activeDispatchers.delete(campaignId);
  }

  const controller = new AbortController();
  activeDispatchers.set(campaignId, {
    controller,
    startedAt: Date.now(),
  });

  // 4. Update campaign status to 'active'
  await updateCampaignStatus(campaignId, "active");

  // 5. Run the throttled dispatcher asynchronously in the background
  executeCampaignDispatch(campaignId, userId, controller).catch((err) => {
    console.error(`[CampaignDispatcher Error] Campaign ${campaignId}:`, err);
    activeDispatchers.delete(campaignId);
  });

  return {
    success: true,
    enqueuedCount: pendingMessages.length,
    message: `Broadcast started for ${pendingMessages.length} recipients.`,
  };
}

/**
 * Core loop that steps through messages, enforces throttling and daily limits,
 * and reacts instantly to pause signals and Meta rate limits.
 */
async function executeCampaignDispatch(
  campaignId: string,
  userId: string,
  controller: AbortController,
): Promise<void> {
  const signal = controller.signal;

  // Base throttle: default 150ms (~6.6 msgs/sec), configurable via env
  const baseThrottleMs = parseInt(
    process.env.CAMPAIGN_THROTTLE_MS || "150",
    10,
  );
  let currentThrottleMs = baseThrottleMs;
  let consecutiveRateLimits = 0;

  try {
    while (!signal.aborted) {
      // 1. Check if campaign status was toggled in DB
      const currentCampaign = await getCampaignById(campaignId);
      if (!currentCampaign || currentCampaign.status !== "active") {
        console.log(
          `[CampaignDispatcher]: Campaign ${campaignId} is no longer active (status: ${currentCampaign?.status}). Halting dispatcher loop.`,
        );
        break;
      }

      // 2. Check Daily Limit
      const dailyLimit = currentCampaign.dailyLimit || 250;
      const sentToday = await getCampaignDispatchesCountToday(campaignId);
      if (sentToday >= dailyLimit) {
        console.warn(
          `[CampaignDispatcher]: Campaign ${campaignId} reached its daily limit (${sentToday}/${dailyLimit}). Pausing for today.`,
        );
        await pauseCampaignDispatch(campaignId);
        break;
      }

      // 3. Fetch next batch of pending messages (fetch in batches of 50)
      const batch = await getPendingAndRetryingCampaignMessages(campaignId);
      if (!batch || batch.length === 0) {
        // No more pending messages!
        break;
      }

      const templateData = (currentCampaign.whatsappTemplateData ||
        null) as CampaignMessageJobData["templateData"];
      const templateVariables = (currentCampaign.whatsappTemplateVariables ||
        null) as Record<string, string> | null;
      const optOutKeywords = Array.isArray(currentCampaign.optOutKeywords)
        ? (currentCampaign.optOutKeywords as string[])
        : ["STOP", "UNSUBSCRIBE"];

      for (const msg of batch) {
        if (signal.aborted) break;

        // Verify status has not changed mid-batch
        const refreshed = await getCampaignById(campaignId);
        if (!refreshed || refreshed.status !== "active") {
          console.log(`[CampaignDispatcher]: Mid-batch stop for ${campaignId}.`);
          return;
        }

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

        try {
          const result = await processSingleCampaignMessage(jobData);

          if (result.isRateLimit) {
            consecutiveRateLimits++;
            // Adaptive backoff: 2s, 4s, 8s (up to max 10s)
            const backoffMs = Math.min(
              2000 * Math.pow(2, consecutiveRateLimits - 1),
              10000,
            );
            console.warn(
              `[CampaignDispatcher]: Meta rate limit encountered on message ${msg.id}. Backing off for ${backoffMs}ms (Rate Limit #${consecutiveRateLimits}).`,
            );
            currentThrottleMs = Math.min(currentThrottleMs * 1.5, 600);

            // Wait for backoff period before attempting next message
            await new Promise((resolve) => setTimeout(resolve, backoffMs));
          } else {
            // Success or permanent failure: gradually ease throttle back towards base
            if (consecutiveRateLimits > 0) {
              consecutiveRateLimits = Math.max(0, consecutiveRateLimits - 1);
            }
            if (currentThrottleMs > baseThrottleMs) {
              currentThrottleMs = Math.max(
                baseThrottleMs,
                currentThrottleMs * 0.9,
              );
            }

            // Normal rate-limit pacing delay
            await new Promise((resolve) => setTimeout(resolve, currentThrottleMs));
          }
        } catch (msgErr) {
          console.error(
            `[CampaignDispatcher] Error processing message ${msg.id}:`,
            msgErr,
          );
          // Wait safe throttle interval
          await new Promise((resolve) => setTimeout(resolve, currentThrottleMs));
        }
      }
    }

    // 4. Check completion after loop ends
    const stats = await getCampaignMessageStats(campaignId);
    if (stats.isCompleted) {
      const finalStatus = stats.sent > 0 || stats.delivered > 0 ? "completed" : "failed";
      await updateCampaignStatus(campaignId, finalStatus);
      console.log(
        `[CampaignDispatcher]: Campaign ${campaignId} broadcast finished. Status set to "${finalStatus}".`,
      );
    }
  } finally {
    activeDispatchers.delete(campaignId);
  }
}
