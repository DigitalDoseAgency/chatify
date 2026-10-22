import { describe, it, expect } from "bun:test";
import { plans } from "@/lib/db/schema/plans";
import {
  billingCustomers,
  subscriptions,
  processedWebhookEvents,
  invoices,
} from "@/lib/db/schema/subscriptions";

describe("Billing Database Schema (Ticket 01)", () => {
  it("should verify extended columns on plans table", () => {
    // Verify razorpayPlanId and isTrialEnabled exist on plans table definition
    expect(plans.razorpayPlanId).toBeDefined();
    expect(plans.isTrialEnabled).toBeDefined();
    expect(plans.trialDays).toBeDefined();
  });

  it("should verify billingCustomers table structure", () => {
    expect(billingCustomers.id).toBeDefined();
    expect(billingCustomers.userId).toBeDefined();
    expect(billingCustomers.provider).toBeDefined();
    expect(billingCustomers.providerCustomerId).toBeDefined();
    expect(billingCustomers.billingEmail).toBeDefined();
    expect(billingCustomers.taxId).toBeDefined();
  });

  it("should verify subscriptions table structure and status enum", () => {
    expect(subscriptions.id).toBeDefined();
    expect(subscriptions.userId).toBeDefined();
    expect(subscriptions.customerId).toBeDefined();
    expect(subscriptions.planId).toBeDefined();
    expect(subscriptions.provider).toBeDefined();
    expect(subscriptions.providerSubscriptionId).toBeDefined();
    expect(subscriptions.status).toBeDefined();
    expect(subscriptions.currentPeriodStart).toBeDefined();
    expect(subscriptions.currentPeriodEnd).toBeDefined();
    expect(subscriptions.cancelAtPeriodEnd).toBeDefined();
    expect(subscriptions.trialEndsAt).toBeDefined();
    expect(subscriptions.scheduledPlanId).toBeDefined();
  });

  it("should verify processedWebhookEvents table structure for idempotency", () => {
    expect(processedWebhookEvents.id).toBeDefined();
    expect(processedWebhookEvents.provider).toBeDefined();
    expect(processedWebhookEvents.eventType).toBeDefined();
    expect(processedWebhookEvents.status).toBeDefined();
    expect(processedWebhookEvents.payload).toBeDefined();
  });

  it("should verify invoices table structure", () => {
    expect(invoices.id).toBeDefined();
    expect(invoices.userId).toBeDefined();
    expect(invoices.subscriptionId).toBeDefined();
    expect(invoices.providerInvoiceId).toBeDefined();
    expect(invoices.amountDue).toBeDefined();
    expect(invoices.amountPaid).toBeDefined();
    expect(invoices.status).toBeDefined();
    expect(invoices.hostedInvoiceUrl).toBeDefined();
  });
  it("should verify subscription query helper exports", async () => {
    const queries = await import("@/lib/db/queries/subscriptions");
    expect(queries.ensureBillingTablesExist).toBeDefined();
    expect(queries.getBillingCustomerByUserId).toBeDefined();
    expect(queries.upsertBillingCustomer).toBeDefined();
    expect(queries.getSubscriptionByUserId).toBeDefined();
    expect(queries.getSubscriptionByExternalId).toBeDefined();
    expect(queries.upsertSubscription).toBeDefined();
    expect(queries.recordWebhookEvent).toBeDefined();
    expect(queries.getUserInvoices).toBeDefined();
    expect(queries.upsertInvoice).toBeDefined();
  });
});
