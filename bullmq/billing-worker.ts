import { Worker, type Job } from "bullmq";
import { getRedisConfig } from "./redis";
import {
  BILLING_QUEUE_NAME,
  type BillingWebhookJobData,
  type BillingJobResult,
} from "./billing-queue";
import { db } from "@/lib/db";
import { subscriptions, processedWebhookEvents } from "@/lib/db/schema/subscriptions";
import { users } from "@/lib/db/schema/users";
import { plans } from "@/lib/db/schema/plans";
import { upsertInvoice } from "@/lib/db/queries/subscriptions";
import { publishRealtimeEvent } from "@/lib/socket/redis-pubsub";
import { eq } from "drizzle-orm";

/**
 * Core processor for an incoming Razorpay billing webhook event.
 * Can be invoked by BullMQ workers or directly in fallback mode.
 */
export async function processBillingEvent(
  data: BillingWebhookJobData
): Promise<BillingJobResult> {
  const { eventId, eventType, payload } = data;
  console.log(`[BillingWorker] Processing event ${eventType} (ID: ${eventId})`);

  try {
    // Extract entity details from Razorpay webhook structure
    const p = payload as Record<string, any>;
    const subEntity = p?.payload?.subscription?.entity || p?.subscription?.entity || p?.entity;
    const paymentEntity = p?.payload?.payment?.entity || p?.payment?.entity;

    const rzpSubscriptionId = subEntity?.id;

    if (!rzpSubscriptionId) {
      console.warn(`[BillingWorker] No subscription ID found in event ${eventId}`);
      return { success: false, eventId, eventType, error: "Missing subscription ID" };
    }

    // Lookup local subscription
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.providerSubscriptionId, rzpSubscriptionId))
      .limit(1);

    if (!sub) {
      console.warn(
        `[BillingWorker] No local subscription found for Razorpay Subscription ID: ${rzpSubscriptionId}`
      );
      return { success: false, eventId, eventType, error: "Subscription record not found" };
    }

    let newStatus = sub.status;
    const now = new Date();

    switch (eventType) {
      case "subscription.authenticated": {
        // First successful mandate authorization (₹2 refundable auth)
        newStatus = subEntity.status === "active" ? "active" : "trialing";
        const currentPeriodStart = subEntity.current_start
          ? new Date(subEntity.current_start * 1000)
          : now;
        const currentPeriodEnd = subEntity.current_end
          ? new Date(subEntity.current_end * 1000)
          : new Date(now.getTime() + 7 * 86400 * 1000);

        await db
          .update(subscriptions)
          .set({
            status: newStatus,
            currentPeriodStart,
            currentPeriodEnd,
            updatedAt: now,
          })
          .where(eq(subscriptions.id, sub.id));

        // Sync user planId
        await db
          .update(users)
          .set({ planId: sub.planId, updatedAt: now })
          .where(eq(users.id, sub.userId));
        break;
      }

      case "subscription.charged": {
        // Recurring charge succeeded
        newStatus = "active";
        const currentPeriodStart = subEntity.current_start
          ? new Date(subEntity.current_start * 1000)
          : now;
        const currentPeriodEnd = subEntity.current_end
          ? new Date(subEntity.current_end * 1000)
          : new Date(now.getTime() + 30 * 86400 * 1000);

        // Clear active dunning
        await db
          .update(subscriptions)
          .set({
            status: "active",
            currentPeriodStart,
            currentPeriodEnd,
            dunningGracePeriodEndsAt: null,
            dunningAttemptCount: 0,
            updatedAt: now,
          })
          .where(eq(subscriptions.id, sub.id));

        // Create or update invoice record
        const amountPaise = paymentEntity?.amount ?? 0;
        const amountDue = (amountPaise / 100).toFixed(2);
        const providerInvoiceId =
          paymentEntity?.id || subEntity?.latest_invoice || `inv_${Date.now()}`;

        await upsertInvoice({
          userId: sub.userId,
          subscriptionId: sub.id,
          providerInvoiceId,
          amountDue,
          amountPaid: amountDue,
          currency: paymentEntity?.currency || "INR",
          status: "paid",
          paidAt: paymentEntity?.created_at
            ? new Date(paymentEntity.created_at * 1000)
            : now,
        });

        // Ensure users.plan_id is up to date
        await db
          .update(users)
          .set({ planId: sub.planId, updatedAt: now })
          .where(eq(users.id, sub.userId));
        break;
      }

      case "subscription.pending": {
        // Renewal payment failed - enter 7-day Grace Period
        newStatus = "past_due";
        const gracePeriodEnd = new Date(now.getTime() + 7 * 86400 * 1000);
        const attemptCount = (sub.dunningAttemptCount || 0) + 1;

        await db
          .update(subscriptions)
          .set({
            status: "past_due",
            dunningGracePeriodEndsAt: gracePeriodEnd,
            dunningAttemptCount: attemptCount,
            updatedAt: now,
          })
          .where(eq(subscriptions.id, sub.id));
        break;
      }

      case "subscription.halted": {
        // Smart retries exhausted - enter Soft Suspension (unpaid)
        newStatus = "unpaid";
        await db
          .update(subscriptions)
          .set({
            status: "unpaid",
            updatedAt: now,
          })
          .where(eq(subscriptions.id, sub.id));
        break;
      }

      case "subscription.cancelled": {
        // Subscription cancelled
        newStatus = "canceled";
        await db
          .update(subscriptions)
          .set({
            status: "canceled",
            canceledAt: now,
            updatedAt: now,
          })
          .where(eq(subscriptions.id, sub.id));

        // When subscription is cancelled, clear user's plan assignment without falling back
        await db
          .update(users)
          .set({ planId: null, updatedAt: now })
          .where(eq(users.id, sub.userId));
        break;
      }

      case "subscription.updated": {
        // Handles cycle rollover or scheduled downgrade execution
        if (sub.scheduledPlanId) {
          // Scheduled downgrade executed
          const newPlanId = sub.scheduledPlanId;
          await db
            .update(subscriptions)
            .set({
              planId: newPlanId,
              scheduledPlanId: null,
              status: "active",
              updatedAt: now,
            })
            .where(eq(subscriptions.id, sub.id));

          await db
            .update(users)
            .set({ planId: newPlanId, updatedAt: now })
            .where(eq(users.id, sub.userId));
        } else if (subEntity.status) {
          await db
            .update(subscriptions)
            .set({
              status: subEntity.status as any,
              updatedAt: now,
            })
            .where(eq(subscriptions.id, sub.id));
        }
        break;
      }

      default:
        console.log(`[BillingWorker] Unhandled event type: ${eventType}`);
        break;
    }

    // Mark processed in processed_webhook_events
    await db
      .update(processedWebhookEvents)
      .set({ status: "processed" })
      .where(eq(processedWebhookEvents.id, eventId));

    // Emit real-time notification to user session via Redis PubSub
    await publishRealtimeEvent("billing_status_updated", sub.userId, {
      subscriptionId: sub.id,
      providerSubscriptionId: sub.providerSubscriptionId,
      status: newStatus,
      planId: sub.planId,
      eventType,
      timestamp: Date.now(),
    });

    return {
      success: true,
      eventId,
      eventType,
      subscriptionId: sub.id,
      userId: sub.userId,
    };
  } catch (err: any) {
    console.error(`[BillingWorker] Error processing event ${eventId}:`, err);
    await db
      .update(processedWebhookEvents)
      .set({ status: "failed", errorMessage: err?.message || String(err) })
      .where(eq(processedWebhookEvents.id, eventId));

    return {
      success: false,
      eventId,
      eventType,
      error: err?.message || "Execution error",
    };
  }
}

/**
 * Creates and starts a BullMQ Worker instance for the billing queue
 */
export function createBillingWorker(): Worker<BillingWebhookJobData, BillingJobResult> {
  const worker = new Worker<BillingWebhookJobData, BillingJobResult>(
    BILLING_QUEUE_NAME,
    async (job: Job<BillingWebhookJobData, BillingJobResult>) => {
      return await processBillingEvent(job.data);
    },
    {
      connection: getRedisConfig(),
      concurrency: 5,
    }
  );

  worker.on("completed", (job) => {
    console.log(`[BillingWorker]: Job ${job.id} completed successfully.`);
  });

  worker.on("failed", (job, err) => {
    console.error(`[BillingWorker]: Job ${job?.id} failed with error:`, err);
  });

  return worker;
}
