import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

const mockProductsDb: any[] = [];
let mockCatalogRecord = {
  id: "cat_999",
  userId: "mock-user-123",
  name: "Acme Main Catalog",
  productCount: 1,
};

// Mock auth module
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => ({
    id: "mock-user-123",
    email: "business@example.com",
    role: "business",
  }),
  requireBusiness: async () => ({
    id: "mock-user-123",
    email: "business@example.com",
    role: "business",
  }),
  getEffectiveUserId: (user: any) =>
    user?.role === "agent" && user?.tenantUserId
      ? user.tenantUserId
      : user?.id || "mock-user-123",
}));

// Mock business credentials queries
mock.module("@/lib/db/queries/business-credentials", () => ({
  getBusinessCredentialsByUserId: async (userId: string) => ({
    id: "cred-1",
    userId,
    wabaId: "waba_12345",
    accessToken: "meta_access_token_123",
    metaAdsAccessToken: "meta_ads_token_123",
  }),
  getBusinessCredentialsByPhoneNumberId: async () => null,
  getBusinessCredentialsByWabaId: async () => null,
  getEffectiveMetaAdsToken: (cred: any) => cred?.metaAdsAccessToken || cred?.accessToken,
  updateBusinessCredentials: async () => ({ id: "cred-1" }),
}));

// Mock catalog queries
mock.module("@/lib/db/queries/catalogs", () => ({
  getCatalogById: async (catalogId: string, userId: string) => {
    if (catalogId === mockCatalogRecord.id && userId === mockCatalogRecord.userId) {
      return mockCatalogRecord;
    }
    return null;
  },
  upsertCatalog: async (data: any) => {
    mockCatalogRecord = { ...mockCatalogRecord, ...data };
    return mockCatalogRecord;
  },
}));

// Mock catalog products queries
mock.module("@/lib/db/queries/catalog-products", () => ({
  getProductsByCatalogId: async () => mockProductsDb,
  getProductById: async (id: string, userId: string) => {
    return mockProductsDb.find((p) => p.id === id && p.userId === userId) || null;
  },
  upsertCatalogProductsBatch: async (products: any[]) => {
    for (const item of products) {
      const idx = mockProductsDb.findIndex(
        (p) => p.id === item.id && p.userId === item.userId
      );
      if (idx >= 0) {
        mockProductsDb[idx] = { ...mockProductsDb[idx], ...item };
      } else {
        mockProductsDb.push(item);
      }
    }
    mockCatalogRecord.productCount = mockProductsDb.length;
    return mockProductsDb.length;
  },
  deleteProductById: async (id: string, userId: string) => {
    const idx = mockProductsDb.findIndex((p) => p.id === id && p.userId === userId);
    if (idx >= 0) {
      mockProductsDb.splice(idx, 1);
      mockCatalogRecord.productCount = mockProductsDb.length;
      return true;
    }
    return false;
  },
}));

// Mock meta client batch API
mock.module("@/lib/meta/catalog", () => ({
  listOwnedCatalogs: async () => ({ success: true, catalogs: [] }),
  getWabaConnectedCatalogs: async () => ({ success: true, connectedCatalogs: [] }),
  connectCatalogToWaba: async () => ({ success: true }),
  disconnectCatalogFromWaba: async () => ({ success: true }),
  fetchCatalogProducts: async () => ({ success: true, products: [] }),
  dispatchItemsBatch: async (
    catalogId: string,
    token: string,
    requests: Array<{ method: string; retailer_id: string; data?: any }>
  ) => {
    return {
      success: true,
      handles: ["handle_abc123"],
    };
  },
}));

