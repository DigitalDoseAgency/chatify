import { describe, it, expect, mock, beforeEach } from "bun:test";
import { fetchRazorpaySubscription } from "@/lib/billing/razorpay";

describe("Admin Subscriptions Operations & Details", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_mock_key_123";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_mock_secret_456";
  });

  it("should fetch live subscription state from Razorpay API", async () => {
    let capturedUrl = "";
    let capturedHeaders: any = null;

    globalThis.fetch = mock(async (url: any, opts: any) => {
      capturedUrl = String(url);
      capturedHeaders = opts?.headers;

      return new Response(
        JSON.stringify({
          id: "sub_mock_live_789",
          entity: "subscription",
          plan_id: "plan_mock_456",
          status: "active",
          current_start: 1773461489,
          current_end: 1776053489,
          charge_at: 1776053489,
          total_count: 120,
          paid_count: 1,
          remaining_count: 119,
          notes: { userId: "user-123" },
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    });

    try {
      const res = await fetchRazorpaySubscription("sub_mock_live_789");

      expect(res).not.toBeNull();
      expect(res?.id).toBe("sub_mock_live_789");
      expect(res?.status).toBe("active");
      expect(capturedUrl).toContain("/v1/subscriptions/sub_mock_live_789");
      expect(capturedHeaders?.Authorization).toBeDefined();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("should return null if Razorpay subscription is not found", async () => {
    globalThis.fetch = mock(async () => {
      return new Response(
        JSON.stringify({
          error: {
            code: "BAD_REQUEST_ERROR",
            description: "The id provided does not exist",
          },
        }),
        { status: 404, headers: { "Content-Type": "application/json" } }
      );
    });

    try {
      const res = await fetchRazorpaySubscription("sub_non_existent");
      expect(res).toBeNull();
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
