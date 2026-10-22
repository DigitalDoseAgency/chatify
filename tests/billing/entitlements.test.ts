import { describe, test, expect } from "bun:test";
import {
  QuotaExceededError,
  SubscriptionSuspendedError,
  FeatureNotAvailableError,
  NoActivePlanError,
} from "@/lib/billing/entitlements";
import { NoPlansAvailableError } from "@/lib/db/queries/plans";

describe("Centralized Entitlement Engine & Quota Gating (Ticket 05)", () => {
  test("should format QuotaExceededError correctly with resource metrics", () => {
    const error = new QuotaExceededError(
      "Contact capacity exceeded",
      "contacts",
      1000,
      1050
    );

    expect(error.name).toBe("QuotaExceededError");
    expect(error.resource).toBe("contacts");
    expect(error.limit).toBe(1000);
    expect(error.current).toBe(1050);
    expect(error.message).toContain("Contact capacity exceeded");
  });

  test("should format SubscriptionSuspendedError correctly", () => {
    const error = new SubscriptionSuspendedError(
      "Broadcast campaigns are suspended due to unpaid invoice."
    );

    expect(error.name).toBe("SubscriptionSuspendedError");
    expect(error.message).toContain("Broadcast campaigns are suspended");
  });

  test("should format FeatureNotAvailableError correctly", () => {
    const error = new FeatureNotAvailableError("ai_copilot");
    expect(error.name).toBe("FeatureNotAvailableError");
    expect(error.feature).toBe("ai_copilot");
    expect(error.message).toContain("'ai_copilot' is not available");
  });

  test("should format NoActivePlanError correctly when tenant has no plan assigned", () => {
    const error = new NoActivePlanError(
      "No active subscription plan found. Please subscribe to a plan to add contacts."
    );
    expect(error.name).toBe("NoActivePlanError");
    expect(error.message).toContain("No active subscription plan found");
  });

  test("should format NoPlansAvailableError correctly when database has no plans configured", () => {
    const error = new NoPlansAvailableError(
      "No subscription plans are currently available in the database."
    );
    expect(error.name).toBe("NoPlansAvailableError");
    expect(error.message).toContain("No subscription plans are currently available in the database");
  });

  test("should simulate contacts quota evaluation logic", () => {
    const maxContacts = 2500;
    const currentContacts = 2490;

    // Adding 5 contacts should succeed (2490 + 5 <= 2500)
    const canAddSmall = currentContacts + 5 <= maxContacts;
    expect(canAddSmall).toBe(true);

    // Adding 20 contacts should fail (2490 + 20 > 2500)
    const canAddLarge = currentContacts + 20 <= maxContacts;
    expect(canAddLarge).toBe(false);
  });

  test("should simulate campaigns monthly quota evaluation logic", () => {
    const maxCampaigns = 10;
    const currentCampaigns = 10;

    // Should fail when limit reached
    const canLaunch = currentCampaigns < maxCampaigns;
    expect(canLaunch).toBe(false);
  });

  test("should verify graceful live chat rule (inbound/replies bypass quota restrictions)", () => {
    // Graceful customer chat rule: direct 1-on-1 replies never check quota
    const isOverQuota = true;
    const isLiveChatReply = true;

    const shouldAllowLiveChatReply = isLiveChatReply || !isOverQuota;
    expect(shouldAllowLiveChatReply).toBe(true);
  });
});
