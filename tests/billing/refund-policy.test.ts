import { describe, expect, it } from "bun:test";
import {
  REFUND_POLICY_CONFIG,
  isEligibleForInitialRefund,
  getRefundExemptionReason,
  formatRefundAmountPaise,
} from "@/lib/billing/refund-policy";

describe("Platform Refund & Cancellation Policy Specifications", () => {
  it("should have correct platform policy constants matching architecture", () => {
    expect(REFUND_POLICY_CONFIG.satisfactionGuaranteeDays).toBe(7);
    expect(REFUND_POLICY_CONFIG.mandateVerificationFeePaise).toBe(200);
    expect(REFUND_POLICY_CONFIG.processingTimeframeDays).toBe("5 to 7 business days");
    expect(REFUND_POLICY_CONFIG.supportEmail).toBe("info@digitaldose.in");
    expect(REFUND_POLICY_CONFIG.gateway).toBe("Razorpay");
  });

  it("should verify 7-day initial refund eligibility accurately", () => {
    const now = new Date("2026-10-21T12:00:00Z");

    // 2 days ago -> eligible
    const twoDaysAgo = new Date("2026-10-19T12:00:00Z");
    expect(isEligibleForInitialRefund(twoDaysAgo, now)).toBe(true);

    // exactly 7 days ago -> eligible
    const sevenDaysAgo = new Date("2026-10-14T12:00:00Z");
    expect(isEligibleForInitialRefund(sevenDaysAgo, now)).toBe(true);

    // 8 days ago -> not eligible
    const eightDaysAgo = new Date("2026-10-13T12:00:00Z");
    expect(isEligibleForInitialRefund(eightDaysAgo, now)).toBe(false);
  });

  it("should return appropriate exemption notices for non-refundable items", () => {
    expect(getRefundExemptionReason("meta_usage_charges")).toContain("Meta Platforms, Inc.");
    expect(getRefundExemptionReason("tos_violation")).toContain("WhatsApp Business Messaging Policy");
    expect(getRefundExemptionReason("outside_window")).toContain("7-day window");
  });

  it("should format refund amount in paise to Indian Rupee (INR) format", () => {
    expect(formatRefundAmountPaise(200)).toBe("₹2.00");
    expect(formatRefundAmountPaise(99900)).toBe("₹999.00");
    expect(formatRefundAmountPaise(299900)).toBe("₹2,999.00");
  });
});
