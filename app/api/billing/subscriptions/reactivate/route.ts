import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getSubscriptionByUserId,
  setSubscriptionCancelAtPeriodEnd,
} from "@/lib/db/queries/subscriptions";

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
        { success: false, error: "No active subscription found to reactivate." },
        { status: 404 }
      );
    }

    if (!sub.cancelAtPeriodEnd) {
      return NextResponse.json(
        { success: false, error: "Subscription is not scheduled for cancellation." },
        { status: 400 }
      );
    }

    // Revert cancel_at_period_end to false in database
    const updated = await setSubscriptionCancelAtPeriodEnd(user.id, false);

    return NextResponse.json({
      success: true,
      subscription: updated,
      message: "Subscription reactivated successfully! Automatic renewals have been restored.",
    });
  } catch (error: any) {
    console.error("[POST /api/billing/subscriptions/reactivate] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to reactivate subscription." },
      { status: 500 }
    );
  }
}
