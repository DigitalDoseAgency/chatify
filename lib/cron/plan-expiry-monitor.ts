import { db } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema/subscriptions";
import { users } from "@/lib/db/schema/users";
import { plans } from "@/lib/db/schema/plans";
import { inArray, eq } from "drizzle-orm";
import { hasRecentMilestoneEmail } from "@/lib/db/queries/emails";
import { sendEmail } from "@/lib/email/mailer";
import {
  render3DayExpiryEmail,
  render1DayUrgentExpiryEmail,
  renderPlanExpiredEmail,
  type RenderedEmail,
} from "@/lib/email/templates";

export type ExpiryMilestone = "3_days_before" | "1_day_before" | "plan_expired";

/**
 * Calculates whether an effective expiry date matches a notification milestone.
 *
 * Milestones:
 * - "plan_expired": -7.0 <= daysRemaining <= 0 (expired within 7 days grace period)
 * - "1_day_before": 0 < daysRemaining <= 1.0 (24 hours or less remaining)
 * - "3_days_before": 1.0 < daysRemaining <= 3.0 (between 1 and 3 days remaining)
 * - null: outside any alert milestone window
 */
export function getExpiryMilestone(
  effectiveExpiry: Date,
  now: Date = new Date()
): ExpiryMilestone | null {
  const diffMs = effectiveExpiry.getTime() - now.getTime();
  const daysRemaining = diffMs / (1000 * 60 * 60 * 24);

  if (daysRemaining <= 0 && daysRemaining >= -7.0) {
    return "plan_expired";
  }
  if (daysRemaining > 0 && daysRemaining <= 1.0) {
    return "1_day_before";
  }
  if (daysRemaining > 1.0 && daysRemaining <= 3.0) {
    return "3_days_before";
  }

  return null;
}

/**
 * Determines the effective expiration date for a subscription.
 * If currently trialing with trialEndsAt, uses trialEndsAt; otherwise uses currentPeriodEnd.
 */
export function getEffectiveExpiryDate(sub: {
  status: string;
  currentPeriodEnd: Date;
  trialEndsAt?: Date | null;
}): Date {
  if ((sub.status === "trialing" || sub.trialEndsAt) && sub.trialEndsAt) {
    return new Date(sub.trialEndsAt);
  }
  return new Date(sub.currentPeriodEnd);
}

export interface PlanExpiryScanOptions {
  now?: Date;
  dryRun?: boolean;
}

export interface DispatchedAlertRecord {
  subscriptionId: string;
  userId: string;
  email: string;
  milestone: ExpiryMilestone;
  effectiveExpiry: string;
  status: "sent" | "failed";
  messageId?: string;
  error?: string;
}

export interface PlanExpiryScanResult {
  totalChecked: number;
  totalAlerted: number;
  totalSkippedDuplicates: number;
  totalSkippedNoMilestone: number;
  dispatched: DispatchedAlertRecord[];
  errors: string[];
}

/**
 * Core monitoring function that scans active and trialing subscriptions approaching expiration,
 * verifies against email_logs to prevent duplicate notifications, and dispatches reminder emails.
 */
