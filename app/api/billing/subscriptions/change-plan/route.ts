import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getPlanById, getUserPlanWithUsage } from "@/lib/db/queries/plans";
import {
  getSubscriptionByUserId,
  updateSubscription,
  cancelScheduledDowngrade,
  recordPlanActivity,
} from "@/lib/db/queries/subscriptions";
import { createRazorpayPlan, updateRazorpaySubscription } from "@/lib/billing/razorpay";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema/users";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
  }

  if (user.role !== "business" && user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Only business accounts can manage subscriptions." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const { targetPlanId } = body;

    if (!targetPlanId) {
      return NextResponse.json(
        { success: false, error: "Target plan ID is required." },
        { status: 400 }
      );
    }

    const targetPlan = await getPlanById(targetPlanId);
    if (!targetPlan) {
      return NextResponse.json(
        { success: false, error: "Target plan not found." },
        { status: 404 }
      );
    }

    const [userPlanData, subData] = await Promise.all([
      getUserPlanWithUsage(user.id),
      getSubscriptionByUserId(user.id),
    ]);

    const sub = subData.subscription;
    const currentPlan = userPlanData.activePlan;

    if (currentPlan && currentPlan.id === targetPlan.id) {
      return NextResponse.json(
        { success: false, error: "You are already subscribed to this plan." },
        { status: 400 }
      );
    }

    const currentPrice = currentPlan ? parseFloat(currentPlan.price || "0") : 0;
    const targetPrice = parseFloat(targetPlan.price || "0");
    const isUpgrade = !currentPlan || targetPrice > currentPrice;

    // 1. Plan Upgrades: Immediate Execution
    if (isUpgrade) {
      let rzpPlanId = targetPlan.razorpayPlanId;
      if (!rzpPlanId && targetPrice > 0) {
        const rzpPlan = await createRazorpayPlan({
          name: targetPlan.name,
          description: targetPlan.description,
          price: targetPrice,
          currency: targetPlan.currency,
          billingCycle: targetPlan.billingCycle,
        });
        if (rzpPlan?.id) {
          rzpPlanId = rzpPlan.id;
          const { updatePlan } = await import("@/lib/db/queries/plans");
          await updatePlan(targetPlan.id, { razorpayPlanId: rzpPlan.id });
        }
      }

      if (sub && sub.providerSubscriptionId && rzpPlanId) {
        await updateRazorpaySubscription(sub.providerSubscriptionId, {
          planId: rzpPlanId,
          scheduleChangeAt: "now",
        });
      }

      if (sub) {
        await updateSubscription(sub.id, {
          planId: targetPlan.id,
          scheduledPlanId: null,
          status: "active",
        });
      }

      await db
        .update(users)
        .set({ planId: targetPlan.id, updatedAt: new Date() })
        .where(eq(users.id, user.id));

      await recordPlanActivity({
        userId: user.id,
        planId: targetPlan.id,
        activityType: "plan_upgraded",
        title: `Upgraded to ${targetPlan.name}`,
        description: `Plan upgraded from ${currentPlan?.name || "previous tier"} to ${targetPlan.name}. Quotas and capacities expanded immediately.`,
        amount: targetPlan.price,
        currency: targetPlan.currency,
        status: "completed",
        metadata: {
          previousPlanId: currentPlan?.id,
          previousPlanName: currentPlan?.name,
          targetPlanId: targetPlan.id,
          targetPlanName: targetPlan.name,
        },
      });

      return NextResponse.json({
        success: true,
        upgraded: true,
        message: `Upgraded to ${targetPlan.name} successfully. Quotas expanded immediately!`,
        plan: targetPlan,
      });
    }

    // 2. Plan Downgrades: Staged for Cycle Rollover
    if (sub && sub.providerSubscriptionId && targetPlan.razorpayPlanId) {
      await updateRazorpaySubscription(sub.providerSubscriptionId, {
        planId: targetPlan.razorpayPlanId,
        scheduleChangeAt: "cycle_end",
      });
    }

    if (sub) {
      await updateSubscription(sub.id, {
        scheduledPlanId: targetPlan.id,
      });
    }

    const effectiveDate = sub?.currentPeriodEnd
      ? new Date(sub.currentPeriodEnd).toLocaleDateString()
      : "the end of your current billing period";

    await recordPlanActivity({
      userId: user.id,
      planId: targetPlan.id,
      activityType: "downgrade_scheduled",
      title: `Plan Downgrade Scheduled (${targetPlan.name})`,
      description: `Downgrade to ${targetPlan.name} scheduled for ${effectiveDate}. You will retain full features until then.`,
      amount: targetPlan.price,
      currency: targetPlan.currency,
      status: "pending",
      metadata: {
        currentPlanId: currentPlan?.id,
        targetPlanId: targetPlan.id,
        effectiveDate,
      },
    });

    return NextResponse.json({
      success: true,
      scheduled: true,
      effectiveDate,
      message: `Downgrade to ${targetPlan.name} scheduled for ${effectiveDate}. You will retain full features until then.`,
      plan: targetPlan,
    });
  } catch (error: any) {
    console.error("[POST /api/billing/subscriptions/change-plan] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to change subscription plan." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
  }

  try {
    const success = await cancelScheduledDowngrade(user.id);
    if (!success) {
      return NextResponse.json(
        { success: false, error: "No active scheduled downgrade found to cancel." },
        { status: 400 }
      );
    }

    await recordPlanActivity({
      userId: user.id,
      planId: null,
      activityType: "downgrade_cancelled",
      title: "Scheduled Downgrade Cancelled",
      description: "Cancelled scheduled plan downgrade. Retained current active plan with existing quotas.",
      amount: null,
      currency: "INR",
      status: "completed",
    });

    return NextResponse.json({
      success: true,
      message: "Scheduled downgrade has been cancelled. You will remain on your current plan.",
    });
  } catch (err: any) {
    console.error("[DELETE /api/billing/subscriptions/change-plan] Error:", err);
    return NextResponse.json(
      { success: false, error: err?.message || "Failed to cancel scheduled downgrade." },
      { status: 500 }
    );
  }
}
