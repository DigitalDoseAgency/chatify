import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";

// Mock auth
let mockCurrentUser: any = null;
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => mockCurrentUser,
  getEffectiveUserId: (user: any) => user?.tenantUserId || user?.id,
}));

// Mock business credentials query
let mockCredentials: any = null;
mock.module("@/lib/db/queries/business-credentials", () => ({
  getBusinessCredentialsByUserId: async () => mockCredentials,
  updateCommerceSettings: async () => mockCredentials,
  updateSelectedCatalogId: async () => mockCredentials,
}));

describe("API Routes: /api/catalogs (Ticket 02 & 03)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockCurrentUser = { id: "user_1", role: "business" };
    mockCredentials = {
      id: 1,
      userId: "user_1",
      wabaId: "waba_123",
      phoneNumberId: "phone_123",
      accessToken: "mock_token_abc",
      selectedCatalogId: "cat_101",
      isCartEnabled: true,
      isCatalogVisible: true,
    };

    globalThis.fetch = mock(async (url: any, opts: any) => {
      const urlStr = String(url);
      const method = opts?.method || "GET";

      if (urlStr.includes("/me/permissions")) {
        return new Response(
          JSON.stringify({
            data: [
              { permission: "whatsapp_business_management", status: "granted" },
              { permission: "catalog_management", status: "granted" },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (urlStr.includes("/waba_123?fields=owner_business_info")) {
        return new Response(
          JSON.stringify({
            id: "waba_123",
            owner_business_info: { id: "biz_portfolio_123", name: "Digital Dose" },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (urlStr.includes("/waba_123/product_catalogs")) {
        if (method === "GET") {
          return new Response(
            JSON.stringify({
              data: [{ id: "cat_101", name: "Summer Deals", product_count: 10 }],
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }

      if (urlStr.includes("/biz_portfolio_123/owned_product_catalogs")) {
        if (method === "POST") {
          return new Response(JSON.stringify({ id: "cat_created_1" }), { status: 200 });
        }
        return new Response(
          JSON.stringify({
            data: [
              { id: "cat_101", name: "Summer Deals", product_count: 10, vertical: "commerce" },
              { id: "cat_102", name: "Winter Clothes", product_count: 5, vertical: "commerce" },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      if (urlStr.includes("/biz_portfolio_123/client_product_catalogs")) {
        return new Response(JSON.stringify({ data: [] }), { status: 200 });
      }

      if (urlStr.includes("/phone_123/whatsapp_commerce_settings")) {
        if (method === "GET") {
          return new Response(
            JSON.stringify({
              data: [{ is_cart_enabled: true, is_catalog_visible: true }],
            }),
            { status: 200 }
          );
        }
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }

      if (urlStr.includes("/waba_123/phone_numbers")) {
        return new Response(
          JSON.stringify({
            data: [{ id: "phone_123", display_phone_number: "+1234567890" }],
          }),
          { status: 200 }
        );
      }

      if (urlStr.includes("/cat_101") || urlStr.includes("/cat_102") || urlStr.includes("/cat_switched_99")) {
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }

      return new Response(JSON.stringify({ success: true }), { status: 200 });
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("GET /api/catalogs", () => {
    it("returns 401 if unauthenticated", async () => {
      mockCurrentUser = null;
      const { GET } = await import("@/app/api/catalogs/route");
      const req = new NextRequest("http://localhost/api/catalogs");
      const res = await GET(req);

      expect(res.status).toBe(401);
    });

    it("returns 400 if WhatsApp credentials are not configured", async () => {
      mockCredentials = null;
      const { GET } = await import("@/app/api/catalogs/route");
      const req = new NextRequest("http://localhost/api/catalogs");
      const res = await GET(req);

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.isConfigured).toBe(false);
    });

    it("returns accessible catalogs, active storefront catalog, and permission status", async () => {
      const { GET } = await import("@/app/api/catalogs/route");
      const req = new NextRequest("http://localhost/api/catalogs");
      const res = await GET(req);

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.catalogs.length).toBe(2);
      expect(json.selectedCatalogId).toBe("cat_101");
      expect(json.hasCatalogPermission).toBe(true);
      expect(json.commerceSettings.is_cart_enabled).toBe(true);
    });
  });

  describe("POST /api/catalogs (Create Catalog)", () => {
    it("returns 400 if name is missing", async () => {
      const { POST } = await import("@/app/api/catalogs/route");
      const req = new NextRequest("http://localhost/api/catalogs", {
        method: "POST",
        body: JSON.stringify({ name: "" }),
      });
      const res = await POST(req);

      expect(res.status).toBe(400);
    });

    it("successfully creates a catalog", async () => {
      const { POST } = await import("@/app/api/catalogs/route");
      const req = new NextRequest("http://localhost/api/catalogs", {
        method: "POST",
        body: JSON.stringify({ name: "Brand New Catalog" }),
      });
      const res = await POST(req);

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.id).toBe("cat_created_1");
    });
  });

  describe("POST /api/catalogs/switch (Storefront Switch)", () => {
    it("returns 400 if target catalogId is missing", async () => {
      const { POST } = await import("@/app/api/catalogs/switch/route");
      const req = new NextRequest("http://localhost/api/catalogs/switch", {
        method: "POST",
        body: JSON.stringify({}),
      });
      const res = await POST(req);

      expect(res.status).toBe(400);
    });

    it("successfully switches the active catalog", async () => {
      const { POST } = await import("@/app/api/catalogs/switch/route");
      const req = new NextRequest("http://localhost/api/catalogs/switch", {
        method: "POST",
        body: JSON.stringify({ catalogId: "cat_switched_99" }),
      });
      const res = await POST(req);

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.catalogId).toBe("cat_switched_99");
    });
  });

  describe("PATCH & DELETE /api/catalogs/[catalogId]", () => {
    it("renames an existing catalog via PATCH", async () => {
      const { PATCH } = await import("@/app/api/catalogs/[catalogId]/route");
      const req = new NextRequest("http://localhost/api/catalogs/cat_101", {
        method: "PATCH",
        body: JSON.stringify({ name: "Updated Name" }),
      });
      const res = await PATCH(req, { params: Promise.resolve({ catalogId: "cat_101" }) });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
    });

    it("refuses to delete the currently active catalog", async () => {
      const { DELETE } = await import("@/app/api/catalogs/[catalogId]/route");
      const req = new NextRequest("http://localhost/api/catalogs/cat_101", {
        method: "DELETE",
      });
      const res = await DELETE(req, { params: Promise.resolve({ catalogId: "cat_101" }) });

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toContain("Cannot delete the active storefront catalog");
    });

    it("successfully deletes a non-active catalog", async () => {
      const { DELETE } = await import("@/app/api/catalogs/[catalogId]/route");
      const req = new NextRequest("http://localhost/api/catalogs/cat_102", {
        method: "DELETE",
      });
      const res = await DELETE(req, { params: Promise.resolve({ catalogId: "cat_102" }) });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.deletedCatalogId).toBe("cat_102");
    });
  });
});
