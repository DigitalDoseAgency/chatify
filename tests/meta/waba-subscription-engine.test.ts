import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import {
  subscribeWabaToApp,
  getWabaSubscriptions,
  checkWabaSubscriptionStatus,
  triggerWabaSubscriptionInBackground,
} from "@/lib/meta/client";

describe("Automated WABA Subscription Engine (Ticket 03)", () => {
  const originalFetch = globalThis.fetch;
  const mockWabaId = "waba_123456789";
  const mockToken = "EAA_TEST_ACCESS_TOKEN";

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("subscribeWabaToApp", () => {
    it("successfully subscribes WABA to app via POST /{WABA_ID}/subscribed_apps", async () => {
      let requestedUrl = "";
      let requestedMethod = "";
      let authHeader = "";

      globalThis.fetch = (async (url: any, init: any) => {
        requestedUrl = String(url);
        requestedMethod = init?.method;
        authHeader = init?.headers?.Authorization;

        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true }),
        } as Response;
      }) as any;

      const result = await subscribeWabaToApp(mockWabaId, mockToken);
      expect(result.success).toBe(true);
      expect(requestedUrl).toContain(`/${mockWabaId}/subscribed_apps`);
      expect(requestedMethod).toBe("POST");
      expect(authHeader).toBe(`Bearer ${mockToken}`);
    });

    it("handles Meta Graph API error response gracefully without throwing", async () => {
      globalThis.fetch = (async () => {
        return {
          ok: false,
          status: 400,
          json: async () => ({
            error: {
              message: "Invalid OAuth access token - Cannot parse access token",
              code: 190,
            },
          }),
        } as Response;
      }) as any;

      const result = await subscribeWabaToApp(mockWabaId, mockToken);
      expect(result.success).toBe(false);
      expect(result.error).toContain("Invalid OAuth access token");
    });

    it("handles network failure during subscription gracefully", async () => {
      globalThis.fetch = (async () => {
        throw new Error("Connection reset by peer");
      }) as any;

      const result = await subscribeWabaToApp(mockWabaId, mockToken);
      expect(result.success).toBe(false);
      expect(result.error).toContain("Connection reset by peer");
    });
  });

  describe("getWabaSubscriptions & checkWabaSubscriptionStatus", () => {
    it("reports isSubscribed: true when WABA has active app subscription", async () => {
      globalThis.fetch = (async () => {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: [
              {
                whatsapp_business_api_data: {
                  id: "app_12345",
                  name: "Portal App",
                },
              },
            ],
          }),
        } as Response;
      }) as any;

      const status = await checkWabaSubscriptionStatus(mockWabaId, mockToken);
      expect(status.success).toBe(true);
      expect(status.isSubscribed).toBe(true);
      expect(status.subscriptions.length).toBe(1);
    });

    it("reports isSubscribed: false when WABA has empty subscription list", async () => {
      globalThis.fetch = (async () => {
        return {
          ok: true,
          status: 200,
          json: async () => ({
            data: [],
          }),
        } as Response;
      }) as any;

      const status = await checkWabaSubscriptionStatus(mockWabaId, mockToken);
      expect(status.success).toBe(true);
      expect(status.isSubscribed).toBe(false);
      expect(status.subscriptions.length).toBe(0);
    });

    it("reports error status when query fails", async () => {
      globalThis.fetch = (async () => {
        return {
          ok: false,
          status: 403,
          json: async () => ({
            error: {
              message: "Application does not have permission for this WABA",
            },
          }),
        } as Response;
      }) as any;

      const status = await checkWabaSubscriptionStatus(mockWabaId, mockToken);
      expect(status.success).toBe(false);
      expect(status.isSubscribed).toBe(false);
      expect(status.error).toContain("permission");
    });
  });

  describe("triggerWabaSubscriptionInBackground", () => {
    it("invokes subscribeWabaToApp asynchronously without throwing", async () => {
      let called = false;
      globalThis.fetch = (async () => {
        called = true;
        return {
          ok: true,
          status: 200,
          json: async () => ({ success: true }),
        } as Response;
      }) as any;

      triggerWabaSubscriptionInBackground(mockWabaId, mockToken);
      // Allow microtask queue to process import & execution
      await new Promise((resolve) => setTimeout(resolve, 50));
      expect(called).toBe(true);
    });
  });
});