export async function checkAndDispatchPlanExpiryAlerts(
  options: PlanExpiryScanOptions = {}
): Promise<PlanExpiryScanResult> {
  const now = options.now || new Date();
  const dryRun = options.dryRun || false;

  console.log(`[PlanExpiryMonitor] Starting subscription scan at ${now.toISOString()} (dryRun: ${dryRun})...`);

  // 1. Fetch active, trialing, and past_due subscriptions joined with users and plans
  const candidates = await db
    .select({
      subscriptionId: subscriptions.id,
      userId: subscriptions.userId,
      status: subscriptions.status,
      currentPeriodEnd: subscriptions.currentPeriodEnd,
      trialEndsAt: subscriptions.trialEndsAt,
      cancelAtPeriodEnd: subscriptions.cancelAtPeriodEnd,
      userEmail: users.email,
      userName: users.username,
      planName: plans.name,
      planPrice: plans.price,
    })
    .from(subscriptions)
    .innerJoin(users, eq(subscriptions.userId, users.id))
    .leftJoin(plans, eq(subscriptions.planId, plans.id))
    .where(inArray(subscriptions.status, ["active", "trialing", "past_due"]));

  let totalChecked = 0;
  let totalAlerted = 0;
  let totalSkippedDuplicates = 0;
  let totalSkippedNoMilestone = 0;
  const dispatched: DispatchedAlertRecord[] = [];
  const errors: string[] = [];

  const defaultBillingUrl =
    (process.env.NEXT_PUBLIC_APP_URL || "https://chatify.digitaldose.in") + "/dashboard";

  // 2. Iterate each candidate and evaluate milestone
  for (const candidate of candidates) {
    totalChecked++;

    const normalizedEmail = candidate.userEmail?.toLowerCase().trim();
    if (!normalizedEmail || !normalizedEmail.includes("@")) {
      continue;
    }

    const effectiveExpiry = getEffectiveExpiryDate(candidate);
    const milestone = getExpiryMilestone(effectiveExpiry, now);

    if (!milestone) {
      totalSkippedNoMilestone++;
      continue;
    }

    // 3. Deduplication Check:
    // Prevent redundant notices: 48 hours for 3-day and 1-day reminders; 168 hours (7 days) for plan_expired
    const dedupeHours = milestone === "plan_expired" ? 168 : 48;
    const isDuplicate = await hasRecentMilestoneEmail(
      normalizedEmail,
      "plan_expiry",
      milestone,
      dedupeHours
    );

    if (isDuplicate) {
      totalSkippedDuplicates++;
      console.log(
        `[PlanExpiryMonitor] Skipping duplicate ${milestone} alert for ${normalizedEmail} (sent within ${dedupeHours}h)`
      );
      continue;
    }

    // 4. Render selected email template
    const planName = candidate.planName || "Subscription Plan";
    const userName = candidate.userName || "Valued Customer";
    let rendered: RenderedEmail;

    switch (milestone) {
      case "1_day_before":
        rendered = render1DayUrgentExpiryEmail({
          userName,
          planName,
          expiryDate: effectiveExpiry,
          billingUrl: defaultBillingUrl,
        });
        break;
      case "plan_expired":
        rendered = renderPlanExpiredEmail({
          userName,
          planName,
          expiryDate: effectiveExpiry,
          billingUrl: defaultBillingUrl,
        });
        break;
      case "3_days_before":
      default:
        rendered = render3DayExpiryEmail({
          userName,
          planName,
          expiryDate: effectiveExpiry,
          billingUrl: defaultBillingUrl,
        });
        break;
    }

    // 5. Dispatch email via System Mailer
    if (!dryRun) {
      const sendRes = await sendEmail({
        to: normalizedEmail,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        category: "plan_expiry",
        milestone,
        recipientUserId: candidate.userId,
        metadata: {
          subscriptionId: candidate.subscriptionId,
          planName,
          expiryDate: effectiveExpiry.toISOString(),
          automated: true,
        },
      });

      if (sendRes.success) {
        dispatched.push({
          subscriptionId: candidate.subscriptionId,
          userId: candidate.userId,
          email: normalizedEmail,
          milestone,
          effectiveExpiry: effectiveExpiry.toISOString(),
          status: "sent",
          messageId: sendRes.messageId,
        });
        totalAlerted++;
      } else {
        dispatched.push({
          subscriptionId: candidate.subscriptionId,
          userId: candidate.userId,
          email: normalizedEmail,
          milestone,
          effectiveExpiry: effectiveExpiry.toISOString(),
          status: "failed",
          error: sendRes.error,
        });
        errors.push(`Failed sending ${milestone} to ${normalizedEmail}: ${sendRes.error}`);
      }
    } else {
      // Dry-run mode for testing and simulations
      dispatched.push({
        subscriptionId: candidate.subscriptionId,
        userId: candidate.userId,
        email: normalizedEmail,
        milestone,
        effectiveExpiry: effectiveExpiry.toISOString(),
        status: "sent",
        messageId: "dry-run",
      });
      totalAlerted++;
    }
  }

  console.log(
    `[PlanExpiryMonitor] Expiry scan finished: ${totalChecked} checked, ${totalAlerted} alerted, ${totalSkippedDuplicates} duplicates skipped, ${totalSkippedNoMilestone} outside window, ${errors.length} errors.`
  );

  return {
    totalChecked,
    totalAlerted,
    totalSkippedDuplicates,
    totalSkippedNoMilestone,
    dispatched,
    errors,
  };
}
