import { eq, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema/users";
import { plans, type Plan } from "@/lib/db/schema/plans";
import {
  subscriptions,
  billingCustomers,
  type Subscription,
  type SubscriptionStatus,
} from "@/lib/db/schema/subscriptions";
import {
  getPlanById,
  getPlanBySlug,
  getActivePublicPlans,
  ensurePlansTableExists,
} from "@/lib/db/queries/plans";
import {
  ensureBillingTablesExist,
  getBillingCustomerByUserId,
  upsertBillingCustomer,
} from "@/lib/db/queries/subscriptions";
import { getUserById } from "@/lib/db/queries/users";

export interface SubscriptionEvaluation {
  hasActiveSubscription: boolean;
  isTrial: boolean;
  isTrialExpired: boolean;
  trialEndsAt: Date | null;
  trialDaysRemaining: number;
  status: SubscriptionStatus | "none" | "expired";
  disallowEverything: boolean;
  plan: Plan | null;
  subscription: Subscription | null;
  reason?: string;
}

/**
 * Calculates start and end dates for a trial plan based on its configured trialDays
 */
export function calculateTrialBoundaries(
  plan: Pick<Plan, "trialDays" | "isTrialEnabled">,
  now: Date = new Date()
): {
  trialDays: number;
  trialEndsAt: Date;
  currentPeriodEnd: Date;
} {
  const trialDays = plan.isTrialEnabled ? (plan.trialDays ?? 7) : 0;
  const trialEndsAt = new Date(now.getTime() + trialDays * 86400 * 1000);
  return {
    trialDays,
    trialEndsAt,
    currentPeriodEnd: trialEndsAt,
  };
}

/**
 * Pure evaluation function for subscription state and free trial validity.
 * Evaluates whether access should be granted or disallowed.
 */
export function evaluateSubscriptionStatus(params: {
  subscription: Subscription | null;
  plan: Plan | null;
  role?: string;
  now?: Date;
}): SubscriptionEvaluation {
  const { subscription, plan, role, now = new Date() } = params;

  // Super Admins are exempt from trial and subscription gating
  if (role === "admin") {
    return {
      hasActiveSubscription: true,
      isTrial: false,
      isTrialExpired: false,
      trialEndsAt: null,
      trialDaysRemaining: 9999,
      status: "active",
      disallowEverything: false,
      plan: plan || null,
      subscription: subscription || null,
    };
  }

  // If no subscription record exists at all
  if (!subscription) {
    return {
      hasActiveSubscription: false,
      isTrial: false,
      isTrialExpired: false,
      trialEndsAt: null,
      trialDaysRemaining: 0,
      status: "none",
      disallowEverything: true,
      plan: plan || null,
      subscription: null,
      reason: "No subscription or active free trial found.",
    };
  }

  const rawStatus = subscription.status;
  const currentPeriodEnd = subscription.currentPeriodEnd
    ? new Date(subscription.currentPeriodEnd)
    : null;
  const trialEndsAt = subscription.trialEndsAt ? new Date(subscription.trialEndsAt) : null;

  // 1. Paid Active Subscription
  if (rawStatus === "active") {
    const isPeriodValid = currentPeriodEnd ? now <= currentPeriodEnd : true;
    if (isPeriodValid) {
      return {
        hasActiveSubscription: true,
        isTrial: false,
        isTrialExpired: false,
        trialEndsAt,
        trialDaysRemaining: 0,
        status: "active",
        disallowEverything: false,
        plan: plan || null,
        subscription,
      };
    } else {
      return {
        hasActiveSubscription: false,
        isTrial: false,
        isTrialExpired: false,
        trialEndsAt,
        trialDaysRemaining: 0,
        status: "expired",
        disallowEverything: true,
        plan: plan || null,
        subscription,
        reason: "Subscription period has ended. Please renew to continue.",
      };
    }
  }

  // 2. Free Trial in Progress
  if (rawStatus === "trialing") {
    if (trialEndsAt && now < trialEndsAt) {
      const diffMs = trialEndsAt.getTime() - now.getTime();
      const daysRemaining = Math.max(1, Math.ceil(diffMs / (86400 * 1000)));

      return {
        hasActiveSubscription: true,
        isTrial: true,
        isTrialExpired: false,
        trialEndsAt,
        trialDaysRemaining: daysRemaining,
        status: "trialing",
        disallowEverything: false,
        plan: plan || null,
        subscription,
      };
    }

    // Trial has expired! "After free trial days, if they didn't subscribe to any plan, disallow everything."
    return {
      hasActiveSubscription: false,
      isTrial: true,
      isTrialExpired: true,
      trialEndsAt,
      trialDaysRemaining: 0,
      status: "expired",
      disallowEverything: true,
      plan: plan || null,
      subscription,
      reason: "Your free trial has expired. Please subscribe to a plan to continue.",
    };
  }

  // 3. Past due, canceled, paused, or unpaid
  const isTrialActuallyExpired = Boolean(trialEndsAt && now >= trialEndsAt);
  return {
    hasActiveSubscription: false,
    isTrial: false,
    isTrialExpired: isTrialActuallyExpired,
    trialEndsAt,
    trialDaysRemaining: 0,
    status: rawStatus,
    disallowEverything: true,
    plan: plan || null,
    subscription,
    reason: `Subscription is ${rawStatus}. Please choose a plan to continue.`,
  };
}

/**
 * Fetch and evaluate live subscription status for a tenant user from PostgreSQL.
 */
export async function getUserSubscriptionStatus(
  userId: string,
  now: Date = new Date()
): Promise<SubscriptionEvaluation> {
  try {
    await ensureBillingTablesExist();

    // 1. Fetch user to check role & assigned planId
    const dbUser = await getUserById(userId);
    if (!dbUser) {
      return {
        hasActiveSubscription: false,
        isTrial: false,
        isTrialExpired: false,
        trialEndsAt: null,
        trialDaysRemaining: 0,
        status: "none",
        disallowEverything: true,
        plan: null,
        subscription: null,
        reason: "User not found.",
      };
    }

    if (dbUser.role === "admin") {
      return evaluateSubscriptionStatus({
        subscription: null,
        plan: null,
        role: "admin",
        now,
      });
    }

    // 2. Fetch user's latest subscription joined with plan
    const [subRow] = await db
      .select({
        subscription: subscriptions,
        plan: plans,
      })
      .from(subscriptions)
      .leftJoin(plans, eq(subscriptions.planId, plans.id))
      .where(eq(subscriptions.userId, userId))
      .orderBy(desc(subscriptions.createdAt))
      .limit(1);

    let plan = subRow?.plan || null;
    if (!plan && dbUser.planId) {
      plan = (await getPlanById(dbUser.planId)) || null;
    }

    return evaluateSubscriptionStatus({
      subscription: subRow?.subscription || null,
      plan,
      role: dbUser.role,
      now,
    });
  } catch (err) {
    console.error("[getUserSubscriptionStatus] Error querying status:", err);
    return {
      hasActiveSubscription: false,
      isTrial: false,
      isTrialExpired: false,
      trialEndsAt: null,
      trialDaysRemaining: 0,
      status: "none",
      disallowEverything: true,
      plan: null,
      subscription: null,
      reason: "Could not evaluate subscription status.",
    };
  }
}

/**
 * Starts a free trial for a user based on the selected plan.
 * Assigns that plan's free days and creates/updates the subscription record.
 * If user already has an active or past subscription, does not overwrite it.
 */
export async function startUserFreeTrial(
  userId: string,
  planIdOrSlug?: string,
  now: Date = new Date()
): Promise<SubscriptionEvaluation> {
  await ensurePlansTableExists();
  await ensureBillingTablesExist();

  // 1. Check if user already has a subscription
  const existingSubStatus = await getUserSubscriptionStatus(userId, now);
  if (existingSubStatus.subscription) {
    // Already has a subscription record; do not grant duplicate trial
    return existingSubStatus;
  }

  // 2. Resolve plan to activate
  let targetPlan: Plan | undefined;
  if (planIdOrSlug) {
    targetPlan = (await getPlanById(planIdOrSlug)) || (await getPlanBySlug(planIdOrSlug));
  }

  if (!targetPlan) {
    // Check if user has a planId assigned on user record
    const user = await getUserById(userId);
    if (user?.planId) {
      targetPlan = await getPlanById(user.planId);
    }
  }

  if (!targetPlan) {
    // Fallback: Default to "starter-growth" or "free-trial" or lowest sortOrder active public plan
    const publicPlans = await getActivePublicPlans();
    targetPlan =
      publicPlans.find((p) => p.slug === "starter-growth") ||
      publicPlans.find((p) => p.slug === "free-trial") ||
      publicPlans[0];
  }

  if (!targetPlan) {
    console.warn("[startUserFreeTrial] No plan available to initialize trial for user:", userId);
    return existingSubStatus;
  }

  // 3. Calculate trial boundaries according to selected plan's trialDays
  const { trialDays, trialEndsAt, currentPeriodEnd } = calculateTrialBoundaries(targetPlan, now);

  // 4. Ensure billing customer exists
  const user = await getUserById(userId);
  let customer = await getBillingCustomerByUserId(userId);
  if (!customer) {
    customer = await upsertBillingCustomer({
      userId,
      provider: "razorpay",
      providerCustomerId: `cust_${userId.replace(/-/g, "").slice(0, 14)}`,
      billingEmail: user?.email || undefined,
      billingName: user?.username || undefined,
      billingPhone: user?.phoneNumber || undefined,
      currency: targetPlan.currency,
    });
  }

  // 5. Create Subscription record with 'trialing' status
  const providerSubscriptionId = `trial_${userId.replace(/-/g, "").slice(0, 8)}_${Date.now()}`;
  const [newSub] = await db
    .insert(subscriptions)
    .values({
      userId,
      customerId: customer.id,
      planId: targetPlan.id,
      provider: "razorpay",
      providerSubscriptionId,
      status: "trialing",
      billingCycle: targetPlan.billingCycle,
      currentPeriodStart: now,
      currentPeriodEnd,
      trialEndsAt,
      cancelAtPeriodEnd: false,
      metadata: {
        isFreeTrial: true,
        trialDays,
        activatedAt: now.toISOString(),
        selectedPlanSlug: targetPlan.slug,
      },
    })
    .returning();

  // 6. Update user's assigned plan foreign key
  await db
    .update(users)
    .set({
      planId: targetPlan.id,
      updatedAt: new Date(),
    })
    .where(eq(users.id, userId));

  return evaluateSubscriptionStatus({
    subscription: newSub,
    plan: targetPlan,
    role: user?.role,
    now,
  });
}
