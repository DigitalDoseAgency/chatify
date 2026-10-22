import { describe, test, expect } from "bun:test";
import crypto from "crypto";
import { verifyRazorpayWebhookSignature } from "@/lib/billing/razorpay";

describe("Webhook Ingestion & Idempotency (Ticket 04)", () => {
  const testSecret = "webhook_secret_test_xyz123";

  test("should verify valid webhook signature with HMAC-SHA256", () => {
    const rawPayload = JSON.stringify({
      entity: "event",
      event: "subscription.charged",
      id: "evt_test_charged_001",
    });

    const signature = crypto
      .createHmac("sha256", testSecret)
      .update(rawPayload)
      .digest("hex");

    const isValid = verifyRazorpayWebhookSignature(rawPayload, signature, testSecret);
    expect(isValid).toBe(true);
  });

  test("should reject tampered or invalid webhook signature", () => {
    const rawPayload = JSON.stringify({
      entity: "event",
      event: "subscription.charged",
    });

    const fakeSignature = "invalid_signature_hex_digest_1234567890abcdef";
    const isValid = verifyRazorpayWebhookSignature(rawPayload, fakeSignature, testSecret);
    expect(isValid).toBe(false);
  });

  test("should reject empty payload or missing signature gracefully", () => {
    expect(verifyRazorpayWebhookSignature("", "sig", testSecret)).toBe(false);
    expect(verifyRazorpayWebhookSignature("{}", "", testSecret)).toBe(false);
    expect(verifyRazorpayWebhookSignature("{}", "sig", "")).toBe(false);
  });
});
