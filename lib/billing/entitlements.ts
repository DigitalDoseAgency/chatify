import { getUserPlanWithUsage } from "@/lib/db/queries/plans";
import { getSubscriptionByUserId } from "@/lib/db/queries/subscriptions";
import { type Plan } from "@/lib/db/schema/plans";
import { type Subscription, type SubscriptionStatus } from "@/lib/db/schema/subscriptions";

/**
 * Custom Quota Exceeded Exception
 */
export class QuotaExceededError extends Error {
  constructor(
    message: string,
    public readonly resource: "contacts" | "campaigns" | "messages" | "team_members" | "whatsapp_numbers",
    public readonly limit: number,
    public readonly current: number
  ) {
    super(message);
    this.name = "QuotaExceededError";
  }
}

/**
 * Custom Subscription Suspended Exception
 */
export class SubscriptionSuspendedError extends Error {
  constructor(
    message: string = "Subscription is suspended. Settle unpaid invoices to restore full capabilities."
  ) {
    super(message);
    this.name = "SubscriptionSuspendedError";
  }
}

/**
 * Feature Not Available Exception
 */
export class FeatureNotAvailableError extends Error {
  constructor(public readonly feature: string) {
    super(`Feature '${feature}' is not available on your current plan.`);
    this.name = "FeatureNotAvailableError";
  }
}

/**
 * Custom No Active Plan Exception
 */
export class NoActivePlanError extends Error {
  constructor(
    message: string = "No active subscription plan found. Please subscribe to a plan to continue."
  ) {
    super(message);
    this.name = "NoActivePlanError";
  }
}

export interface TenantEntitlements {
  plan: Plan | null;
  subscription: Subscription | null;
  limits: {
    maxContacts: number;
    maxCampaigns: number;
    maxMessages: number | null;
    maxTeamMembers: number;
    maxWhatsappNumbers: number;
  };
  usage: {
    contactsCount: number;
    campaignsCount: number;
    agentsCount: number;
    whatsappNumbersCount: number;
    messagesCount: number;
  };
  status: SubscriptionStatus;
  isTrialing: boolean;
  isActive: boolean;
  isPastDue: boolean;
  isSuspended: boolean;
  isDegraded: boolean;
  isOverQuota: boolean;
  canAddContacts: boolean;
  canDispatchCampaigns: boolean;
  canInviteAgents: boolean;
  dunningGracePeriodEndsAt: Date | null;
}

/**
 * Get comprehensive billing entitlements, limits, usage metrics, and degradation state for a tenant
 */
export async function getTenantEntitlements(userId: string): Promise<TenantEntitlements> {
  const { getUserSubscriptionStatus } = await import("@/lib/billing/subscription-service");

  const [planData, subData, subStatus] = await Promise.all([
    getUserPlanWithUsage(userId),
    getSubscriptionByUserId(userId),
    getUserSubscriptionStatus(userId).catch(() => null),
  ]);

  const plan = subStatus?.plan || planData.activePlan;
  const usage = planData.usage;
  const subscription = subStatus?.subscription || subData.subscription;

  if (!plan) {
    const isPlanOver = Boolean(
      subscription && subscription.status === "unpaid"
    );
    return {
      plan: null,
      subscription,
      limits: {
        maxContacts: 0,
        maxCampaigns: 0,
        maxMessages: 0,
        maxTeamMembers: 1,
        maxWhatsappNumbers: 1,
      },
      usage,
      status: (subscription?.status as SubscriptionStatus) || "incomplete",
      isTrialing: false,
      isActive: false,
      isPastDue: false,
      isSuspended: isPlanOver,
      isDegraded: isPlanOver,
      isOverQuota: false,
      canAddContacts: false,
      canDispatchCampaigns: false,
      canInviteAgents: false,
      dunningGracePeriodEndsAt: null,
    };
  }

  const isTrialExpired = subStatus?.isTrialExpired ?? false;
  const disallowEverything = subStatus ? subStatus.disallowEverything : true;

  const rawStatus =
    (subStatus?.status as SubscriptionStatus) ||
    (subscription?.status as SubscriptionStatus) ||
    (plan.price === "0" || plan.price === "0.00" ? "active" : "trialing");
  const isPastDue = rawStatus === "past_due";
  // Soft suspension applies specifically when a paid subscription is unpaid (plan is over)
  const isSuspended =
    rawStatus === "unpaid" ||
    (isPastDue &&
      Boolean(
        subscription?.dunningGracePeriodEndsAt &&
          new Date(subscription.dunningGracePeriodEndsAt) <= new Date()
      ));
  const isDegraded = isPastDue || isSuspended;
  const isTrialing = rawStatus === "trialing" && !isTrialExpired;
  const isActive = rawStatus === "active" && !disallowEverything;

  const isOverQuota = usage.contactsCount > plan.maxContacts;

  const hasActiveAccess = (isActive || isTrialing) && !isSuspended && !disallowEverything;
  const canAddContacts = hasActiveAccess && !isOverQuota && usage.contactsCount < plan.maxContacts;
  const canDispatchCampaigns = hasActiveAccess && usage.campaignsCount < plan.maxCampaigns;
  const canInviteAgents = hasActiveAccess && usage.agentsCount < plan.maxTeamMembers;

  return {
    plan,
    subscription,
    limits: {
      maxContacts: plan.maxContacts,
      maxCampaigns: plan.maxCampaigns,
      maxMessages: plan.maxMessages,
      maxTeamMembers: plan.maxTeamMembers,
      maxWhatsappNumbers: plan.maxWhatsappNumbers,
    },
    usage,
    status: rawStatus,
    isTrialing,
    isActive,
    isPastDue,
    isSuspended,
    isDegraded,
    isOverQuota,
    canAddContacts,
    canDispatchCampaigns,
    canInviteAgents,
    dunningGracePeriodEndsAt: subscription?.dunningGracePeriodEndsAt || null,
  };
}