describe("Ticket 04: Product CRUD via Meta Items Batch API", () => {
  beforeEach(() => {
    mockProductsDb.length = 0;
    mockProductsDb.push({
      id: "prod_1",
      catalogId: "cat_999",
      userId: "mock-user-123",
      retailerId: "SKU-INITIAL-001",
      name: "Initial Product",
      price: "10.00",
      currency: "USD",
      imageUrl: "https://example.com/initial.jpg",
      availability: "in stock",
      condition: "new",
    });
    mockCatalogRecord.productCount = 1;
  });

  it("POST /api/catalogs/[catalogId]/products validates required fields", async () => {
    const { POST } = await import("@/app/api/catalogs/[catalogId]/products/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_999/products", {
      method: "POST",
      body: JSON.stringify({
        // missing retailerId, name, price, imageUrl
      }),
    });
    const res = await POST(req, { params: Promise.resolve({ catalogId: "cat_999" }) });
    const json = await res.json();
    if (res.status !== 400) console.log("POST 400 test error:", json);

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toContain("Missing required product fields");
  });

  it("POST /api/catalogs/[catalogId]/products creates item via items_batch", async () => {
    const { POST } = await import("@/app/api/catalogs/[catalogId]/products/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_999/products", {
      method: "POST",
      body: JSON.stringify({
        retailerId: "SKU-CAMERA-001",
        name: "4K Digital Camera",
        description: "Professional digital camera",
        price: "499.00",
        currency: "USD",
        imageUrl: "https://example.com/camera.jpg",
        availability: "in stock",
        condition: "new",
      }),
    });
    const res = await POST(req, { params: Promise.resolve({ catalogId: "cat_999" }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.product.retailerId).toBe("SKU-CAMERA-001");
    expect(mockProductsDb.some((p) => p.retailerId === "SKU-CAMERA-001")).toBe(true);
  });

  it("DELETE /api/catalogs/[catalogId]/products/[productId] deletes item via items_batch", async () => {
    const { DELETE } = await import("@/app/api/catalogs/[catalogId]/products/[productId]/route");
    const req = new NextRequest(
      "http://localhost:3000/api/catalogs/cat_999/products/prod_1",
      { method: "DELETE" }
    );
    const res = await DELETE(req, {
      params: Promise.resolve({ catalogId: "cat_999", productId: "prod_1" }),
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(mockProductsDb.some((p) => p.id === "prod_1")).toBe(false);
    expect(mockCatalogRecord.productCount).toBe(0);
  });

  it("POST /api/catalogs/[catalogId]/products rejects non-HTTPS image URL", async () => {
    const { POST } = await import("@/app/api/catalogs/[catalogId]/products/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_999/products", {
      method: "POST",
      body: JSON.stringify({
        retailerId: "SKU-TEST-002",
        name: "Test Product",
        price: "29.99",
        currency: "USD",
        imageUrl: "http://insecure.example.com/test.jpg", // Non-HTTPS
      }),
    });
    const res = await POST(req, { params: Promise.resolve({ catalogId: "cat_999" }) });
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toContain("HTTPS");
  });

  it("POST /api/catalogs/[catalogId]/products rejects invalid currency code", async () => {
    const { POST } = await import("@/app/api/catalogs/[catalogId]/products/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_999/products", {
      method: "POST",
      body: JSON.stringify({
        retailerId: "SKU-TEST-003",
        name: "Test Product",
        price: "29.99",
        currency: "USDD", // 4 letters
        imageUrl: "https://example.com/test.jpg",
      }),
    });
    const res = await POST(req, { params: Promise.resolve({ catalogId: "cat_999" }) });
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toContain("currency code");
  });

  it("PATCH /api/catalogs/[catalogId]/products/[productId] updates product via items_batch", async () => {
    const { PATCH } = await import("@/app/api/catalogs/[catalogId]/products/[productId]/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_999/products/prod_1", {
      method: "PATCH",
      body: JSON.stringify({
        price: "19.99",
        availability: "out of stock",
      }),
    });
    const res = await PATCH(req, {
      params: Promise.resolve({ catalogId: "cat_999", productId: "prod_1" }),
    });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.product.price).toBe("19.99");
    expect(json.product.availability).toBe("out of stock");
    const updated = mockProductsDb.find((p) => p.id === "prod_1");
    expect(updated?.price).toBe("19.99");
    expect(updated?.availability).toBe("out of stock");
  });
});
