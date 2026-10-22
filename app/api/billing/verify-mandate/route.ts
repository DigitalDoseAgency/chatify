import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserById } from "@/lib/db/queries/users";
import { getPlanById } from "@/lib/db/queries/plans";
import {
  getBillingCustomerByUserId,
  upsertBillingCustomer,
  upsertSubscription,
  upsertInvoice,
  getSubscriptionByExternalId,
  recordPlanActivity,
} from "@/lib/db/queries/subscriptions";
import { verifyRazorpayMandateSignature } from "@/lib/billing/razorpay";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema/users";
import { eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      razorpayPaymentId,
      razorpaySubscriptionId,
      razorpaySignature,
      planId,
    } = body;

    if (!razorpayPaymentId || !razorpaySubscriptionId || !razorpaySignature || !planId) {
      return NextResponse.json(
        { success: false, error: "Missing required verification parameters." },
        { status: 400 }
      );
    }

    // 1. Verify Razorpay mandate signature
    const isValid = verifyRazorpayMandateSignature({
      razorpayPaymentId,
      razorpaySubscriptionId,
      razorpaySignature,
    });

    if (!isValid) {
      return NextResponse.json(
        { success: false, error: "Invalid mandate signature. Verification failed." },
        { status: 400 }
      );
    }

    // 2. Fetch target plan
    const plan = await getPlanById(planId);
    if (!plan) {
      return NextResponse.json({ success: false, error: "Plan not found." }, { status: 404 });
    }

    // 3. Ensure billing customer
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

    // 4. Calculate trial boundaries (if user has already used their free trial, activate immediately)
    const { getUserSubscriptionStatus } = await import("@/lib/billing/subscription-service");
    const subStatus = await getUserSubscriptionStatus(user.id);
    const hasAlreadyTrialed = subStatus.isTrialExpired;

    const trialDays = (!hasAlreadyTrialed && plan.isTrialEnabled) ? (plan.trialDays || 7) : 0;
    const now = new Date();
    const trialEndsAt = trialDays > 0 ? new Date(now.getTime() + trialDays * 86400 * 1000) : null;
    const currentPeriodEnd =
      trialEndsAt ||
      new Date(now.getTime() + (plan.billingCycle === "yearly" ? 365 : 30) * 86400 * 1000);

    // 4b. Determine payment amount and whether full payment or ₹2 mandate authorization
    const isFullPayment = trialDays === 0;
    let paymentAmount = isFullPayment ? parseFloat(plan.price).toFixed(2) : "2.00";
    let hostedInvoiceUrl: string | null = null;
    let rzpInvoiceId: string | null = null;

    try {
      const { fetchRazorpayPayment, fetchRazorpaySubscriptionInvoices } = await import("@/lib/billing/razorpay");
      const [rzpPayment, rzpInvoices] = await Promise.all([
        fetchRazorpayPayment(razorpayPaymentId),
        fetchRazorpaySubscriptionInvoices(razorpaySubscriptionId),
      ]);

      if (rzpPayment?.amount) {
        paymentAmount = (rzpPayment.amount / 100).toFixed(2);
      }
      if (rzpInvoices && rzpInvoices.length > 0) {
        const matchingInv = rzpInvoices.find((i) => i.payment_id === razorpayPaymentId) || rzpInvoices[0];
        if (matchingInv) {
          hostedInvoiceUrl = matchingInv.short_url || null;
          rzpInvoiceId = matchingInv.id;
          if (matchingInv.amount_paid) {
            paymentAmount = (matchingInv.amount_paid / 100).toFixed(2);
          }
        }
      }
    } catch (rzpErr) {
      console.warn("[verify-mandate] Could not fetch Razorpay payment/invoice entity:", rzpErr);
    }

    // 5. Upsert subscription record
    const subRecord = await upsertSubscription({
      userId: user.id,
      customerId: customer.id,
      planId: plan.id,
      provider: "razorpay",
      providerSubscriptionId: razorpaySubscriptionId,
      status: trialDays > 0 ? "trialing" : "active",
      billingCycle: plan.billingCycle,
      currentPeriodStart: now,
      currentPeriodEnd,
      trialEndsAt,
      metadata: {
        lastPaymentId: razorpayPaymentId,
        authorizedAt: now.toISOString(),
        paymentAmount,
        isFullPayment,
        trialDays,
        providerInvoiceId: rzpInvoiceId,
      },
    });

    // 5b. Record payment invoice & plan activity (Full Payment or ₹2 Mandate Verification)
    try {
      await upsertInvoice({
        userId: user.id,
        subscriptionId: subRecord?.id,
        providerInvoiceId: razorpayPaymentId,
        amountDue: paymentAmount,
        amountPaid: paymentAmount,
        currency: (plan.currency || "INR").toUpperCase(),
        status: "paid",
        hostedInvoiceUrl,
        paidAt: now,
      });

      await recordPlanActivity({
        userId: user.id,
        planId: plan.id,
        activityType: trialDays > 0 ? "trial_started" : "plan_subscribed",
        title: isFullPayment
          ? `Full Payment Received (₹${paymentAmount})`
          : `₹2.00 Mandate Verified & Trial Activated`,
        description: isFullPayment
          ? `Full payment of ₹${paymentAmount} settled for ${plan.name} via Razorpay (${razorpayPaymentId}). Subscription active.`
          : `₹2.00 refundable authorization charge processed via Razorpay (${razorpayPaymentId}). Auto-debit mandate registered for ${plan.name}.`,
        amount: paymentAmount,
        currency: (plan.currency || "INR").toUpperCase(),
        status: "completed",
        metadata: {
          paymentId: razorpayPaymentId,
          providerSubscriptionId: razorpaySubscriptionId,
          authorizedAt: now.toISOString(),
          isFullPayment,
          hostedInvoiceUrl,
        },
      });
    } catch (invErr) {
      console.warn("[verify-mandate] Warning saving mandate/payment invoice & activity:", invErr);
    }

    // 6. Update user's active plan foreign key
    await db.update(users).set({ planId: plan.id }).where(eq(users.id, user.id));

    return NextResponse.json({
      success: true,
      message:
        trialDays > 0
          ? `Your ${trialDays}-day free trial for "${plan.name}" has been activated successfully!`
          : `Successfully subscribed to "${plan.name}"!`,
      plan,
    });
  } catch (error: any) {
    console.error("[POST /api/billing/verify-mandate] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to verify mandate." },
      { status: 500 }
    );
  }
}
