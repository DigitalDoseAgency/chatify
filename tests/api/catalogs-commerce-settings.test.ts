import { describe, it, expect, beforeEach, afterEach, mock } from "bun:test";
import { NextRequest } from "next/server";

let mockCurrentUser: any = {
  id: "user_test_123",
  tenantUserId: "user_test_123",
  email: "test@example.com",
};

let mockCredentials: any = {
  id: "cred_123",
  userId: "user_test_123",
  wabaId: "waba_123",
  phoneNumberId: "phone_123",
  accessToken: "meta_token_test",
  selectedCatalogId: "cat_101",
  isCartEnabled: true,
  isCatalogVisible: true,
};

mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => mockCurrentUser,
  getEffectiveUserId: (user: any) => user?.tenantUserId || user?.id,
}));

mock.module("@/lib/db/queries/business-credentials", () => ({
  getBusinessCredentialsByUserId: async () => mockCredentials,
  updateCommerceSettings: async (_userId: string, settings: any) => {
    if (mockCredentials) {
      mockCredentials = { ...mockCredentials, ...settings };
    }
    return mockCredentials;
  },
}));

describe("API Route: /api/catalogs/commerce-settings (Ticket 01)", () => {
  const originalFetch = globalThis.fetch;
  let calls: Array<{ url: string; method: string; body?: any }> = [];

  beforeEach(() => {
    calls = [];
    mockCurrentUser = {
      id: "user_test_123",
      tenantUserId: "user_test_123",
      email: "test@example.com",
    };
    mockCredentials = {
      id: "cred_123",
      userId: "user_test_123",
      wabaId: "waba_123",
      phoneNumberId: "phone_123",
      accessToken: "meta_token_test",
      selectedCatalogId: "cat_101",
      isCartEnabled: true,
      isCatalogVisible: true,
    };

    globalThis.fetch = mock(async (url: any, init?: any) => {
      const urlStr = url.toString();
      const method = init?.method || "GET";
      calls.push({ url: urlStr, method, body: init?.body });

      // GET /waba_123/product_catalogs
      if (urlStr.includes("/waba_123/product_catalogs")) {
        if (mockCredentials?.selectedCatalogId) {
          return new Response(
            JSON.stringify({
              data: [
                {
                  id: mockCredentials.selectedCatalogId,
                  name: "Active Catalog",
                  vertical: "commerce",
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ data: [] }), { status: 200 });
      }

      // GET /phone_123/whatsapp_commerce_settings
      if (urlStr.includes("/phone_123/whatsapp_commerce_settings")) {
        if (method === "GET") {
          return new Response(
            JSON.stringify({
              data: [
                {
                  id: "phone_123",
                  is_cart_enabled: true,
                  is_catalog_visible: true,
                },
              ],
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }

      // GET or POST on secondary phone
      if (urlStr.includes("/phone_456/whatsapp_commerce_settings")) {
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }

      // GET /waba_123/phone_numbers
      if (urlStr.includes("/waba_123/phone_numbers")) {
        return new Response(
          JSON.stringify({
            data: [
              { id: "phone_123", display_phone_number: "+1234567890" },
              { id: "phone_456", display_phone_number: "+1987654321" },
            ],
          }),
          { status: 200 }
        );
      }

      return new Response(JSON.stringify({ success: true }), { status: 200 });
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("GET /api/catalogs/commerce-settings", () => {
    it("returns 401 if unauthenticated", async () => {
      mockCurrentUser = null;
      const { GET } = await import("@/app/api/catalogs/commerce-settings/route");
      const req = new NextRequest("http://localhost/api/catalogs/commerce-settings");
      const res = await GET(req);
      expect(res.status).toBe(401);
    });

    it("returns fallback defaults if credentials are not configured", async () => {
      mockCredentials = null;
      const { GET } = await import("@/app/api/catalogs/commerce-settings/route");
      const req = new NextRequest("http://localhost/api/catalogs/commerce-settings");
      const res = await GET(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.settings.is_cart_enabled).toBe(true);
    });

    it("fetches live commerce settings from Meta Graph API v26.0", async () => {
      const { GET } = await import("@/app/api/catalogs/commerce-settings/route");
      const req = new NextRequest("http://localhost/api/catalogs/commerce-settings");
      const res = await GET(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.settings.is_cart_enabled).toBe(true);
      expect(json.settings.is_catalog_visible).toBe(true);

      const metaCall = calls.find((c) =>
        c.url.includes("/phone_123/whatsapp_commerce_settings")
      );
      expect(metaCall).toBeDefined();
    });
  });

  describe("POST /api/catalogs/commerce-settings", () => {
    it("returns 401 if unauthenticated", async () => {
      mockCurrentUser = null;
      const { POST } = await import("@/app/api/catalogs/commerce-settings/route");
      const req = new NextRequest("http://localhost/api/catalogs/commerce-settings", {
        method: "POST",
        body: JSON.stringify({ is_cart_enabled: false }),
      });
      const res = await POST(req);
      expect(res.status).toBe(401);
    });

    it("returns 400 if credentials are not configured", async () => {
      mockCredentials = null;
      const { POST } = await import("@/app/api/catalogs/commerce-settings/route");
      const req = new NextRequest("http://localhost/api/catalogs/commerce-settings", {
        method: "POST",
        body: JSON.stringify({ is_cart_enabled: false }),
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
    });

    it("blocks setting is_catalog_visible: true if no catalog is connected to WABA", async () => {
      // Simulate no catalog linked
      mockCredentials.selectedCatalogId = null;

      const { POST } = await import("@/app/api/catalogs/commerce-settings/route");
      const req = new NextRequest("http://localhost/api/catalogs/commerce-settings", {
        method: "POST",
        body: JSON.stringify({ is_catalog_visible: true }),
      });
      const res = await POST(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error).toContain("no product catalog is connected");
    });

    it("successfully sets is_catalog_visible: true when a catalog is linked", async () => {
      mockCredentials.selectedCatalogId = "cat_101";

      const { POST } = await import("@/app/api/catalogs/commerce-settings/route");
      const req = new NextRequest("http://localhost/api/catalogs/commerce-settings", {
        method: "POST",
        body: JSON.stringify({ is_catalog_visible: true }),
      });
      const res = await POST(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.settings.is_catalog_visible).toBe(true);

      const postCall = calls.find(
        (c) =>
          c.method === "POST" &&
          c.url.includes("/phone_123/whatsapp_commerce_settings") &&
          c.url.includes("is_catalog_visible=true")
      );
      expect(postCall).toBeDefined();
    });

    it("successfully disables shopping cart (is_cart_enabled: false)", async () => {
      const { POST } = await import("@/app/api/catalogs/commerce-settings/route");
      const req = new NextRequest("http://localhost/api/catalogs/commerce-settings", {
        method: "POST",
        body: JSON.stringify({ is_cart_enabled: false }),
      });
      const res = await POST(req);
      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.settings.is_cart_enabled).toBe(false);

      const postCall = calls.find(
        (c) =>
          c.method === "POST" &&
          c.url.includes("/phone_123/whatsapp_commerce_settings") &&
          c.url.includes("is_cart_enabled=false")
      );
      expect(postCall).toBeDefined();
    });

    it("synchronizes across all verified phone numbers when sync_all_phone_numbers is true", async () => {
      const { POST } = await import("@/app/api/catalogs/commerce-settings/route");
      const req = new NextRequest("http://localhost/api/catalogs/commerce-settings", {
        method: "POST",
        body: JSON.stringify({
          is_cart_enabled: true,
          is_catalog_visible: true,
          sync_all_phone_numbers: true,
        }),
      });
      const res = await POST(req);
      expect(res.status).toBe(200);

      const phone1Call = calls.find(
        (c) =>
          c.method === "POST" &&
          c.url.includes("/phone_123/whatsapp_commerce_settings")
      );
      const phone2Call = calls.find(
        (c) =>
          c.method === "POST" &&
          c.url.includes("/phone_456/whatsapp_commerce_settings")
      );

      expect(phone1Call).toBeDefined();
      expect(phone2Call).toBeDefined();
    });
  });
});
