import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import {
  redactUrl,
  redactHeaders,
  redactPayload,
  logMetaAdsRequest,
  logMetaAdsResponse,
  logMetaAdsError,
  metaAdsFetch,
} from "@/lib/meta/ads-logger";

describe("Meta Ads Logger & Request Instrumentation (Unit Tests)", () => {
  let logSpy: any;
  let errorSpy: any;

  beforeEach(() => {
    logSpy = spyOn(console, "log").mockImplementation(() => {});
    errorSpy = spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy?.mockRestore();
    errorSpy?.mockRestore();
  });

  describe("redactUrl", () => {
    it("redacts access_token from query parameters while preserving other params", () => {
      const url = "https://graph.facebook.com/v26.0/me/adaccounts?fields=id,name&limit=100&access_token=EAAB12345XYZ";
      const sanitized = redactUrl(url);

      expect(sanitized).not.toContain("EAAB12345XYZ");
      expect(sanitized).toContain("access_token=%3CREDACTED%3E");
      expect(sanitized).toContain("fields=id%2Cname");
      expect(sanitized).toContain("limit=100");
    });

    it("redacts token query parameter in relative or malformed URLs", () => {
      const url = "/act_12345/adimages?token=secret_abc123&format=json";
      const sanitized = redactUrl(url);

      expect(sanitized).not.toContain("secret_abc123");
      expect(sanitized).toContain("token=<REDACTED>");
      expect(sanitized).toContain("format=json");
    });

    it("returns clean URL untouched if no sensitive parameters exist", () => {
      const url = "https://graph.facebook.com/v26.0/act_12345/campaigns?limit=50";
      expect(redactUrl(url)).toBe(url);
    });
  });

  describe("redactHeaders", () => {
    it("redacts Bearer token from Authorization header", () => {
      const headers = {
        Authorization: "Bearer EAAB9988776655",
        "Content-Type": "application/json",
      };
      const sanitized = redactHeaders(headers);

      expect(sanitized["Authorization"]).toBe("Bearer <REDACTED>");
      expect(sanitized["Content-Type"]).toBe("application/json");
    });

    it("redacts custom token and secret header keys", () => {
      const headers = {
        "x-app-secret": "my-secret-123",
        "x-access-token": "token-xyz",
        Accept: "application/json",
      };
      const sanitized = redactHeaders(headers);

      expect(sanitized["x-app-secret"]).toBe("<REDACTED>");
      expect(sanitized["x-access-token"]).toBe("<REDACTED>");
      expect(sanitized["Accept"]).toBe("application/json");
    });

    it("handles Headers instance correctly", () => {
      const headers = new Headers();
      headers.set("Authorization", "Bearer EAAB123");
      headers.set("Accept", "application/json");

      const sanitized = redactHeaders(headers);
      expect(sanitized["authorization"]).toBe("Bearer <REDACTED>");
      expect(sanitized["accept"]).toBe("application/json");
    });
  });

  describe("redactPayload", () => {
    it("recursively redacts sensitive token properties in nested objects", () => {
      const payload = {
        campaignName: "Test Campaign",
        accessToken: "EAAB_SECRET_TOKEN",
        config: {
          token: "DEEP_SECRET",
          welcomeMessage: "Hello!",
        },
      };

      const sanitized = redactPayload(payload);
      expect(sanitized.accessToken).toBe("<REDACTED>");
      expect(sanitized.config.token).toBe("<REDACTED>");
      expect(sanitized.campaignName).toBe("Test Campaign");
      expect(sanitized.config.welcomeMessage).toBe("Hello!");
    });

    it("replaces EAAB token strings inside string values", () => {
      const text = "Error validating access token: EAABtest12345token was revoked";
      const sanitized = redactPayload(text);
      expect(sanitized).not.toContain("EAABtest12345token");
      expect(sanitized).toContain("<REDACTED_META_TOKEN>");
    });

    it("safely summarizes FormData contents without leaking files or secrets", () => {
      const formData = new FormData();
      formData.append("campaign_id", "12345");
      formData.append("access_token", "super_secret");

      const sanitized = redactPayload(formData) as Record<string, string>;
      expect(sanitized["campaign_id"]).toBe("12345");
      expect(sanitized["access_token"]).toBe("<REDACTED>");
    });
  });

  describe("Logging Helpers", () => {
    it("logMetaAdsRequest prints structured method, sanitized URL, and payload", () => {
      logMetaAdsRequest({
        method: "POST",
        url: "https://graph.facebook.com/v26.0/act_123/campaigns?access_token=EAAB123",
        headers: { Authorization: "Bearer EAAB123" },
        payload: { name: "Holiday Sale", accessToken: "EAAB123" },
        description: "Create Campaign",
      });

      expect(logSpy).toHaveBeenCalled();
      const calls = logSpy.mock.calls.map((c: any[]) => c.join(" "));
      const combined = calls.join("\n");

      expect(combined).toContain("[Meta Ads API:Request] POST");
      expect(combined).toContain("act_123/campaigns");
      expect(combined).not.toContain("EAAB123");
      expect(combined).toContain("<REDACTED>");
      expect(combined).toContain("Holiday Sale");
    });

    it("logMetaAdsResponse prints status code, latency, and sanitized payload", () => {
      logMetaAdsResponse({
        method: "POST",
        url: "https://graph.facebook.com/v26.0/act_123/campaigns",
        status: 200,
        statusText: "OK",
        durationMs: 145,
        payload: { id: "camp_998877" },
        description: "Create Campaign",
      });

      expect(logSpy).toHaveBeenCalled();
      const calls = logSpy.mock.calls.map((c: any[]) => c.join(" "));
      const combined = calls.join("\n");

      expect(combined).toContain("[Meta Ads API:Response]");
      expect(combined).toContain("Status: 200 OK, 145ms");
      expect(combined).toContain("camp_998877");
    });

    it("logMetaAdsError prints error status and details", () => {
      logMetaAdsError({
        method: "POST",
        url: "https://graph.facebook.com/v26.0/act_123/adsets",
        status: 400,
        statusText: "Bad Request",
        durationMs: 210,
        error: {
          message: "Invalid parameter",
          code: 100,
          error_subcode: 1487246,
        },
        description: "Create Ad Set",
      });

      expect(errorSpy).toHaveBeenCalled();
      const calls = errorSpy.mock.calls.map((c: any[]) => c.join(" "));
      const combined = calls.join("\n");

      expect(combined).toContain("[Meta Ads API:Error]");
      expect(combined).toContain("Status: 400 Bad Request, 210ms");
      expect(combined).toContain("1487246");
    });
  });

  describe("metaAdsFetch", () => {
    let originalFetch: typeof globalThis.fetch;

    beforeEach(() => {
      originalFetch = globalThis.fetch;
    });

    afterEach(() => {
      globalThis.fetch = originalFetch;
    });

    it("executes fetch, measures round-trip time, and logs success", async () => {
      globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        return new Response(JSON.stringify({ id: "ad_12345" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      };

      const result = await metaAdsFetch<{ id: string }>({
        url: "https://graph.facebook.com/v26.0/act_123/ads",
        method: "POST",
        accessToken: "EAAB_TEST_TOKEN",
        body: { name: "Test Ad" },
        description: "Create Ad Test",
      });

      expect(result.ok).toBe(true);
      expect(result.status).toBe(200);
      expect(result.data.id).toBe("ad_12345");
      expect(result.durationMs).toBeGreaterThanOrEqual(0);
      expect(logSpy).toHaveBeenCalled();
    });

    it("handles error response from Meta API and logs error details", async () => {
      globalThis.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        return new Response(
          JSON.stringify({
            error: {
              message: "Invalid parameter: daily_budget",
              type: "OAuthException",
              code: 100,
              error_subcode: 1885272,
              fbtrace_id: "Fbx987654",
            },
          }),
          {
            status: 400,
            headers: { "Content-Type": "application/json" },
          }
        );
      };

      const result = await metaAdsFetch<{ id?: string; error?: any }>({
        url: "https://graph.facebook.com/v26.0/act_123/adsets",
        method: "POST",
        accessToken: "EAAB_TEST_TOKEN",
        body: { daily_budget: 10 },
        description: "Create Ad Set Low Budget",
      });

      expect(result.ok).toBe(false);
      expect(result.status).toBe(400);
      expect(result.error).toBeDefined();
      expect(errorSpy).toHaveBeenCalled();
    });
  });
});
