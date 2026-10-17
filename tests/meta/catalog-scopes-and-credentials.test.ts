import { describe, it, expect, beforeEach, afterEach, mock } from "bun:test";
import { WHATSAPP_SCOPES } from "@/lib/meta/constants";
import { checkCatalogPermission } from "@/lib/meta/catalog";

describe("Ticket 01: Scopes, Token Inspection & Credential Schema", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    globalThis.fetch = originalFetch;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("WHATSAPP_SCOPES", () => {
    it("includes catalog_management in the default WhatsApp scopes", () => {
      expect(WHATSAPP_SCOPES).toContain("catalog_management");
      expect(WHATSAPP_SCOPES).toContain("whatsapp_business_management");
      expect(WHATSAPP_SCOPES).toContain("whatsapp_business_messaging");
    });
  });

  describe("checkCatalogPermission", () => {
    it("returns hasPermission: true when catalog_management is granted", async () => {
      globalThis.fetch = mock(async (url: any) => {
        expect(String(url)).toContain("/me/permissions");
        return new Response(
          JSON.stringify({
            data: [
              { permission: "whatsapp_business_management", status: "granted" },
              { permission: "whatsapp_business_messaging", status: "granted" },
              { permission: "catalog_management", status: "granted" },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });

      const result = await checkCatalogPermission("mock_token_123");
      expect(result.hasPermission).toBe(true);
      expect(result.grantedScopes).toContain("catalog_management");
    });

    it("returns hasPermission: false when catalog_management is missing or declined", async () => {
      globalThis.fetch = mock(async () => {
        return new Response(
          JSON.stringify({
            data: [
              { permission: "whatsapp_business_management", status: "granted" },
              { permission: "whatsapp_business_messaging", status: "granted" },
              { permission: "catalog_management", status: "declined" },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });

      const result = await checkCatalogPermission("mock_token_123");
      expect(result.hasPermission).toBe(false);
      expect(result.missingScopes).toContain("catalog_management");
    });

    it("returns hasPermission: false with error details when Graph API returns error", async () => {
      globalThis.fetch = mock(async () => {
        return new Response(
          JSON.stringify({
            error: {
              message: "Invalid OAuth access token",
              type: "OAuthException",
              code: 190,
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      });

      const result = await checkCatalogPermission("expired_token");
      expect(result.hasPermission).toBe(false);
      expect(result.error).toContain("Invalid OAuth access token");
    });
  });
});
