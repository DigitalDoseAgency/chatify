import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getSubscriptionByUserId,
  setSubscriptionCancelAtPeriodEnd,
} from "@/lib/db/queries/subscriptions";
import { cancelRazorpaySubscription } from "@/lib/billing/razorpay";

export const dynamic = "force-dynamic";

export async function POST() {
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
    const subData = await getSubscriptionByUserId(user.id);
    const sub = subData.subscription;

    if (!sub) {
      return NextResponse.json(
        { success: false, error: "No active subscription found to cancel." },
        { status: 404 }
      );
    }

    // Cancel on Razorpay at cycle end
    if (sub.providerSubscriptionId) {
      await cancelRazorpaySubscription(sub.providerSubscriptionId, true);
    }

    // Update local database to stage cancellation at period end
    const updated = await setSubscriptionCancelAtPeriodEnd(user.id, true);

    const effectiveDate = sub.currentPeriodEnd
      ? new Date(sub.currentPeriodEnd).toLocaleDateString()
      : "the end of your current billing period";

    return NextResponse.json({
      success: true,
      subscription: updated,
      effectiveDate,
      message: `Your subscription has been scheduled for cancellation on ${effectiveDate}. You will retain full access until then.`,
    });
  } catch (error: any) {
    console.error("[POST /api/billing/subscriptions/cancel] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to cancel subscription." },
      { status: 500 }
    );
  }
}
