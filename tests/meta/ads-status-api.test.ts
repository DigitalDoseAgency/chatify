import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

// Current mock user state
let mockCurrentUser: any = {
  id: "user_test_business_123",
  username: "BizOwner",
  email: "owner@biz.com",
  role: "business",
};

// Current mock business credentials
let mockBusinessCredentials: any = {
  id: "cred_test_123",
  userId: "user_test_business_123",
  adAccountId: "act_123456789",
  accessToken: "EAAB_test_access_token",
  metaAdsAccessToken: "EAAB_test_marketing_token",
  facebookPageId: "page_123",
  wabaId: "waba_123",
  phoneNumberId: "phone_123",
};

// Mock ads database store
let mockAdsStore: any[] = [];
let orchestratorCalls: any[] = [];

// Mock auth module
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => mockCurrentUser,
  requireBusiness: async () => {
    if (!mockCurrentUser) throw new Error("NEXT_REDIRECT");
    if (mockCurrentUser.role === "agent") throw new Error("NEXT_REDIRECT");
    return mockCurrentUser;
  },
  requireAuth: async () => {
    if (!mockCurrentUser) throw new Error("NEXT_REDIRECT");
    return mockCurrentUser;
  },
  getEffectiveUserId: (user: any) =>
    user?.role === "agent" && user?.tenantUserId ? user.tenantUserId : user?.id,
}));

// Mock business credentials query module
mock.module("@/lib/db/queries/business-credentials", () => ({
  getBusinessCredentialsByUserId: async (userId: string) => {
    if (mockBusinessCredentials && mockBusinessCredentials.userId === userId) {
      return mockBusinessCredentials;
    }
    return null;
  },
  getEffectiveMetaAdsToken: (credential?: any) => {
    if (!credential) return null;
    return (
      credential.metaAdsAccessToken?.trim() ||
      credential.accessToken?.trim() ||
      null
    );
  },
  updateBusinessCredentials: async () => ({ id: "mock-cred-123" }),
  getBusinessCredentialsByPhoneNumberId: async () => null,
  getBusinessCredentialsByWabaId: async () => null,
}));

// Mock meta ads query module
mock.module("@/lib/db/queries/meta-ads", () => {
  const UUID_REGEX =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

  return {
    getMetaAdById: async (id: string, userId: string) => {
      if (!id || !userId) return undefined;
      // 1. Check UUID
      if (UUID_REGEX.test(id)) {
        const found = mockAdsStore.find(
          (a) => a.id === id && a.userId === userId
        );
        if (found) return found;
      }
      // 2. Check metaAdId
      const foundByMetaAdId = mockAdsStore.find(
        (a) => a.metaAdId === id && a.userId === userId
      );
      if (foundByMetaAdId) return foundByMetaAdId;

      // 3. Check metaCampaignId
      return mockAdsStore.find(
        (a) => a.metaCampaignId === id && a.userId === userId
      );
    },
    updateMetaAdStatus: async (id: string, userId: string, status: string) => {
      const ad = mockAdsStore.find(
        (a) =>
          (a.id === id || a.metaAdId === id || a.metaCampaignId === id) &&
          a.userId === userId
      );
      if (ad) {
        ad.status = status;
        ad.updatedAt = new Date();
        return { ...ad };
      }
      return undefined;
    },
    updateMetaCampaignStatus: async (
      campaignId: string,
      userId: string,
      status: string
    ) => {
      const updated: any[] = [];
      for (const ad of mockAdsStore) {
        if (ad.metaCampaignId === campaignId && ad.userId === userId) {
          ad.status = status;
          ad.updatedAt = new Date();
          updated.push({ ...ad });
        }
      }
      return updated;
    },
    updateMetaAdInsights: async (id: string, insights: any) => {
      const ad = mockAdsStore.find((a) => a.id === id || a.metaAdId === id);
      if (ad) {
        ad.cachedInsights = insights;
        ad.updatedAt = new Date();
        return { ...ad };
      }
      return undefined;
    },
  };
});

// Mock ads orchestrator module
mock.module("@/lib/meta/ads-orchestrator", () => ({
  updateMarketingAdStatus: async (params: any) => {
    orchestratorCalls.push(params);
    return true;
  },
  fetchAdInsights: async (params: any) => {
    return {
      impressions: 1500,
      reach: 1200,
      spend: 25.5,
      conversationsStarted: 8,
      costPerConversation: 3.19,
      results: 8,
      costPerResult: 3.19,
      resultType: "WhatsApp Chats",
      lastSyncedAt: new Date().toISOString(),
    };
  },
}));