/**
 * Assert that the tenant can add the specified number of contacts.
 * Throws QuotaExceededError or SubscriptionSuspendedError if disallowed.
 */
export async function assertCanAddContacts(userId: string, countToAdd: number = 1): Promise<void> {
  const entitlements = await getTenantEntitlements(userId);

  if (!entitlements.plan) {
    throw new NoActivePlanError(
      "No active subscription plan found. Please subscribe to a plan to add contacts."
    );
  }

  if (entitlements.isSuspended) {
    throw new SubscriptionSuspendedError(
      "Cannot add contacts: subscription is suspended. Please settle outstanding invoices."
    );
  }

  if (entitlements.usage.contactsCount + countToAdd > entitlements.limits.maxContacts) {
    throw new QuotaExceededError(
      `Contact capacity exceeded. Your plan allows up to ${entitlements.limits.maxContacts.toLocaleString()} contacts, and you currently have ${entitlements.usage.contactsCount.toLocaleString()}.`,
      "contacts",
      entitlements.limits.maxContacts,
      entitlements.usage.contactsCount
    );
  }
}

/**
 * Assert that the tenant can launch/dispatch a marketing campaign.
 * Throws QuotaExceededError or SubscriptionSuspendedError if disallowed.
 */
export async function assertCanDispatchCampaign(userId: string, messageCount?: number): Promise<void> {
  const entitlements = await getTenantEntitlements(userId);

  if (!entitlements.plan) {
    throw new NoActivePlanError(
      "No active subscription plan found. Please subscribe to a plan to dispatch campaigns."
    );
  }

  if (entitlements.isSuspended) {
    throw new SubscriptionSuspendedError(
      "Broadcast campaigns are suspended due to an outstanding billing issue. Please settle your account to resume."
    );
  }

  if (entitlements.usage.campaignsCount >= entitlements.limits.maxCampaigns) {
    throw new QuotaExceededError(
      `Monthly campaign limit reached (${entitlements.usage.campaignsCount}/${entitlements.limits.maxCampaigns}). Upgrade your plan to broadcast more campaigns this month.`,
      "campaigns",
      entitlements.limits.maxCampaigns,
      entitlements.usage.campaignsCount
    );
  }

  if (
    entitlements.limits.maxMessages &&
    messageCount &&
    entitlements.usage.messagesCount + messageCount > entitlements.limits.maxMessages
  ) {
    throw new QuotaExceededError(
      `Monthly message volume limit reached (${entitlements.usage.messagesCount}/${entitlements.limits.maxMessages}). Upgrade your plan to send more broadcast messages.`,
      "messages",
      entitlements.limits.maxMessages,
      entitlements.usage.messagesCount
    );
  }
}

/**
 * Assert that the tenant can invite an additional team member.
 * Throws QuotaExceededError or SubscriptionSuspendedError if disallowed.
 */
export async function assertCanInviteAgent(userId: string): Promise<void> {
  const entitlements = await getTenantEntitlements(userId);

  if (!entitlements.plan) {
    throw new NoActivePlanError(
      "No active subscription plan found. Please subscribe to a plan to invite team members."
    );
  }

  if (entitlements.isSuspended) {
    throw new SubscriptionSuspendedError(
      "Team member invitations are paused while subscription is suspended."
    );
  }

  if (entitlements.usage.agentsCount >= entitlements.limits.maxTeamMembers) {
    throw new QuotaExceededError(
      `Team member seat limit reached (${entitlements.usage.agentsCount}/${entitlements.limits.maxTeamMembers}). Upgrade your plan to add more team members.`,
      "team_members",
      entitlements.limits.maxTeamMembers,
      entitlements.usage.agentsCount
    );
  }
}
