import { describe, test, expect } from "bun:test";
import {
  type MandatePaymentDetail,
  type FullPaymentDetail,
  type AdminSubscriptionDetail,
  resolveSubscriptionPaymentBreakdown,
} from "@/lib/db/queries/subscriptions";
import { type Subscription, type Invoice } from "@/lib/db/schema/subscriptions";
import { type Plan } from "@/lib/db/schema/plans";

describe("Admin User Plan & Subscription Details (Whole Payment & Mandate)", () => {
  describe("₹2.00 Mandate Authorization & Payment Calculations", () => {
    test("should validate MandatePaymentDetail structure and properties", () => {
      const mockMandate: MandatePaymentDetail = {
        paymentId: "pay_TqSBAL3L5vQU62",
        amount: 2.0,
        currency: "INR",
        authorizedAt: "2026-10-21T06:07:47.258Z",
        status: "paid",
        description: "₹2.00 Refundable Mandate Authorization Fee (UPI / Card Tokenization)",
        isVerificationCharge: true,
      };

      expect(mockMandate.amount).toBe(2.0);
      expect(mockMandate.currency).toBe("INR");
      expect(mockMandate.status).toBe("paid");
      expect(mockMandate.isVerificationCharge).toBe(true);
      expect(mockMandate.paymentId).toBe("pay_TqSBAL3L5vQU62");
      expect(mockMandate.authorizedAt).toBeDefined();
    });

    test("should validate FullPaymentDetail structure for whole plan payment", () => {
      const mockFull: FullPaymentDetail = {
        paymentId: "pay_TqUBmwnJZ0js1m",
        amount: 999.0,
        currency: "INR",
        paidAt: "2026-10-21T08:05:31.300Z",
        status: "paid",
        description: "Full Subscription Payment (Starter Growth)",
        invoiceId: "inv_TqUBar0lroGQgf",
        receiptUrl: "https://rzp.io/rzp/l2vFKCzA",
        isFullPayment: true,
      };

      expect(mockFull.amount).toBe(999.0);
      expect(mockFull.isFullPayment).toBe(true);
      expect(mockFull.paymentId).toBe("pay_TqUBmwnJZ0js1m");
      expect(mockFull.receiptUrl).toBe("https://rzp.io/rzp/l2vFKCzA");
    });

    test("should compute totalPaid including ₹2 mandate charge and recurring invoices", () => {
      const invoices = [
        {
          id: "mandate-inv-1",
          userId: "user-1",
          subscriptionId: "sub-1",
          providerInvoiceId: "pay_TqSBAL3L5vQU62",
          amountDue: "2.00",
          amountPaid: "2.00",
          currency: "INR",
          status: "paid" as const,
          hostedInvoiceUrl: null,
          invoicePdfUrl: null,
          paidAt: new Date("2026-10-21T06:07:47Z"),
          createdAt: new Date("2026-10-21T06:07:47Z"),
        },
        {
          id: "inv-cycle-1",
          userId: "user-1",
          subscriptionId: "sub-1",
          providerInvoiceId: "inv_TqZ123456",
          amountDue: "1499.00",
          amountPaid: "1499.00",
          currency: "INR",
          status: "paid" as const,
          hostedInvoiceUrl: "https://razorpay.com/invoices/inv_TqZ123456",
          invoicePdfUrl: "https://razorpay.com/invoices/inv_TqZ123456/pdf",
          paidAt: new Date("2026-10-28T06:07:47Z"),
          createdAt: new Date("2026-10-28T06:07:47Z"),
        },
      ];

      let totalPaid = 0;
      for (const inv of invoices) {
        if (inv.status === "paid") {
          totalPaid += parseFloat(inv.amountPaid || "0");
        }
      }

      expect(totalPaid).toBe(1501.0);
    });

    test("should correctly display ₹2.00 as total paid during active free trial", () => {
      const trialInvoices = [
        {
          id: "mandate-inv-trial",
          userId: "user-trial",
          subscriptionId: "sub-trial",
          providerInvoiceId: "pay_TqnuoAeGVXYHJF",
          amountDue: "2.00",
          amountPaid: "2.00",
          currency: "INR",
          status: "paid" as const,
          hostedInvoiceUrl: null,
          invoicePdfUrl: null,
          paidAt: new Date("2026-10-22T03:23:19Z"),
          createdAt: new Date("2026-10-22T03:23:19Z"),
        },
      ];

      const totalPaid = trialInvoices
        .filter((inv) => inv.status === "paid")
        .reduce((sum, inv) => sum + parseFloat(inv.amountPaid), 0);

      expect(totalPaid).toBe(2.0);
      expect(trialInvoices[0].providerInvoiceId).toBe("pay_TqnuoAeGVXYHJF");
    });
  });

  describe("resolveSubscriptionPaymentBreakdown()", () => {
    const mockPlan: Plan = {
      id: "plan-starter",
      name: "Starter Growth",
      slug: "starter-growth",
      description: "Small business plan",
      price: "999.00",
      currency: "INR",
      billingCycle: "monthly",
      isTrialEnabled: true,
      trialDays: 7,
      maxTeamMembers: 3,
      maxWhatsappNumbers: 1,
      maxMonthlyMessages: 10000,
      features: [],
      isActive: true,
      displayOrder: 1,
      razorpayPlanId: "plan_rzp_starter",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    test("should accurately resolve full plan payment (₹999) when user paid whole payment without trial", async () => {
      const mockSub: Subscription = {
        id: "sub-direct-full",
        userId: "user-direct-full",
        customerId: "cust-1",
        planId: mockPlan.id,
        provider: "razorpay",
        providerSubscriptionId: "sub_TqUBaH0f2Wu1p5",
        status: "active",
        billingCycle: "monthly",
        currentPeriodStart: new Date("2026-10-21T08:05:31Z"),
        currentPeriodEnd: new Date("2026-11-21T08:05:31Z"),
        cancelAtPeriodEnd: false,
        canceledAt: null,
        trialEndsAt: null, // No trial => direct full payment
        scheduledPlanId: null,
        dunningGracePeriodEndsAt: null,
        dunningAttemptCount: 0,
        metadata: {
          lastPaymentId: "pay_TqUBmwnJZ0js1m",
          authorizedAt: "2026-10-21T08:05:31.300Z",
          isFullPayment: true,
          trialDays: 0,
        },
        createdAt: new Date("2026-10-21T08:05:31Z"),
        updatedAt: new Date("2026-10-21T08:05:31Z"),
      };

      const userInvoices: Invoice[] = [
        {
          id: "inv-full-1",
          userId: mockSub.userId,
          subscriptionId: mockSub.id,
          providerInvoiceId: "pay_TqUBmwnJZ0js1m",
          amountDue: "999.00",
          amountPaid: "999.00",
          currency: "INR",
          status: "paid",
          hostedInvoiceUrl: "https://rzp.io/rzp/l2vFKCzA",
          invoicePdfUrl: null,
          paidAt: new Date("2026-10-21T08:05:31Z"),
          createdAt: new Date("2026-10-21T08:05:31Z"),
        },
      ];

      const breakdown = await resolveSubscriptionPaymentBreakdown({
        sub: mockSub,
        plan: mockPlan,
        userInvoices,
      });

      expect(breakdown.totalPaid).toBe(999.0);
      expect(breakdown.fullPayment).not.toBeNull();
      expect(breakdown.fullPayment?.amount).toBe(999.0);
      expect(breakdown.fullPayment?.paymentId).toBe("pay_TqUBmwnJZ0js1m");
      expect(breakdown.fullPayment?.isFullPayment).toBe(true);
      expect(breakdown.fullPayment?.receiptUrl).toBe("https://rzp.io/rzp/l2vFKCzA");
      expect(breakdown.invoices.length).toBe(1);
      expect(parseFloat(breakdown.invoices[0].amountPaid)).toBe(999.0);
    });

    test("should self-heal mislabelled 2.00 invoice for active whole payment subscription to 999.00", async () => {
      const mockSub: Subscription = {
        id: "sub-heal-test",
        userId: "user-heal-test",
        customerId: "cust-2",
        planId: mockPlan.id,
        provider: "razorpay",
        providerSubscriptionId: "sub_TqUBaH0f2Wu1p5",
        status: "active",
        billingCycle: "monthly",
        currentPeriodStart: new Date("2026-10-21T08:05:31Z"),
        currentPeriodEnd: new Date("2026-11-21T08:05:31Z"),
        cancelAtPeriodEnd: false,
        canceledAt: null,
        trialEndsAt: null,
        scheduledPlanId: null,
        dunningGracePeriodEndsAt: null,
        dunningAttemptCount: 0,
        metadata: {
          lastPaymentId: "pay_TqUBmwnJZ0js1m",
          authorizedAt: "2026-10-21T08:05:31.300Z",
          trialDays: 0,
        },
        createdAt: new Date("2026-10-21T08:05:31Z"),
        updatedAt: new Date("2026-10-21T08:05:31Z"),
      };

      // Mislabeled invoice in database from old bug
      const userInvoices: Invoice[] = [
        {
          id: "inv-mislabeled-1",
          userId: mockSub.userId,
          subscriptionId: mockSub.id,
          providerInvoiceId: "pay_TqUBmwnJZ0js1m",
          amountDue: "2.00",
          amountPaid: "2.00",
          currency: "INR",
          status: "paid",
          hostedInvoiceUrl: null,
          invoicePdfUrl: null,
          paidAt: new Date("2026-10-21T08:05:31Z"),
          createdAt: new Date("2026-10-21T08:05:31Z"),
        },
      ];

      const breakdown = await resolveSubscriptionPaymentBreakdown({
        sub: mockSub,
        plan: mockPlan,
        userInvoices,
      });

      expect(breakdown.totalPaid).toBe(999.0);
      expect(breakdown.fullPayment).not.toBeNull();
      expect(breakdown.fullPayment?.amount).toBe(999.0);
      expect(parseFloat(breakdown.invoices[0].amountPaid)).toBe(999.0);
    });

    test("should handle active trial with ₹2.00 mandate verification", async () => {
      const mockSub: Subscription = {
        id: "sub-trialing-test",
        userId: "user-trialing-test",
        customerId: "cust-3",
        planId: mockPlan.id,
        provider: "razorpay",
        providerSubscriptionId: "sub_TqSB05d5qOwuiB",
        status: "trialing",
        billingCycle: "monthly",
        currentPeriodStart: new Date("2026-10-21T06:07:47Z"),
        currentPeriodEnd: new Date("2026-10-28T06:07:47Z"),
        cancelAtPeriodEnd: false,
        canceledAt: null,
        trialEndsAt: new Date("2026-10-28T06:07:47Z"),
        scheduledPlanId: null,
        dunningGracePeriodEndsAt: null,
        dunningAttemptCount: 0,
        metadata: {
          lastPaymentId: "pay_TqSBAL3L5vQU62",
          authorizedAt: "2026-10-21T06:07:47.258Z",
        },
        createdAt: new Date("2026-10-21T06:07:47Z"),
        updatedAt: new Date("2026-10-21T06:07:47Z"),
      };

      const userInvoices: Invoice[] = [
        {
          id: "inv-mandate-1",
          userId: mockSub.userId,
          subscriptionId: mockSub.id,
          providerInvoiceId: "pay_TqSBAL3L5vQU62",
          amountDue: "2.00",
          amountPaid: "2.00",
          currency: "INR",
          status: "paid",
          hostedInvoiceUrl: null,
          invoicePdfUrl: null,
          paidAt: new Date("2026-10-21T06:07:47Z"),
          createdAt: new Date("2026-10-21T06:07:47Z"),
        },
      ];

      const breakdown = await resolveSubscriptionPaymentBreakdown({
        sub: mockSub,
        plan: mockPlan,
        userInvoices,
      });

      expect(breakdown.totalPaid).toBe(2.0);
      expect(breakdown.mandatePayment).not.toBeNull();
      expect(breakdown.mandatePayment?.amount).toBe(2.0);
      expect(breakdown.mandatePayment?.isVerificationCharge).toBe(true);
      expect(breakdown.fullPayment).toBeNull();
    });

    test("should handle subscription with BOTH ₹2 mandate auth and ₹999 cycle renewal", async () => {
      const mockSub: Subscription = {
        id: "sub-both-test",
        userId: "user-both-test",
        customerId: "cust-4",
        planId: mockPlan.id,
        provider: "razorpay",
        providerSubscriptionId: "sub_both_123",
        status: "active",
        billingCycle: "monthly",
        currentPeriodStart: new Date("2026-10-28T06:07:47Z"),
        currentPeriodEnd: new Date("2026-11-28T06:07:47Z"),
        cancelAtPeriodEnd: false,
        canceledAt: null,
        trialEndsAt: new Date("2026-10-28T06:07:47Z"),
        scheduledPlanId: null,
        dunningGracePeriodEndsAt: null,
        dunningAttemptCount: 0,
        metadata: {
          lastPaymentId: "pay_cycle_1_full",
          authorizedAt: "2026-10-21T06:07:47.258Z",
        },
        createdAt: new Date("2026-10-21T06:07:47Z"),
        updatedAt: new Date("2026-10-28T06:07:47Z"),
      };

      const userInvoices: Invoice[] = [
        {
          id: "inv-mandate-part",
          userId: mockSub.userId,
          subscriptionId: mockSub.id,
          providerInvoiceId: "pay_initial_mandate",
          amountDue: "2.00",
          amountPaid: "2.00",
          currency: "INR",
          status: "paid",
          hostedInvoiceUrl: null,
          invoicePdfUrl: null,
          paidAt: new Date("2026-10-21T06:07:47Z"),
          createdAt: new Date("2026-10-21T06:07:47Z"),
        },
        {
          id: "inv-cycle-part",
          userId: mockSub.userId,
          subscriptionId: mockSub.id,
          providerInvoiceId: "pay_cycle_1_full",
          amountDue: "999.00",
          amountPaid: "999.00",
          currency: "INR",
          status: "paid",
          hostedInvoiceUrl: "https://rzp.io/rzp/receipt999",
          invoicePdfUrl: null,
          paidAt: new Date("2026-10-28T06:07:47Z"),
          createdAt: new Date("2026-10-28T06:07:47Z"),
        },
      ];

      const breakdown = await resolveSubscriptionPaymentBreakdown({
        sub: mockSub,
        plan: mockPlan,
        userInvoices,
      });

      expect(breakdown.totalPaid).toBe(1001.0);
      expect(breakdown.mandatePayment?.amount).toBe(2.0);
      expect(breakdown.fullPayment?.amount).toBe(999.0);
      expect(breakdown.invoices.length).toBe(2);
    });
  });

  describe("Subscribed Date & Billing Timeline Formatting", () => {
    test("should format subscribedAt date cleanly in Indian English locale", () => {
      const subscribedAt = new Date("2026-10-21T06:07:47.258Z");
      const formattedDate = subscribedAt.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });

      expect(formattedDate).toContain("21");
      expect(formattedDate).toContain("Oct");
      expect(formattedDate).toContain("2026");
    });

    test("should accurately calculate next scheduled debit and remaining trial days", () => {
      const now = new Date("2026-10-22T10:00:00Z");
      const trialEndsAt = new Date("2026-10-28T06:07:47Z");

      const daysRemaining = Math.max(
        0,
        Math.ceil((trialEndsAt.getTime() - now.getTime()) / (86400 * 1000))
      );

      expect(daysRemaining).toBe(6);
    });
  });

  describe("Admin Custom Day Free Trial Extension Calculations", () => {
    test("should accurately calculate projected new trial expiry for custom days (e.g. 3, 5, 15, 45 days)", () => {
      const baseTrialEnd = new Date("2026-10-28T06:07:47.000Z");

      const testCustomDays = [3, 5, 10, 15, 21, 45, 60, 90];

      for (const customDays of testCustomDays) {
        const projected = new Date(baseTrialEnd.getTime() + customDays * 86400 * 1000);
        const diffMs = projected.getTime() - baseTrialEnd.getTime();
        const diffDays = Math.round(diffMs / (86400 * 1000));

        expect(diffDays).toBe(customDays);
        expect(projected.getTime()).toBeGreaterThan(baseTrialEnd.getTime());
      }
    });

    test("should extend from current time if existing trial is already expired", () => {
      const pastTrialEnd = new Date("2026-10-15T00:00:00.000Z");
      const now = new Date("2026-10-22T11:00:00.000Z");
      const customDays = 12;

      const isExpired = pastTrialEnd.getTime() < now.getTime();
      expect(isExpired).toBe(true);

      const baseDate = isExpired ? now : pastTrialEnd;
      const projected = new Date(baseDate.getTime() + customDays * 86400 * 1000);

      expect(projected.getTime()).toBe(now.getTime() + 12 * 86400 * 1000);
    });

    test("should validate custom day input and reject invalid, non-positive, or non-numeric values", () => {
      const validateDays = (input: string) => {
        const parsed = parseInt(input, 10);
        return !isNaN(parsed) && parsed > 0 && parsed <= 365 ? parsed : null;
      };

      expect(validateDays("5")).toBe(5);
      expect(validateDays("15")).toBe(15);
      expect(validateDays("45")).toBe(45);
      expect(validateDays("0")).toBeNull();
      expect(validateDays("-7")).toBeNull();
      expect(validateDays("abc")).toBeNull();
      expect(validateDays("")).toBeNull();
      expect(validateDays("500")).toBeNull();
    });

    test("should synchronize currentPeriodEnd if trial extension exceeds currentPeriodEnd", () => {
      const currentPeriodEnd = new Date("2026-10-28T00:00:00.000Z");
      const currentTrialEnd = new Date("2026-10-28T00:00:00.000Z");
      const additionalDays = 14;

      const newTrialEnd = new Date(currentTrialEnd.getTime() + additionalDays * 86400 * 1000);
      let updatedPeriodEnd = currentPeriodEnd;

      if (currentPeriodEnd < newTrialEnd) {
        updatedPeriodEnd = newTrialEnd;
      }

      expect(updatedPeriodEnd.getTime()).toBe(newTrialEnd.getTime());
      expect(newTrialEnd.toISOString()).toContain("2026-11-11");
    });
  });
});

