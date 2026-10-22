import { describe, it, expect, mock, beforeEach } from "bun:test";
import { createRazorpayPlan } from "@/lib/billing/razorpay";

describe("Admin Plan Management & Razorpay Plan Sync (Ticket 02)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    process.env.RAZORPAY_KEY_ID = "rzp_test_mock_key_123";
    process.env.RAZORPAY_KEY_SECRET = "rzp_test_mock_secret_456";
  });

  it("should create a Razorpay plan entity with amount in paise", async () => {
    globalThis.fetch = mock(async (url: any, opts: any) => {
      const urlStr = String(url);
      if (urlStr.includes("/v1/plans")) {
        const body = JSON.parse(opts.body);
        expect(body.period).toBe("monthly");
        expect(body.interval).toBe(1);
        expect(body.item.amount).toBe(99900); // 999 INR in paise
        expect(body.item.currency).toBe("INR");
        expect(body.item.name).toBe("Starter Growth");

        return new Response(
          JSON.stringify({
            id: "plan_mock_starter_123",
            entity: "plan",
            interval: 1,
            period: "monthly",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const result = await createRazorpayPlan({
      name: "Starter Growth",
      description: "Starter Growth Plan for testing",
      price: 999,
      currency: "INR",
      billingCycle: "monthly",
    });

    expect(result).toBeDefined();
    expect(result?.id).toBe("plan_mock_starter_123");
    globalThis.fetch = originalFetch;
  });

  it("should handle Razorpay API errors gracefully", async () => {
    globalThis.fetch = mock(async () => {
      return new Response(
        JSON.stringify({
          error: {
            code: "BAD_REQUEST_ERROR",
            description: "Invalid currency",
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    });

    const result = await createRazorpayPlan({
      name: "Invalid Plan",
      price: 100,
      currency: "XYZ",
      billingCycle: "monthly",
    });

    expect(result).toBeNull();
    globalThis.fetch = originalFetch;
  });

  it("should not create a Razorpay plan for free plans (price 0)", async () => {
    let fetchCalled = false;
    globalThis.fetch = mock(async () => {
      fetchCalled = true;
      return new Response("{}", { status: 200 });
    });

    const result = await createRazorpayPlan({
      name: "Free Starter",
      price: 0,
      currency: "INR",
      billingCycle: "monthly",
    });

    expect(result).toBeNull();
    expect(fetchCalled).toBe(false);
    globalThis.fetch = originalFetch;
  });
});
