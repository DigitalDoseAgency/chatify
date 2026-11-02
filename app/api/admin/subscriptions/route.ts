import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getAllSubscriptionsForAdmin,
  adminExtendTrial,
  adminOverridePlan,
  adminCancelSubscription,
  adminReactivateSubscription,
  adminResetDunning,
  getSubscriptionByExternalId,
  updateSubscription,
} from "@/lib/db/queries/subscriptions";
import { fetchRazorpaySubscription } from "@/lib/billing/razorpay";
import { db } from "@/lib/db";
import { subscriptions } from "@/lib/db/schema/subscriptions";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/subscriptions
 * Retrieves all subscriptions with user, plan, customer, and scheduled plan details.
 */
export async function GET() {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  try {
    const list = await getAllSubscriptionsForAdmin();
    return NextResponse.json({ success: true, data: list });
  } catch (error: any) {
    console.error("[GET /api/admin/subscriptions] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch subscriptions." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/subscriptions
 * Performs administrative actions on subscriptions.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const action = body.action;

    switch (action) {
      case "extend_trial": {
        const { subscriptionId, additionalDays } = body;
        if (!subscriptionId) {
          return NextResponse.json({ success: false, error: "Subscription ID required." }, { status: 400 });
        }
        const days = parseInt(additionalDays, 10);
        if (isNaN(days) || days <= 0) {
          return NextResponse.json(
            { success: false, error: "Please provide a valid custom number of days (at least 1 day)." },
            { status: 400 }
          );
        }
        const updated = await adminExtendTrial(subscriptionId, days);
        if (!updated) {
          return NextResponse.json({ success: false, error: "Subscription not found." }, { status: 404 });
        }
        return NextResponse.json({
          success: true,
          message: `Extended free trial by ${days} ${days === 1 ? "day" : "days"}.`,
          data: updated,
        });
      }

      case "override_plan": {
        const { userId, subscriptionId, targetPlanId } = body;
        if (!userId || !targetPlanId) {
          return NextResponse.json(
            { success: false, error: "User ID and Target Plan ID are required." },
            { status: 400 }
          );
        }
        const ok = await adminOverridePlan(userId, subscriptionId || null, targetPlanId);
        if (!ok) {
          return NextResponse.json({ success: false, error: "Failed to override plan." }, { status: 500 });
        }
        return NextResponse.json({
          success: true,
          message: "Tenant plan successfully overridden by administrator.",
        });
      }

      case "cancel": {
        const { subscriptionId, immediately } = body;
        if (!subscriptionId) {
          return NextResponse.json({ success: false, error: "Subscription ID required." }, { status: 400 });
        }
        const updated = await adminCancelSubscription(subscriptionId, !!immediately);
        if (!updated) {
          return NextResponse.json({ success: false, error: "Subscription not found." }, { status: 404 });
        }
        return NextResponse.json({
          success: true,
          message: immediately
            ? "Subscription canceled immediately."
            : "Subscription scheduled for cancellation at period end.",
          data: updated,
        });
      }

      case "reactivate": {
        const { subscriptionId } = body;
        if (!subscriptionId) {
          return NextResponse.json({ success: false, error: "Subscription ID required." }, { status: 400 });
        }
        const updated = await adminReactivateSubscription(subscriptionId);
        if (!updated) {
          return NextResponse.json({ success: false, error: "Subscription not found." }, { status: 404 });
        }
        return NextResponse.json({
          success: true,
          message: "Subscription reactivated successfully.",
          data: updated,
        });
      }

      case "reset_dunning": {
        const { subscriptionId, graceDays } = body;
        if (!subscriptionId) {
          return NextResponse.json({ success: false, error: "Subscription ID required." }, { status: 400 });
        }
        const days = parseInt(graceDays, 10) || 7;
        const updated = await adminResetDunning(subscriptionId, days);
        if (!updated) {
          return NextResponse.json({ success: false, error: "Subscription not found." }, { status: 404 });
        }
        return NextResponse.json({
          success: true,
          message: `Grace period reset for ${days} days.`,
          data: updated,
        });
      }

      case "sync_gateway": {
        const { subscriptionId } = body;
        if (!subscriptionId) {
          return NextResponse.json({ success: false, error: "Subscription ID required." }, { status: 400 });
        }

        const [sub] = await db
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.id, subscriptionId))
          .limit(1);

        if (!sub) {
          return NextResponse.json({ success: false, error: "Subscription not found." }, { status: 404 });
        }

        // If manual or free provider
        if (sub.provider !== "razorpay") {
          return NextResponse.json({
            success: true,
            message: `Provider is '${sub.provider}', internal status is '${sub.status}'.`,
            data: sub,
          });
        }

        // Fetch live state from Razorpay
        const rzpData = await fetchRazorpaySubscription(sub.providerSubscriptionId);
        if (!rzpData) {
          return NextResponse.json(
            { success: false, error: "Could not fetch subscription from Razorpay API. Verify credentials." },
            { status: 502 }
          );
        }

        // Map status
        const statusMap: Record<string, string> = {
          created: "incomplete",
          authenticated: "active",
          active: "active",
          pending: "past_due",
          halted: "unpaid",
          cancelled: "canceled",
          completed: "active",
          expired: "canceled",
          paused: "paused",
        };

        const mappedStatus = (statusMap[rzpData.status] || rzpData.status) as any;
        const updateFields: any = {
          status: mappedStatus,
          updatedAt: new Date(),
        };

        if (rzpData.current_start) {
          updateFields.currentPeriodStart = new Date((rzpData.current_start as number) * 1000);
        }
        if (rzpData.current_end) {
          updateFields.currentPeriodEnd = new Date((rzpData.current_end as number) * 1000);
        }

        const [synced] = await db
          .update(subscriptions)
          .set(updateFields)
          .where(eq(subscriptions.id, subscriptionId))
          .returning();

        // Sync live invoices and payments from Razorpay
        const { syncSubscriptionInvoicesFromRazorpay } = await import("@/lib/billing/razorpay");
        const syncedInvoicesCount = await syncSubscriptionInvoicesFromRazorpay(
          sub.providerSubscriptionId,
          sub.userId,
          sub.id
        );

        return NextResponse.json({
          success: true,
          message: `Synchronized with Razorpay (${syncedInvoicesCount} payment invoices updated). Gateway status: '${rzpData.status}'.`,
          data: synced,
        });
      }

      case "send_alert_email": {
        const { subscriptionId, alertType, customSubject, customNote } = body;
        if (!subscriptionId) {
          return NextResponse.json(
            { success: false, error: "Subscription ID is required." },
            { status: 400 }
          );
        }

        // 1. Look up subscription
        const [sub] = await db
          .select()
          .from(subscriptions)
          .where(eq(subscriptions.id, subscriptionId))
          .limit(1);

        if (!sub) {
          return NextResponse.json(
            { success: false, error: "Subscription not found." },
            { status: 404 }
          );
        }

        // 2. Look up recipient user
        const { users } = await import("@/lib/db/schema/users");
        const [targetUser] = await db
          .select({
            id: users.id,
            username: users.username,
            email: users.email,
          })
          .from(users)
          .where(eq(users.id, sub.userId))
          .limit(1);

        if (!targetUser || !targetUser.email) {
          return NextResponse.json(
            { success: false, error: "Tenant user email address not found." },
            { status: 400 }
          );
        }

        // 3. Look up plan
        const { plans } = await import("@/lib/db/schema/plans");
        const [targetPlan] = await db
          .select()
          .from(plans)
          .where(eq(plans.id, sub.planId))
          .limit(1);

        const planName = targetPlan?.name || "Subscription Plan";
        const isTrial = sub.status === "trialing" || !!sub.trialEndsAt;
        const effectiveExpiry = isTrial && sub.trialEndsAt ? sub.trialEndsAt : sub.currentPeriodEnd;
        const billingUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://chatify.digitaldose.in") + "/dashboard";

        // 4. Render selected email template
        const {
          render3DayExpiryEmail,
          render1DayUrgentExpiryEmail,
          renderPlanExpiredEmail,
          renderCustomAdminNoticeEmail,
        } = await import("@/lib/email/templates");
        const { sendEmail } = await import("@/lib/email/mailer");

        let rendered: { subject: string; html: string; text: string };

        if (alertType === "1_day_urgent") {
          rendered = render1DayUrgentExpiryEmail({
            userName: targetUser.username || "Valued Customer",
            planName,
            expiryDate: effectiveExpiry,
            billingUrl,
            customNote,
          });
        } else if (alertType === "plan_expired") {
          rendered = renderPlanExpiredEmail({
            userName: targetUser.username || "Valued Customer",
            planName,
            expiryDate: effectiveExpiry,
            billingUrl,
            customNote,
          });
        } else if (alertType === "custom") {
          rendered = renderCustomAdminNoticeEmail({
            userName: targetUser.username || "Valued Customer",
            subject: customSubject || `Important Notice Regarding Your ${planName}`,
            message: customNote || "Please review your subscription details in the portal.",
            actionUrl: billingUrl,
            actionText: "Open Dashboard",
          });
        } else {
          // Default 3-day reminder
          rendered = render3DayExpiryEmail({
            userName: targetUser.username || "Valued Customer",
            planName,
            expiryDate: effectiveExpiry,
            billingUrl,
            customNote,
          });
        }

        const finalSubject = customSubject?.trim() || rendered.subject;

        // 5. Dispatch email via System Mailer
        const result = await sendEmail({
          to: targetUser.email,
          subject: finalSubject,
          html: rendered.html,
          text: rendered.text,
          category: "subscription_alert",
          milestone: alertType,
          recipientUserId: targetUser.id,
          senderAdminId: user.id,
          metadata: {
            subscriptionId: sub.id,
            planName,
            alertType,
            customNote: customNote || null,
          },
        });

        if (!result.success) {
          return NextResponse.json(
            {
              success: false,
              error: result.error || "Failed to dispatch email via SMTP.",
            },
            { status: 502 }
          );
        }

        return NextResponse.json({
          success: true,
          message: `Alert email dispatched to ${targetUser.email}.`,
          data: {
            recipient: targetUser.email,
            subject: finalSubject,
            logId: result.log?.id,
          },
        });
      }

      case "trigger_expiry_scan": {
        const { checkAndDispatchPlanExpiryAlerts } = await import("@/lib/cron/plan-expiry-monitor");
        const dryRun = body.dryRun === true;
        const result = await checkAndDispatchPlanExpiryAlerts({ dryRun });
        return NextResponse.json({
          success: true,
          message: `Plan expiry scan completed. Alerted: ${result.totalAlerted}, Skipped Duplicates: ${result.totalSkippedDuplicates}`,
          data: result,
        });
      }

      default:
        return NextResponse.json({ success: false, error: `Unknown action '${action}'.` }, { status: 400 });
    }
  } catch (error: any) {
    console.error("[POST /api/admin/subscriptions] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to execute subscription action." },
      { status: 500 }
    );
  }
}
