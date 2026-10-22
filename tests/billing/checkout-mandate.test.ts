import { describe, it, expect, mock, beforeEach } from "bun:test";
import { verifyRazorpayMandateSignature } from "@/lib/billing/razorpay";
import crypto from "crypto";

describe("Subscription Checkout & Mandate Verification (Ticket 03)", () => {
  const mockSecret = "mock_secret_test_xyz_123";

  it("should verify valid mandate checkout signature", () => {
    const paymentId = "pay_test_12345";
    const subscriptionId = "sub_test_67890";
    const payload = `${paymentId}|${subscriptionId}`;
    const validSignature = crypto
      .createHmac("sha256", mockSecret)
      .update(payload)
      .digest("hex");

    const isValid = verifyRazorpayMandateSignature({
      razorpayPaymentId: paymentId,
      razorpaySubscriptionId: subscriptionId,
      razorpaySignature: validSignature,
      keySecret: mockSecret,
    });

    expect(isValid).toBe(true);
  });

  it("should reject invalid mandate checkout signature", () => {
    const isValid = verifyRazorpayMandateSignature({
      razorpayPaymentId: "pay_test_12345",
      razorpaySubscriptionId: "sub_test_67890",
      razorpaySignature: "invalid_tampered_signature_hex",
      keySecret: mockSecret,
    });

    expect(isValid).toBe(false);
  });

  it("should send 200 paise (₹2.00) addon when creating trial mandate subscription", async () => {
    const { createRazorpaySubscription } = await import("@/lib/billing/razorpay");
    let capturedPayload: any = null;
    const originalFetch = globalThis.fetch;

    globalThis.fetch = (async (url: string, init?: RequestInit) => {
      if (typeof url === "string" && url.includes("/v1/subscriptions")) {
        capturedPayload = JSON.parse(init?.body as string);
        return {
          ok: true,
          json: async () => ({ id: "sub_mock_123" }),
        };
      }
      return originalFetch(url, init);
    }) as any;

    try {
      process.env.RAZORPAY_KEY_ID = "rzp_test_testkey";
      process.env.RAZORPAY_KEY_SECRET = "test_secret";

      const res = await createRazorpaySubscription({
        planId: "plan_test_123",
        startAt: 1773461489,
        addons: [
          {
            item: {
              name: "Mandate Registration & Verification",
              amount: 200,
              currency: "INR",
            },
          },
        ],
      });

      expect(res).not.toBeNull();
      expect(res?.id).toBe("sub_mock_123");
      expect(capturedPayload).not.toBeNull();
      expect(capturedPayload.start_at).toBe(1773461489);
      expect(capturedPayload.addons).toHaveLength(1);
      expect(capturedPayload.addons[0].item.amount).toBe(200); // 200 paise = ₹2.00
      expect(capturedPayload.addons[0].item.currency).toBe("INR");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("should generate customized Razorpay checkout options with emerald theme, dismiss guards and curated blocks", async () => {
    const { buildRazorpayCheckoutOptions } = await import("@/lib/billing/razorpay");

    const options = buildRazorpayCheckoutOptions({
      keyId: "rzp_test_12345",
      subscriptionId: "sub_test_99999",
      planName: "Growth Plan",
      trialDays: 7,
      user: {
        name: "Acme Business",
        email: "billing@acme.com",
        phone: "+919876543210",
      },
    });

    expect(options.key).toBe("rzp_test_12345");
    expect(options.subscription_id).toBe("sub_test_99999");
    expect(options.name).toBe("WhatsApp Portal");
    expect(options.description).toContain("7-Day Free Trial");
    expect(options.theme.color).toBe("#008069");
    expect(options.modal.backdropclose).toBe(false);
    expect(options.modal.confirm_close).toBe(true);
    expect(options.config?.display?.blocks?.upi_mandate).toBeDefined();
    expect(options.config?.display?.blocks?.cards_mandate).toBeDefined();
    expect(options.config?.display?.blocks?.netbanking_mandate).toBeDefined();
    expect(options.config?.display?.sequence).toEqual([
      "block.upi_mandate",
      "block.cards_mandate",
      "block.netbanking_mandate",
    ]);
  });

  it("should configure options correctly for immediate billing plans without free trial", async () => {
    const { buildRazorpayCheckoutOptions } = await import("@/lib/billing/razorpay");

    let dismissed = false;
    let handledResponse: any = null;

    const options = buildRazorpayCheckoutOptions({
      keyId: "rzp_test_54321",
      subscriptionId: "sub_test_11111",
      planName: "Enterprise Tier",
      trialDays: 0,
      user: {
        name: "Enterprise Tenant",
        email: "enterprise@domain.com",
        phone: "+918888888888",
      },
      onDismiss: () => {
        dismissed = true;
      },
      handler: (resp) => {
        handledResponse = resp;
      },
    });

    expect(options.description).toBe("Enterprise Tier");
    expect(options.description).not.toContain("Free Trial");
    expect(options.modal.ondismiss).toBeDefined();
    expect(options.handler).toBeDefined();

    options.modal.ondismiss?.();
    expect(dismissed).toBe(true);

    options.handler?.({
      razorpay_payment_id: "pay_test_abc",
      razorpay_subscription_id: "sub_test_11111",
      razorpay_signature: "sig_abc",
    });
    expect(handledResponse?.razorpay_payment_id).toBe("pay_test_abc");
  });
});


