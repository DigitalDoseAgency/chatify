import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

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
    phoneNumberId: "phone_12345",
    accessToken: "meta_access_token_123",
    metaAdsAccessToken: "meta_ads_token_123",
    isCartEnabled: true,
    isCatalogVisible: true,
  }),
  getBusinessCredentialsByPhoneNumberId: async () => null,
  getBusinessCredentialsByWabaId: async () => null,
  getEffectiveMetaAdsToken: (cred: any) => cred?.metaAdsAccessToken || cred?.accessToken,
  updateBusinessCredentials: async () => ({ id: "cred-1" }),
}));

// Mock catalog queries
const mockCatalogsDb: any[] = [];
mock.module("@/lib/db/queries/catalogs", () => ({
  getCatalogsByUserId: async (userId: string) => mockCatalogsDb.filter((c) => c.userId === userId),
  getCatalogById: async (id: string, userId: string) =>
    mockCatalogsDb.find((c) => c.id === id && c.userId === userId) || null,
  getActiveWabaCatalog: async (userId: string) =>
    mockCatalogsDb.find((c) => c.userId === userId && c.isLinkedToWaba) || null,
  upsertCatalog: async (data: any) => {
    const existingIndex = mockCatalogsDb.findIndex((c) => c.id === data.id && c.userId === data.userId);
    if (existingIndex >= 0) {
      mockCatalogsDb[existingIndex] = { ...mockCatalogsDb[existingIndex], ...data };
      return mockCatalogsDb[existingIndex];
    }
    const created = { ...data, createdAt: new Date(), updatedAt: new Date() };
    mockCatalogsDb.push(created);
    return created;
  },
  setWabaActiveCatalog: async (userId: string, catalogId: string, wabaId: string) => {
    for (const c of mockCatalogsDb) {
      if (c.userId === userId) {
        c.isLinkedToWaba = c.id === catalogId;
        if (c.isLinkedToWaba) c.wabaId = wabaId;
      }
    }
    return true;
  },
  unlinkWabaCatalog: async (userId: string, catalogId: string) => {
    for (const c of mockCatalogsDb) {
      if (c.userId === userId && c.id === catalogId) {
        c.isLinkedToWaba = false;
        c.wabaId = null;
      }
    }
    return true;
  },
}));

// Mock meta client
mock.module("@/lib/meta/catalog", () => ({
  listOwnedCatalogs: async (businessId: string, token: string) => ({
    success: true,
    catalogs: [
      {
        id: "cat_999",
        name: "Acme Main Catalog",
        productCount: 42,
        vertical: "commerce",
      },
    ],
  }),
  getWabaConnectedCatalogs: async (wabaId: string, token: string) => ({
    success: true,
    connectedCatalogs: [
      {
        id: "cat_999",
        name: "Acme Main Catalog",
      },
    ],
  }),
  connectCatalogToWaba: async (wabaId: string, catalogId: string, token: string) => ({
    success: true,
  }),
  disconnectCatalogFromWaba: async (wabaId: string, catalogId: string, token: string) => ({
    success: true,
  }),
  fetchCatalogProducts: async (catalogId: string, token: string) => ({
    success: true,
    products: [],
  }),
  dispatchItemsBatch: async (catalogId: string, requests: any[], token: string) => ({
    success: true,
    handles: ["mock_handle_123"],
    errors: [],
  }),
}));

describe("Ticket 01: Catalog Discovery & WABA Linking API Seam", () => {
  beforeEach(() => {
    mockCatalogsDb.length = 0;
  });

  it("GET /api/catalogs returns available and connected catalogs", async () => {
    const { GET } = await import("@/app/api/catalogs/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs");
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(Array.isArray(json.catalogs)).toBe(true);
    expect(json.catalogs.length).toBeGreaterThan(0);
    expect(json.catalogs[0].id).toBe("cat_999");
    expect(json.connectedCatalogId).toBe("cat_999");
  });

  it("POST /api/catalogs/connect rejects missing catalogId", async () => {
    const { POST } = await import("@/app/api/catalogs/connect/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/connect", {
      method: "POST",
      body: JSON.stringify({}),
    });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(400);
    expect(json.success).toBe(false);
    expect(json.error).toContain("catalogId");
  });

  it("POST /api/catalogs/connect links catalog to WABA and persists it", async () => {
    const { POST } = await import("@/app/api/catalogs/connect/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/connect", {
      method: "POST",
      body: JSON.stringify({
        catalogId: "cat_999",
        name: "Acme Main Catalog",
      }),
    });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.catalogId).toBe("cat_999");
    expect(mockCatalogsDb.some((c) => c.id === "cat_999" && c.isLinkedToWaba)).toBe(true);
  });

  it("POST /api/catalogs/disconnect unlinks catalog from WABA", async () => {
    // First ensure cat_999 is connected
    mockCatalogsDb.push({
      id: "cat_999",
      userId: "mock-user-123",
      name: "Acme Main Catalog",
      isLinkedToWaba: true,
      wabaId: "waba_12345",
    });

    const { POST } = await import("@/app/api/catalogs/disconnect/route");
    const req = new NextRequest("http://localhost:3000/api/catalogs/disconnect", {
      method: "POST",
      body: JSON.stringify({ catalogId: "cat_999" }),
    });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.catalogId).toBe("cat_999");
    expect(mockCatalogsDb.find((c) => c.id === "cat_999")?.isLinkedToWaba).toBe(false);
  });
});
