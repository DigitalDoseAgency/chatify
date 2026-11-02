import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserById } from "@/lib/db/queries/users";
import { getPlanById } from "@/lib/db/queries/plans";
import {
  upsertBillingCustomer,
  getBillingCustomerByUserId,
  upsertSubscription,
} from "@/lib/db/queries/subscriptions";
import {
  createRazorpayPlan,
  createRazorpaySubscription,
  buildRazorpayCheckoutOptions,
} from "@/lib/billing/razorpay";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema/users";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
  }

  // Only business tenant accounts can subscribe to platform plans
  if (user.role !== "business" && user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Only business accounts can manage plans." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const planId = body.planId?.toString();

    if (!planId) {
      return NextResponse.json({ success: false, error: "Plan ID is required." }, { status: 400 });
    }

    const plan = await getPlanById(planId);
    if (!plan) {
      return NextResponse.json({ success: false, error: "Plan not found." }, { status: 404 });
    }

    if (!plan.isActive) {
      return NextResponse.json(
        { success: false, error: "This plan is currently not available." },
        { status: 400 }
      );
    }

    // 1. Handle Free Tiers (Price 0.00)
    if (parseFloat(plan.price) === 0) {
      await db.update(users).set({ planId: plan.id }).where(eq(users.id, user.id));

      let customer = await getBillingCustomerByUserId(user.id);
      if (!customer) {
        customer = await upsertBillingCustomer({
          userId: user.id,
          provider: "razorpay",
          providerCustomerId: `cust_free_${user.id.slice(0, 8)}`,
          billingEmail: user.email || undefined,
          billingName: user.username || undefined,
          currency: plan.currency,
        });
      }

      await upsertSubscription({
        userId: user.id,
        customerId: customer.id,
        planId: plan.id,
        provider: "razorpay",
        providerSubscriptionId: `sub_free_${user.id.slice(0, 8)}_${Date.now()}`,
        status: "active",
        billingCycle: plan.billingCycle,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 365 * 86400 * 1000), // 1 year free
      });

      return NextResponse.json({
        success: true,
        isFree: true,
        message: `Successfully switched to "${plan.name}".`,
        plan,
      });
    }

    // 2. Handle Paid Tiers via Razorpay
    const dbUser = await getUserById(user.id);
    let customer = await getBillingCustomerByUserId(user.id);
    if (!customer) {
      customer = await upsertBillingCustomer({
        userId: user.id,
        provider: "razorpay",
        providerCustomerId: `cust_${user.id.replace(/-/g, "").slice(0, 14)}`,
        billingEmail: user.email || undefined,
        billingName: user.username || undefined,
        billingPhone: dbUser?.phoneNumber || undefined,
        currency: plan.currency,
      });
    }

    // Ensure plan has a synchronized Razorpay Plan ID
    let razorpayPlanId = plan.razorpayPlanId;
    if (!razorpayPlanId) {
      const rzpPlan = await createRazorpayPlan({
        name: plan.name,
        description: plan.description,
        price: parseFloat(plan.price),
        currency: plan.currency,
        billingCycle: plan.billingCycle,
      });
      if (rzpPlan?.id) {
        razorpayPlanId = rzpPlan.id;
        // Cache on local plan record
        const { updatePlan } = await import("@/lib/db/queries/plans");
        await updatePlan(plan.id, { razorpayPlanId: rzpPlan.id });
      }
    }

    if (!razorpayPlanId) {
      return NextResponse.json(
        {
          success: false,
          error: "Failed to initialize payment gateway plan. Please contact support.",
        },
        { status: 500 }
      );
    }

    // Check if user has already used their free trial
    const { getUserSubscriptionStatus } = await import("@/lib/billing/subscription-service");
    const subStatus = await getUserSubscriptionStatus(user.id);
    const hasAlreadyTrialed = subStatus.isTrialExpired || subStatus.subscription !== null;

    // Only apply trial deferral if user is eligible for an initial free trial
    const trialDays = (!hasAlreadyTrialed && plan.isTrialEnabled) ? (plan.trialDays || 7) : 0;
    let startAt: number | undefined = undefined;
    if (trialDays > 0) {
      startAt = Math.floor(Date.now() / 1000) + trialDays * 86400;
    }

    // Pass ₹2 (200 paise) upfront addon for free trial mandate registration.
    // This explicitly instructs Razorpay to charge ₹2.00 instead of its ₹5.00 fallback token amount.
    const addons =
      trialDays > 0
        ? [
            {
              item: {
                name: "Mandate Registration & Verification",
                amount: 200, // 200 paise = ₹2.00
                currency: (plan.currency || "INR").toUpperCase(),
                description: "₹2 Refundable Mandate Authorization",
              },
            },
          ]
        : undefined;

    let rzpSub = await createRazorpaySubscription({
      planId: razorpayPlanId,
      totalCount: plan.billingCycle === "yearly" ? 10 : 120,
      quantity: 1,
      customerNotify: 1,
      startAt,
      addons,
      notes: {
        userId: user.id,
        planId: plan.id,
        trialDays: String(trialDays),
      },
    });

    // Self-healing: If Razorpay rejected because plan_id does not exist on this environment
    // (e.g. test plan ID from dev database being used with live keys, or plan was deleted on Razorpay),
    // automatically generate a fresh plan on active Razorpay credentials and retry subscription creation.
    if (
      !rzpSub?.id &&
      rzpSub?.error &&
      (rzpSub.error.description?.toLowerCase().includes("plan") ||
        rzpSub.error.field === "plan_id" ||
        rzpSub.error.code === "BAD_REQUEST_ERROR")
    ) {
      const errDesc = rzpSub.error.description?.toLowerCase() || "";
      if (errDesc.includes("not exist") || errDesc.includes("invalid") || rzpSub.error.field === "plan_id") {
        console.warn(
          `[POST /api/billing/checkout] Plan ID "${razorpayPlanId}" does not exist on active Razorpay account. Re-syncing plan entity...`
        );
        const newRzpPlan = await createRazorpayPlan({
          name: plan.name,
          description: plan.description,
          price: parseFloat(plan.price),
          currency: plan.currency,
          billingCycle: plan.billingCycle,
        });

        if (newRzpPlan?.id) {
          razorpayPlanId = newRzpPlan.id;
          const { updatePlan } = await import("@/lib/db/queries/plans");
          await updatePlan(plan.id, { razorpayPlanId: newRzpPlan.id });

          // Retry subscription creation with the new active plan ID
          rzpSub = await createRazorpaySubscription({
            planId: razorpayPlanId,
            totalCount: plan.billingCycle === "yearly" ? 10 : 120,
            quantity: 1,
            customerNotify: 1,
            startAt,
            addons,
            notes: {
              userId: user.id,
              planId: plan.id,
              trialDays: String(trialDays),
            },
          });
        }
      }
    }

    if (!rzpSub?.id) {
      const rawError = rzpSub?.error?.description || "";
      const errorMsg = rawError
        ? `Razorpay: ${rawError}`
        : "Failed to create subscription session with Razorpay. Please verify gateway configuration.";

      return NextResponse.json(
        {
          success: false,
          error: errorMsg,
          razorpayCode: rzpSub?.error?.code,
        },
        { status: 500 }
      );
    }

    const keyId = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || process.env.RAZORPAY_KEY_ID;

    const gatewayOptions = buildRazorpayCheckoutOptions({
      keyId: keyId || "",
      subscriptionId: rzpSub.id,
      planName: plan.name,
      trialDays,
      user: {
        name: user.username || "",
        email: user.email || "",
        phone: dbUser?.phoneNumber || "",
      },
    });

    return NextResponse.json({
      success: true,
      isFree: false,
      subscriptionId: rzpSub.id,
      keyId,
      gatewayConfig: {
        theme: gatewayOptions.theme,
        modal: {
          backdropclose: gatewayOptions.modal.backdropclose,
          confirm_close: gatewayOptions.modal.confirm_close,
          escape: gatewayOptions.modal.escape,
          handleback: gatewayOptions.modal.handleback,
          animation: gatewayOptions.modal.animation,
        },
        config: gatewayOptions.config,
      },
      plan: {
        id: plan.id,
        name: plan.name,
        description: plan.description,
        price: plan.price,
        currency: plan.currency,
        billingCycle: plan.billingCycle,
        trialDays,
        isTrialEnabled: plan.isTrialEnabled,
        maxTeamMembers: plan.maxTeamMembers,
        maxWhatsappNumbers: plan.maxWhatsappNumbers,
      },
      user: {
        name: user.username || "",
        email: user.email || "",
        phone: dbUser?.phoneNumber || "",
      },
    });
  } catch (error: any) {
    console.error("[POST /api/billing/checkout] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to initialize checkout." },
      { status: 500 }
    );
  }
}