describe("Ads Status & Insights API Route Security and Error Handling", () => {
  beforeEach(() => {
    mockCurrentUser = {
      id: "user_test_business_123",
      username: "BizOwner",
      email: "owner@biz.com",
      role: "business",
    };
    mockBusinessCredentials = {
      id: "cred_test_123",
      userId: "user_test_business_123",
      adAccountId: "act_123456789",
      accessToken: "EAAB_test_access_token",
      metaAdsAccessToken: "EAAB_test_marketing_token",
      facebookPageId: "page_123",
    };
    mockAdsStore = [
      {
        id: "d3b07384-d113-43ef-a9ff-036bb2a00c63",
        userId: "user_test_business_123",
        metaCampaignId: "120239120931200001",
        metaAdSetId: "120239120931200002",
        metaAdId: "120239120931200003",
        name: "Summer Sale Campaign",
        status: "PAUSED",
        objective: "OUTCOME_ENGAGEMENT",
        dailyBudget: 2500,
        currency: "USD",
        headline: "Chat with us today!",
        cachedInsights: { impressions: 0, spend: 0 },
      },
    ];
    orchestratorCalls = [];
  });

  describe("PATCH /api/whatsapp/ads/[id]/status", () => {
    it("returns 401 JSON and never HTML redirect when session is unauthenticated", async () => {
      mockCurrentUser = null;

      const { PATCH } = await import(
        "@/app/api/whatsapp/ads/[id]/status/route"
      );
      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/ads/d3b07384-d113-43ef-a9ff-036bb2a00c63/status",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "ACTIVE" }),
        }
      );

      const res = await PATCH(req, {
        params: Promise.resolve({
          id: "d3b07384-d113-43ef-a9ff-036bb2a00c63",
        }),
      });

      expect(res.status).toBe(401);
      const contentType = res.headers.get("content-type") || "";
      expect(contentType).toContain("application/json");

      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.error).toBe("Unauthorized. Please log in.");
    });

    it("returns 403 JSON when an agent attempts to change campaign status", async () => {
      mockCurrentUser = {
        id: "agent_456",
        role: "agent",
        tenantUserId: "user_test_business_123",
      };

      const { PATCH } = await import(
        "@/app/api/whatsapp/ads/[id]/status/route"
      );
      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/ads/d3b07384-d113-43ef-a9ff-036bb2a00c63/status",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "ACTIVE" }),
        }
      );

      const res = await PATCH(req, {
        params: Promise.resolve({
          id: "d3b07384-d113-43ef-a9ff-036bb2a00c63",
        }),
      });

      expect(res.status).toBe(403);
      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.error).toContain("Forbidden");
    });

    it("successfully sets status to ACTIVE and syncs across Campaign, Ad Set, and Ad hierarchy", async () => {
      const { PATCH } = await import(
        "@/app/api/whatsapp/ads/[id]/status/route"
      );
      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/ads/d3b07384-d113-43ef-a9ff-036bb2a00c63/status",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "ACTIVE" }),
        }
      );

      const res = await PATCH(req, {
        params: Promise.resolve({
          id: "d3b07384-d113-43ef-a9ff-036bb2a00c63",
        }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.ad.status).toBe("ACTIVE");

      // Verify orchestrator was invoked with correct parameters
      expect(orchestratorCalls).toHaveLength(1);
      expect(orchestratorCalls[0]).toEqual({
        adId: "120239120931200003",
        campaignId: "120239120931200001",
        adSetId: "120239120931200002",
        accessToken: "EAAB_test_marketing_token",
        status: "ACTIVE",
      });

      // Verify database ad store was updated
      expect(mockAdsStore[0].status).toBe("ACTIVE");
    });

    it("successfully sets status to PAUSED and syncs across hierarchy", async () => {
      mockAdsStore[0].status = "ACTIVE";

      const { PATCH } = await import(
        "@/app/api/whatsapp/ads/[id]/status/route"
      );
      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/ads/d3b07384-d113-43ef-a9ff-036bb2a00c63/status",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "PAUSED" }),
        }
      );

      const res = await PATCH(req, {
        params: Promise.resolve({
          id: "d3b07384-d113-43ef-a9ff-036bb2a00c63",
        }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.ad.status).toBe("PAUSED");
      expect(mockAdsStore[0].status).toBe("PAUSED");
      expect(orchestratorCalls[0].status).toBe("PAUSED");
    });

    it("resolves ads by numeric Meta Ad ID without throwing invalid UUID errors", async () => {
      const { PATCH } = await import(
        "@/app/api/whatsapp/ads/[id]/status/route"
      );
      // Passing numeric metaAdId instead of UUID
      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/ads/120239120931200003/status",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "ACTIVE" }),
        }
      );

      const res = await PATCH(req, {
        params: Promise.resolve({ id: "120239120931200003" }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.ad.status).toBe("ACTIVE");
    });

    it("resolves ads by numeric Meta Campaign ID without throwing invalid UUID errors", async () => {
      const { PATCH } = await import(
        "@/app/api/whatsapp/ads/[id]/status/route"
      );
      // Passing numeric metaCampaignId
      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/ads/120239120931200001/status",
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "ACTIVE" }),
        }
      );

      const res = await PATCH(req, {
        params: Promise.resolve({ id: "120239120931200001" }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.ad.status).toBe("ACTIVE");
    });
  });

  describe("POST /api/whatsapp/ads/[id]/insights", () => {
    it("returns 401 JSON and never HTML redirect when session is unauthenticated", async () => {
      mockCurrentUser = null;

      const { POST } = await import(
        "@/app/api/whatsapp/ads/[id]/insights/route"
      );
      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/ads/d3b07384-d113-43ef-a9ff-036bb2a00c63/insights",
        { method: "POST" }
      );

      const res = await POST(req, {
        params: Promise.resolve({
          id: "d3b07384-d113-43ef-a9ff-036bb2a00c63",
        }),
      });

      expect(res.status).toBe(401);
      const contentType = res.headers.get("content-type") || "";
      expect(contentType).toContain("application/json");

      const body = await res.json();
      expect(body.success).toBe(false);
      expect(body.error).toBe("Unauthorized. Please log in.");
    });

    it("fetches fresh insights using effective token and updates DB record", async () => {
      const { POST } = await import(
        "@/app/api/whatsapp/ads/[id]/insights/route"
      );
      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/ads/d3b07384-d113-43ef-a9ff-036bb2a00c63/insights",
        { method: "POST" }
      );

      const res = await POST(req, {
        params: Promise.resolve({
          id: "d3b07384-d113-43ef-a9ff-036bb2a00c63",
        }),
      });

      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.success).toBe(true);
      expect(body.insights.conversationsStarted).toBe(8);
      expect(body.insights.results).toBe(8);
      expect(body.insights.costPerResult).toBe(3.19);
      expect(body.insights.resultType).toBe("WhatsApp Chats");
      expect(body.insights.spend).toBe(25.5);
    });
  });
});
