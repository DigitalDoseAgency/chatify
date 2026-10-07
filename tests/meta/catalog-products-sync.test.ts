import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

const mockProductsDb: any[] = [];
let mockCatalogRecord = {
  id: "cat_999",
  userId: "mock-user-123",
  name: "Acme Main Catalog",
  productCount: 0,
};

let currentMockUser = {
  id: "mock-user-123",
  email: "business@example.com",
  role: "business",
  tenantUserId: undefined as string | undefined,
};

// Mock auth module
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => currentMockUser,
  requireBusiness: async () => currentMockUser,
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
  getProductsByCatalogId: async (
    catalogId: string,
    userId: string,
    filters?: { search?: string; availability?: string }
  ) => {
    return mockProductsDb.filter((p) => {
      if (p.catalogId !== catalogId || p.userId !== userId) return false;
      if (filters?.availability && p.availability !== filters.availability) return false;
      if (filters?.search) {
        const query = filters.search.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(query);
        const matchesSku = p.retailerId.toLowerCase().includes(query);
        if (!matchesName && !matchesSku) return false;
      }
      return true;
    });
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
    return mockProductsDb.length;
  },
}));

// Mock meta client products fetch
mock.module("@/lib/meta/catalog", () => ({
  fetchCatalogProducts: async (catalogId: string, token: string) => ({
    success: true,
    products: [
      {
        id: "prod_1",
        retailer_id: "SKU-HEADPHONES-001",
        name: "Noise Cancelling Headphones",
        description: "Studio grade headphones",
        price: "149.99",
        currency: "USD",
        image_url: "https://example.com/img1.jpg",
        url: "https://example.com/prod1",
        availability: "in stock",
        condition: "new",
        brand: "SoundWave",
        category: "Electronics",
      },
      {
        id: "prod_2",
        retailer_id: "SKU-WATCH-002",
        name: "Smart Fitness Watch",
        description: "Heart rate monitor watch",
        price: "79.99",
        currency: "USD",
        image_url: "https://example.com/img2.jpg",
        url: "https://example.com/prod2",
        availability: "out of stock",
        condition: "new",
        brand: "FitTrack",
        category: "Wearables",
      },
    ],
  }),
  listOwnedCatalogs: async () => ({ success: true, catalogs: [] }),
  getWabaConnectedCatalogs: async () => ({ success: true, connectedCatalogs: [] }),
  connectCatalogToWaba: async () => ({ success: true }),
  disconnectCatalogFromWaba: async () => ({ success: true }),
  dispatchItemsBatch: async () => ({ success: true, handles: ["h1"], errors: [] }),
}));

describe("Ticket 03: Catalog Product Inventory Sync and Display API Seam", () => {
  beforeEach(() => {
    mockProductsDb.length = 0;
    mockCatalogRecord.productCount = 0;
  });

  it("POST /api/catalogs/[catalogId]/sync syncs items from Meta and updates cache", async () => {
    const { POST } = await import("@/app/api/catalogs/[catalogId]/sync/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_999/sync", {
      method: "POST",
    });
    const res = await POST(req, { params: Promise.resolve({ catalogId: "cat_999" }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.syncedCount).toBe(2);
    expect(mockProductsDb.length).toBe(2);
    expect(mockCatalogRecord.productCount).toBe(2);
  });

  it("GET /api/catalogs/[catalogId]/products returns products with search and filter", async () => {
    // Populate mock DB
    mockProductsDb.push(
      {
        id: "prod_1",
        catalogId: "cat_999",
        userId: "mock-user-123",
        retailerId: "SKU-HEADPHONES-001",
        name: "Noise Cancelling Headphones",
        price: "149.99",
        currency: "USD",
        imageUrl: "https://example.com/img1.jpg",
        availability: "in stock",
      },
      {
        id: "prod_2",
        catalogId: "cat_999",
        userId: "mock-user-123",
        retailerId: "SKU-WATCH-002",
        name: "Smart Fitness Watch",
        price: "79.99",
        currency: "USD",
        imageUrl: "https://example.com/img2.jpg",
        availability: "out of stock",
      }
    );

    const { GET } = await import("@/app/api/catalogs/[catalogId]/products/route");

    // Query all
    const req1 = new NextRequest("http://localhost:3000/api/catalogs/cat_999/products");
    const res1 = await GET(req1, { params: Promise.resolve({ catalogId: "cat_999" }) });
    const json1 = await res1.json();
    expect(json1.success).toBe(true);
    expect(json1.products.length).toBe(2);

    // Query with search
    const req2 = new NextRequest(
      "http://localhost:3000/api/catalogs/cat_999/products?search=headphones"
    );
    const res2 = await GET(req2, { params: Promise.resolve({ catalogId: "cat_999" }) });
    const json2 = await res2.json();
    expect(json2.success).toBe(true);
    expect(json2.products.length).toBe(1);
    expect(json2.products[0].retailerId).toBe("SKU-HEADPHONES-001");

    // Query with availability filter
    const req3 = new NextRequest(
      "http://localhost:3000/api/catalogs/cat_999/products?availability=in%20stock"
    );
    const res3 = await GET(req3, { params: Promise.resolve({ catalogId: "cat_999" }) });
    const json3 = await res3.json();
    expect(json3.success).toBe(true);
    expect(json3.products.length).toBe(1);
    expect(json3.products[0].availability).toBe("in stock");
  });

  it("POST /api/catalogs/[catalogId]/sync rejects agents with 403 Forbidden", async () => {
    currentMockUser = {
      id: "agent-1",
      email: "agent@example.com",
      role: "agent",
      tenantUserId: "mock-user-123",
    };

    const { POST } = await import("@/app/api/catalogs/[catalogId]/sync/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/cat_999/sync", {
      method: "POST",
    });
    const res = await POST(req, { params: Promise.resolve({ catalogId: "cat_999" }) });
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.success).toBe(false);

    // Reset user back to business
    currentMockUser = {
      id: "mock-user-123",
      email: "business@example.com",
      role: "business",
      tenantUserId: undefined,
    };
  });
});
