import { describe, it, expect, beforeEach, afterEach, mock } from "bun:test";
import {
  getLongLivedAccessToken,
  ensureLongLivedAccessToken,
} from "@/lib/meta/client";

describe("Meta Long-Lived Access Token - Zero Fallback Enforcement", () => {
  const originalFetch = globalThis.fetch;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env.META_APP_ID = "mock_app_id";
    process.env.META_APP_SECRET = "mock_app_secret";
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env = { ...originalEnv };
  });

  describe("getLongLivedAccessToken", () => {
    it("throws an error when Meta API returns an error response instead of falling back to short-lived token", async () => {
      const shortLivedToken = "EAAG_short_lived_12345";

      globalThis.fetch = mock(async () => {
        return new Response(
          JSON.stringify({
            error: {
              message: "Error validating verification code / exchange token",
              type: "OAuthException",
              code: 100,
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      });

      // Must throw an error and NEVER return { access_token: shortLivedToken }
      await expect(getLongLivedAccessToken(shortLivedToken)).rejects.toThrow(
        /failed to exchange for long-lived token|Error validating verification code/i
      );
    });

    it("throws an error when Meta returns HTTP 500 without json body", async () => {
      const shortLivedToken = "EAAG_short_lived_12345";

      globalThis.fetch = mock(async () => {
        return new Response("Internal Server Error", { status: 500 });
      });

      await expect(getLongLivedAccessToken(shortLivedToken)).rejects.toThrow();
    });

    it("successfully returns the new long-lived token when Meta exchange succeeds", async () => {
      const shortLivedToken = "EAAG_short_lived_12345";
      const expectedLongLivedToken = "EAAG_long_lived_67890";

      globalThis.fetch = mock(async (url: any) => {
        const urlStr = String(url);
        expect(urlStr).toContain("grant_type=fb_exchange_token");
        expect(urlStr).toContain("client_id=mock_app_id");
        expect(urlStr).toContain("client_secret=mock_app_secret");
        expect(urlStr).toContain(`fb_exchange_token=${shortLivedToken}`);

        return new Response(
          JSON.stringify({
            access_token: expectedLongLivedToken,
            token_type: "bearer",
            expires_in: 5184000,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });

      const result = await getLongLivedAccessToken(shortLivedToken);
      expect(result.access_token).toBe(expectedLongLivedToken);
      expect(result.token_type).toBe("bearer");
      expect(result.expires_in).toBe(5184000);
    });
  });

  describe("ensureLongLivedAccessToken", () => {
    it("recognizes an already permanent System User token (expires_at: 0) without requiring exchange", async () => {
      const permanentToken = "EAAG_system_user_permanent";

      globalThis.fetch = mock(async (url: any) => {
        const urlStr = String(url);
        if (urlStr.includes("/debug_token")) {
          return new Response(
            JSON.stringify({
              data: {
                app_id: "mock_app_id",
                type: "USER",
                application: "Test App",
                data_access_expires_at: 1799587869,
                expires_at: 0, // Permanent!
                is_valid: true,
                scopes: ["whatsapp_business_management", "whatsapp_business_messaging"],
                user_id: "user_123",
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        throw new Error("Unexpected request to " + urlStr);
      });

      const result = await ensureLongLivedAccessToken(permanentToken);
      expect(result.accessToken).toBe(permanentToken);
      expect(result.isPermanent).toBe(true);
      expect(result.expiresAt).toBe(0);
    });

    it("exchanges a short-lived token (expires_at < 24h) and verifies the new token is long-lived", async () => {
      const shortLivedToken = "EAAG_short_123";
      const longLivedToken = "EAAG_long_456";
      const nowSec = Math.floor(Date.now() / 1000);
      const shortExpiry = nowSec + 3600; // 1 hour left
      const longExpiry = nowSec + 5184000; // 60 days

      globalThis.fetch = mock(async (url: any) => {
        const urlStr = String(url);
        if (urlStr.includes("/debug_token")) {
          if (urlStr.includes(`input_token=${shortLivedToken}`)) {
            return new Response(
              JSON.stringify({
                data: {
                  app_id: "mock_app_id",
                  type: "USER",
                  expires_at: shortExpiry,
                  is_valid: true,
                  scopes: ["whatsapp_business_messaging"],
                  user_id: "user_123",
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            );
          }
          if (urlStr.includes(`input_token=${longLivedToken}`)) {
            return new Response(
              JSON.stringify({
                data: {
                  app_id: "mock_app_id",
                  type: "USER",
                  expires_at: longExpiry,
                  is_valid: true,
                  scopes: ["whatsapp_business_messaging"],
                  user_id: "user_123",
                },
              }),
              { status: 200, headers: { "Content-Type": "application/json" } }
            );
          }
        }

        if (urlStr.includes("grant_type=fb_exchange_token")) {
          return new Response(
            JSON.stringify({
              access_token: longLivedToken,
              token_type: "bearer",
              expires_in: 5184000,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }

        throw new Error("Unhandled fetch: " + urlStr);
      });

      const result = await ensureLongLivedAccessToken(shortLivedToken);
      expect(result.accessToken).toBe(longLivedToken);
      expect(result.isPermanent).toBe(false);
      expect(result.expiresAt).toBe(longExpiry);
    });

    it("throws an error if a short-lived token cannot be upgraded to a long-lived token", async () => {
      const shortLivedToken = "EAAG_short_123";
      const nowSec = Math.floor(Date.now() / 1000);

      globalThis.fetch = mock(async (url: any) => {
        const urlStr = String(url);
        if (urlStr.includes("/debug_token")) {
          return new Response(
            JSON.stringify({
              data: {
                app_id: "mock_app_id",
                type: "USER",
                expires_at: nowSec + 3600, // Short-lived
                is_valid: true,
                scopes: ["whatsapp_business_messaging"],
                user_id: "user_123",
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }

        if (urlStr.includes("grant_type=fb_exchange_token")) {
          return new Response(
            JSON.stringify({
              error: {
                message: "Invalid OAuth client secret",
                code: 1,
              },
            }),
            { status: 400, headers: { "Content-Type": "application/json" } }
          );
        }

        throw new Error("Unhandled fetch: " + urlStr);
      });

      // Must throw and NEVER return the shortLivedToken
      await expect(ensureLongLivedAccessToken(shortLivedToken)).rejects.toThrow(
        /Long-Lived Token Exchange Error|cannot be stored|failed to exchange/i
      );
    });

    it("throws an error if the token is marked invalid by Meta", async () => {
      const invalidToken = "EAAG_invalid";

      globalThis.fetch = mock(async (url: any) => {
        const urlStr = String(url);
        if (urlStr.includes("/debug_token")) {
          return new Response(
            JSON.stringify({
              data: {
                app_id: "mock_app_id",
                type: "USER",
                expires_at: 0,
                is_valid: false, // Invalid
                scopes: [],
                user_id: "user_123",
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        throw new Error("Unhandled fetch: " + urlStr);
      });

      await expect(ensureLongLivedAccessToken(invalidToken)).rejects.toThrow(
        /invalid/i
      );
    });
  });
});
