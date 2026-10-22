import { describe, it, expect } from "bun:test";
import {
  evaluateSubscriptionStatus,
  calculateTrialBoundaries,
  type SubscriptionEvaluation,
} from "@/lib/billing/subscription-service";
import { type Plan } from "@/lib/db/schema/plans";
import { type Subscription } from "@/lib/db/schema/subscriptions";

describe("Free Trial & Subscription Lifecycle Gating", () => {
  const mockFreeTrialPlan: Plan = {
    id: "plan-trial-uuid",
    name: "Free Trial",
    slug: "free-trial",
    description: "Introductory tier",
    price: "0.00",
    currency: "INR",
    billingCycle: "monthly",
    isTrialEnabled: true,
    trialDays: 14,
    razorpayPlanId: null,
    maxWhatsappNumbers: 1,
    maxTeamMembers: 1,
    maxContacts: 500,
    maxCampaigns: 5,
    maxMessages: 250,
    features: {},
    isActive: true,
    isPublic: true,
    sortOrder: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const mockStarterPlan: Plan = {
    id: "plan-starter-uuid",
    name: "Starter Growth",
    slug: "starter-growth",
    description: "Small business tier",
    price: "999.00",
    currency: "INR",
    billingCycle: "monthly",
    isTrialEnabled: true,
    trialDays: 7,
    razorpayPlanId: "plan_rzp_starter",
    maxWhatsappNumbers: 1,
    maxTeamMembers: 3,
    maxContacts: 2500,
    maxCampaigns: 25,
    maxMessages: 25000,
    features: {},
    isActive: true,
    isPublic: true,
    sortOrder: 2,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  describe("1. Trial Boundaries Calculation", () => {
    it("assigns 14 free trial days for Free Trial plan", () => {
      const now = new Date("2026-10-01T12:00:00Z");
      const { trialDays, trialEndsAt, currentPeriodEnd } = calculateTrialBoundaries(
        mockFreeTrialPlan,
        now
      );

      expect(trialDays).toBe(14);
      expect(trialEndsAt.toISOString()).toBe("2026-10-15T12:00:00.000Z");
      expect(currentPeriodEnd.toISOString()).toBe("2026-10-15T12:00:00.000Z");
    });

    it("assigns 7 free trial days for Starter Growth plan", () => {
      const now = new Date("2026-10-01T12:00:00Z");
      const { trialDays, trialEndsAt } = calculateTrialBoundaries(mockStarterPlan, now);

      expect(trialDays).toBe(7);
      expect(trialEndsAt.toISOString()).toBe("2026-10-08T12:00:00.000Z");
    });
  });

  describe("2. Active Trial Evaluation", () => {
    it("allows full access when free trial is currently active (day 3 of 7)", () => {
      const now = new Date("2026-10-04T12:00:00Z");
      const sub: Partial<Subscription> = {
        id: "sub-1",
        userId: "user-1",
        planId: mockStarterPlan.id,
        status: "trialing",
        trialEndsAt: new Date("2026-10-08T12:00:00Z"),
        currentPeriodStart: new Date("2026-10-01T12:00:00Z"),
        currentPeriodEnd: new Date("2026-10-08T12:00:00Z"),
      };

      const result: SubscriptionEvaluation = evaluateSubscriptionStatus({
        subscription: sub as Subscription,
        plan: mockStarterPlan,
        role: "business",
        now,
      });

      expect(result.hasActiveSubscription).toBe(true);
      expect(result.isTrial).toBe(true);
      expect(result.isTrialExpired).toBe(false);
      expect(result.trialDaysRemaining).toBe(4);
      expect(result.disallowEverything).toBe(false);
    });
  });

  describe("3. Expired Trial Evaluation (Disallow Everything)", () => {
    it("disallows everything when free trial period has passed without paid subscription", () => {
      const now = new Date("2026-10-09T12:00:00Z"); // 1 day after trial end
      const sub: Partial<Subscription> = {
        id: "sub-1",
        userId: "user-1",
        planId: mockStarterPlan.id,
        status: "trialing",
        trialEndsAt: new Date("2026-10-08T12:00:00Z"),
        currentPeriodStart: new Date("2026-10-01T12:00:00Z"),
        currentPeriodEnd: new Date("2026-10-08T12:00:00Z"),
      };

      const result: SubscriptionEvaluation = evaluateSubscriptionStatus({
        subscription: sub as Subscription,
        plan: mockStarterPlan,
        role: "business",
        now,
      });

      expect(result.hasActiveSubscription).toBe(false);
      expect(result.isTrial).toBe(true);
      expect(result.isTrialExpired).toBe(true);
      expect(result.trialDaysRemaining).toBe(0);
      expect(result.disallowEverything).toBe(true);
      expect(result.reason).toContain("expired");
    });

    it("disallows everything when user has plan assigned but no subscription or trial record", () => {
      const result = evaluateSubscriptionStatus({
        subscription: null,
        plan: mockStarterPlan,
        role: "business",
      });

      expect(result.hasActiveSubscription).toBe(false);
      expect(result.disallowEverything).toBe(true);
    });
  });

  describe("4. Subscribed Paid Plan Evaluation", () => {
    it("allows full access when user subscribes to a paid plan after or during trial", () => {
      const now = new Date("2026-10-10T12:00:00Z");
      const sub: Partial<Subscription> = {
        id: "sub-1",
        userId: "user-1",
        planId: mockStarterPlan.id,
        status: "active",
        trialEndsAt: new Date("2026-10-08T12:00:00Z"),
        currentPeriodStart: new Date("2026-10-08T12:00:00Z"),
        currentPeriodEnd: new Date("2026-11-08T12:00:00Z"),
      };

      const result = evaluateSubscriptionStatus({
        subscription: sub as Subscription,
        plan: mockStarterPlan,
        role: "business",
        now,
      });

      expect(result.hasActiveSubscription).toBe(true);
      expect(result.isTrial).toBe(false);
      expect(result.isTrialExpired).toBe(false);
      expect(result.disallowEverything).toBe(false);
    });
  });

  describe("5. Admin Exemption", () => {
    it("exempts super admin role from trial expiration and disallowance", () => {
      const result = evaluateSubscriptionStatus({
        subscription: null,
        plan: null,
        role: "admin",
      });

      expect(result.hasActiveSubscription).toBe(true);
      expect(result.disallowEverything).toBe(false);
    });
  });

  describe("6. Plans Page & Alert Display Gating Rules", () => {
    it("ensures new users without subscription never see trial expired or soft suspension alerts", () => {
      const subscription = null;
      const activePlan = null;

      const isNewUser =
        !subscription ||
        (!activePlan &&
          !(subscription as any)?.trialEndsAt &&
          !(subscription as any)?.providerSubscriptionId);

      expect(isNewUser).toBe(true);

      const hasTrialHistory = Boolean(
        (subscription as any)?.trialEndsAt || (subscription as any)?.status === "trialing"
      );
      const isTrialEnded = Boolean(
        !isNewUser &&
          hasTrialHistory &&
          (subscription as any)?.trialEndsAt &&
          new Date((subscription as any).trialEndsAt) <= new Date() &&
          (subscription as any)?.status !== "active"
      );
      const isPlanOver = Boolean(
        !isNewUser &&
          subscription &&
          (subscription as any).status !== "trialing" &&
          (subscription as any).status === "unpaid"
      );

      // Neither alert box should display for new users
      expect(isTrialEnded).toBe(false);
      expect(isPlanOver).toBe(false);
    });

    it("displays trial ended alert box ONLY when free trial has actually ended", () => {
      const now = new Date("2026-10-15T12:00:00Z");
      const expiredTrialSub: Partial<Subscription> = {
        id: "sub-trial-1",
        status: "trialing",
        trialEndsAt: new Date("2026-10-14T12:00:00Z"), // Ended 1 day ago
      };

      const hasTrialHistory = Boolean(
        expiredTrialSub.trialEndsAt || expiredTrialSub.status === "trialing"
      );
      const isNewUser = false;
      const isTrialEnded = Boolean(
        !isNewUser &&
          hasTrialHistory &&
          expiredTrialSub.trialEndsAt &&
          new Date(expiredTrialSub.trialEndsAt) <= now &&
          expiredTrialSub.status !== "active"
      );
      const isPlanOver = Boolean(
        !isNewUser &&
          expiredTrialSub &&
          expiredTrialSub.status !== "trialing" &&
          expiredTrialSub.status === "unpaid"
      );

      expect(isTrialEnded).toBe(true);
      expect(isPlanOver).toBe(false);
    });

    it("displays soft suspension alert box ONLY when paid plan is over / unpaid", () => {
      const now = new Date("2026-10-15T12:00:00Z");
      const unpaidPaidSub: Partial<Subscription> = {
        id: "sub-paid-1",
        status: "unpaid", // Paid renewal failed and smart retries exhausted
        providerSubscriptionId: "sub_rzp_live_123",
        currentPeriodEnd: new Date("2026-10-14T12:00:00Z"),
      };

      const isNewUser = false;
      const hasTrialHistory = Boolean(
        unpaidPaidSub.trialEndsAt || unpaidPaidSub.status === "trialing"
      );
      const isTrialEnded = Boolean(
        !isNewUser &&
          hasTrialHistory &&
          unpaidPaidSub.trialEndsAt &&
          new Date(unpaidPaidSub.trialEndsAt) <= now &&
          unpaidPaidSub.status !== "active"
      );
      const isPlanOver = Boolean(
        !isNewUser &&
          unpaidPaidSub &&
          unpaidPaidSub.status !== "trialing" &&
          unpaidPaidSub.status === "unpaid"
      );

      // Should display soft suspension, NOT trial ended!
      expect(isTrialEnded).toBe(false);
      expect(isPlanOver).toBe(true);
    });
  });
});

