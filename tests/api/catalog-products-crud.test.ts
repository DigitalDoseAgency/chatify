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

describe("API Routes: Catalog Products CRUD & Batch (Ticket 04)", () => {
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
    };

    globalThis.fetch = mock(async (url: any, opts: any) => {
      const urlStr = String(url);
      const method = opts?.method || "GET";

      // Product query
      if (urlStr.includes("/cat_101/products")) {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "prod_node_1",
                retailer_id: "SKU-001",
                name: "Ergonomic Desk Chair",
                description: "High quality mesh chair",
                price: "199.99 USD",
                currency: "USD",
                availability: "in stock",
                condition: "new",
                image_url: "https://example.com/chair.jpg",
                url: "https://example.com/products/chair",
                review_status: "approved",
                review_rejection_reasons: [],
              },
              {
                id: "prod_node_2",
                retailer_id: "SKU-002",
                name: "Standing Desk Mat",
                description: "Anti-fatigue mat",
                price: "49.99 USD",
                currency: "USD",
                availability: "out of stock",
                condition: "new",
                image_url: "https://example.com/mat.jpg",
                url: "https://example.com/products/mat",
                review_status: "rejected",
                review_rejection_reasons: ["Policy: Misleading claims"],
              },
            ],
            paging: { cursors: { after: "cursor_abc" } },
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      // items_batch submission
      if (urlStr.includes("/cat_101/items_batch")) {
        return new Response(
          JSON.stringify({
            handles: ["h_batch_test_123"],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      // check batch status
      if (urlStr.includes("/cat_101/check_batch_request_status")) {
        return new Response(
          JSON.stringify({
            status: "Finished",
            num_persisted_items: 1,
            errors: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }

      // Product node update (POST /prod_node_1)
      if (urlStr.includes("/prod_node_1") && method === "POST") {
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }

      // Product node error triggering items_batch fallback
      if (urlStr.includes("/prod_node_fallback") && method === "POST") {
        return new Response(
          JSON.stringify({ error: { message: "Cannot update batch item via direct node" } }),
          { status: 400 }
        );
      }

      // Product node delete (DELETE /prod_node_1)
      if (urlStr.includes("/prod_node_1") && method === "DELETE") {
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }

      return new Response(JSON.stringify({ error: { message: "Not Found" } }), { status: 404 });
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("GET /api/catalogs/[catalogId]/products: returns 401 when unauthorized", async () => {
    mockCurrentUser = null;
    const { GET } = await import("@/app/api/catalogs/[catalogId]/products/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_101/products");
    const res = await GET(req, { params: Promise.resolve({ catalogId: "cat_101" }) });
    expect(res.status).toBe(401);
  });

  it("GET /api/catalogs/[catalogId]/products: retrieves product items and review statuses", async () => {
    const { GET } = await import("@/app/api/catalogs/[catalogId]/products/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_101/products");
    const res = await GET(req, { params: Promise.resolve({ catalogId: "cat_101" }) });
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.products.length).toBe(2);
    expect(body.products[0].retailer_id).toBe("SKU-001");
    expect(body.products[0].review_status).toBe("approved");
    expect(body.products[1].review_status).toBe("rejected");
    expect(body.products[1].review_rejection_reasons).toContain("Policy: Misleading claims");
  });

  it("POST /api/catalogs/[catalogId]/products: rejects missing required fields", async () => {
    const { POST } = await import("@/app/api/catalogs/[catalogId]/products/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_101/products", {
      method: "POST",
      body: JSON.stringify({ title: "Incomplete item" }),
    });
    const res = await POST(req, { params: Promise.resolve({ catalogId: "cat_101" }) });
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toContain("SKU");
  });

  it("POST /api/catalogs/[catalogId]/products: creates product via items_batch", async () => {
    const { POST } = await import("@/app/api/catalogs/[catalogId]/products/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_101/products", {
      method: "POST",
      body: JSON.stringify({
        retailer_id: "SKU-999",
        title: "Mechanical Keyboard",
        description: "Wireless mechanical keyboard with RGB",
        price: "129.99",
        currency: "USD",
        availability: "in stock",
        condition: "new",
        image_link: "https://example.com/keyboard.jpg",
        link: "https://example.com/products/keyboard",
      }),
    });
    const res = await POST(req, { params: Promise.resolve({ catalogId: "cat_101" }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.handle).toBe("h_batch_test_123");
  });

  it("PATCH /api/catalogs/[catalogId]/products/[productId]: updates product fields", async () => {
    const { PATCH } = await import(
      "@/app/api/catalogs/[catalogId]/products/[productId]/route"
    );
    const req = new NextRequest(
      "http://localhost:3000/api/catalogs/cat_101/products/prod_node_1",
      {
        method: "PATCH",
        body: JSON.stringify({
          retailer_id: "SKU-001",
          title: "Updated Ergonomic Chair",
          description: "Updated description with lumbar support",
          price: "179.99",
          sale_price: "149.99",
          currency: "USD",
          availability: "in stock",
          condition: "new",
          link: "https://example.com/products/chair-updated",
          image_link: "https://example.com/chair-updated.jpg",
          brand: "ErgoBrand",
          category: "Office Chairs",
        }),
      }
    );
    const res = await PATCH(req, {
      params: Promise.resolve({ catalogId: "cat_101", productId: "prod_node_1" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.updated.title).toBe("Updated Ergonomic Chair");
    expect(body.updated.description).toBe("Updated description with lumbar support");
    expect(body.updated.price).toBe("179.99");
    expect(body.updated.sale_price).toBe("149.99");
    expect(body.updated.category).toBe("Office Chairs");
    expect(body.updated.brand).toBe("ErgoBrand");
  });

  it("PATCH /api/catalogs/[catalogId]/products/[productId]: falls back to items_batch UPDATE when direct node fails", async () => {
    const { PATCH } = await import(
      "@/app/api/catalogs/[catalogId]/products/[productId]/route"
    );
    const req = new NextRequest(
      "http://localhost:3000/api/catalogs/cat_101/products/prod_node_fallback",
      {
        method: "PATCH",
        body: JSON.stringify({
          retailer_id: "SKU-BATCH-001",
          title: "Batch Fallback Product",
          price: "89.99",
          currency: "USD",
        }),
      }
    );
    const res = await PATCH(req, {
      params: Promise.resolve({ catalogId: "cat_101", productId: "prod_node_fallback" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.updated.title).toBe("Batch Fallback Product");
  });

  it("PATCH /api/catalogs/[catalogId]/products/[productId]: returns 401 when unauthorized", async () => {
    mockCurrentUser = null;
    const { PATCH } = await import(
      "@/app/api/catalogs/[catalogId]/products/[productId]/route"
    );
    const req = new NextRequest(
      "http://localhost:3000/api/catalogs/cat_101/products/prod_node_1",
      {
        method: "PATCH",
        body: JSON.stringify({ title: "Unauthenticated Edit" }),
      }
    );
    const res = await PATCH(req, {
      params: Promise.resolve({ catalogId: "cat_101", productId: "prod_node_1" }),
    });
    expect(res.status).toBe(401);
    mockCurrentUser = { id: "user_1", role: "business" };
  });

  it("DELETE /api/catalogs/[catalogId]/products/[productId]: deletes product item", async () => {
    const { DELETE } = await import(
      "@/app/api/catalogs/[catalogId]/products/[productId]/route"
    );
    const req = new NextRequest(
      "http://localhost:3000/api/catalogs/cat_101/products/prod_node_1",
      { method: "DELETE" }
    );
    const res = await DELETE(req, {
      params: Promise.resolve({ catalogId: "cat_101", productId: "prod_node_1" }),
    });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.deletedProductId).toBe("prod_node_1");
  });

  it("POST /api/catalogs/[catalogId]/refresh: purges catalog Redis cache", async () => {
    const { POST } = await import("@/app/api/catalogs/[catalogId]/refresh/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_101/refresh", {
      method: "POST",
    });
    const res = await POST(req, { params: Promise.resolve({ catalogId: "cat_101" }) });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.message).toContain("cat_101");
  });
});
