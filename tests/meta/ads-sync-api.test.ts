import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

// Current mock user state
let mockCurrentUser: any = {
  id: "test-biz-user-123",
  email: "marketing@company.com",
  role: "business",
};

// Current mock credentials state
let mockBusinessCredentials: any = {
  id: "cred-123",
  userId: "test-biz-user-123",
  wabaId: "waba-123",
  phoneNumberId: "phone-123",
  adAccountId: "act_99887766",
  accessToken: "EAAB_test_access_token",
  metaAdsAccessToken: "EAAB_test_marketing_token",
};

// Mock ads database store
let mockAdsDatabase: any[] = [];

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

// Mock business credentials queries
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

// Mock meta ads queries
mock.module("@/lib/db/queries/meta-ads", () => ({
  getMetaAdsByUserId: async (userId: string) => {
    return mockAdsDatabase.filter((ad) => ad.userId === userId);
  },
  bulkUpsertMetaAds: async (userId: string, records: any[]) => {
    let inserted = 0;
    let updated = 0;
    const resultList: any[] = [];

    for (const rec of records) {
      const idx = mockAdsDatabase.findIndex(
        (a) => a.metaAdId === rec.metaAdId
      );
      if (idx >= 0) {
        mockAdsDatabase[idx] = {
          ...mockAdsDatabase[idx],
          ...rec,
          updatedAt: new Date(),
        };
        updated++;
        resultList.push(mockAdsDatabase[idx]);
      } else {
        const newRecord = {
          id: `db_ad_${Date.now()}_${Math.random()}`,
          ...rec,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockAdsDatabase.push(newRecord);
        inserted++;
        resultList.push(newRecord);
      }
    }
    return { inserted, updated, ads: resultList };
  },
  pruneMetaAdsNotInList: async (userId: string, activeMetaAdIds: string[]) => {
    const initialLength = mockAdsDatabase.length;
    if (!activeMetaAdIds || activeMetaAdIds.length === 0) {
      mockAdsDatabase = mockAdsDatabase.filter((ad) => ad.userId !== userId);
    } else {
      mockAdsDatabase = mockAdsDatabase.filter(
        (ad) => ad.userId !== userId || activeMetaAdIds.includes(ad.metaAdId)
      );
    }
    return initialLength - mockAdsDatabase.length;
  },
}));

describe("Meta Ads Sync API Routes (Ticket 02)", () => {
  beforeEach(() => {
    mockCurrentUser = {
      id: "test-biz-user-123",
      email: "marketing@company.com",
      role: "business",
    };
    mockBusinessCredentials = {
      id: "cred-123",
      userId: "test-biz-user-123",
      wabaId: "waba-123",
      phoneNumberId: "phone-123",
      adAccountId: "act_99887766",
      accessToken: "EAAB_test_access_token",
      metaAdsAccessToken: "EAAB_test_marketing_token",
    };
    mockAdsDatabase = [];
  });

  describe("POST /api/whatsapp/ads/sync", () => {
    it("returns 401 Unauthorized when session is unauthenticated", async () => {
      mockCurrentUser = null;
      const { POST } = await import("@/app/api/whatsapp/ads/sync/route");

      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/sync", {
        method: "POST",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(401);
      expect(data.success).toBe(false);
      expect(data.error).toContain("Unauthorized");
    });

    it("returns 403 Forbidden when user is an agent", async () => {
      mockCurrentUser = {
        id: "agent-001",
        email: "agent@company.com",
        role: "agent",
      };
      const { POST } = await import("@/app/api/whatsapp/ads/sync/route");

      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/sync", {
        method: "POST",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(403);
      expect(data.success).toBe(false);
      expect(data.error).toContain("Forbidden");
    });

    it("returns 400 Bad Request when credentials are missing", async () => {
      mockBusinessCredentials = null;
      const { POST } = await import("@/app/api/whatsapp/ads/sync/route");

      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/sync", {
        method: "POST",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain("Business credentials not found");
    });

    it("returns 400 Bad Request when adAccountId is missing", async () => {
      mockBusinessCredentials.adAccountId = null;
      const { POST } = await import("@/app/api/whatsapp/ads/sync/route");

      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/sync", {
        method: "POST",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain("Meta Ad Account ID is missing");
    });

    it("returns 400 Bad Request when Meta Marketing API token is missing", async () => {
      mockBusinessCredentials.accessToken = "";
      mockBusinessCredentials.metaAdsAccessToken = "";
      const { POST } = await import("@/app/api/whatsapp/ads/sync/route");

      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/sync", {
        method: "POST",
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain("Meta Marketing API access token is missing");
    });

    it("synchronizes ads from Meta Marketing API and returns updated ads array", async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async () => {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "meta_ad_live_101",
                name: "Summer Sale 2026",
                status: "ACTIVE",
                campaign: {
                  id: "camp_live_101",
                  name: "Summer Campaign",
                  objective: "OUTCOME_ENGAGEMENT",
                  status: "ACTIVE",
                },
                adset: {
                  id: "adset_live_101",
                  name: "Targeting 25-45",
                  daily_budget: "2500",
                  destination_type: "WHATSAPP",
                },
                creative: {
                  id: "creative_live_101",
                  title: "Chat with Us for Summer Offers",
                  body: "Special 20% discount on all packages.",
                  image_url: "https://example.com/summer.png",
                },
                insights: {
                  data: [
                    {
                      impressions: "4200",
                      reach: "3800",
                      spend: "35.50",
                      actions: [
                        {
                          action_type:
                            "onsite_conversion.messaging_conversation_started_7d",
                          value: "15",
                        },
                      ],
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      try {
        const { POST } = await import("@/app/api/whatsapp/ads/sync/route");

        const req = new NextRequest(
          "http://localhost:3000/api/whatsapp/ads/sync",
          { method: "POST" }
        );

        const res = await POST(req);
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.syncedCount).toBe(1);
        expect(data.totalFound).toBe(1);
        expect(data.ads).toHaveLength(1);
        expect(data.ads[0].metaAdId).toBe("meta_ad_live_101");
        expect(data.ads[0].headline).toBe("Chat with Us for Summer Offers");
        expect(data.ads[0].cachedInsights.conversationsStarted).toBe(15);
        expect(data.ads[0].cachedInsights.results).toBe(15);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("prunes local ads that were deleted on Meta so local state reconciles to exactly 1 campaign when 1 was removed", async () => {
      // Pre-populate DB with 2 ads: one live on Meta and one that was deleted on Meta
      mockAdsDatabase = [
        {
          id: "db_ad_stale_1",
          userId: "test-biz-user-123",
          metaCampaignId: "camp_stale_1",
          metaAdId: "meta_stale_deleted_ad",
          name: "Old Deleted Campaign",
          status: "PAUSED",
        },
        {
          id: "db_ad_live_1",
          userId: "test-biz-user-123",
          metaCampaignId: "camp_live_1",
          metaAdId: "meta_ad_live_1",
          name: "Current Active Campaign",
          status: "ACTIVE",
        },
      ];

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async () => {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "meta_ad_live_1",
                name: "Current Active Campaign",
                status: "ACTIVE",
                campaign: {
                  id: "camp_live_1",
                  name: "Current Active Campaign",
                  objective: "OUTCOME_ENGAGEMENT",
                },
                adset: {
                  id: "adset_live_1",
                  daily_budget: "2000",
                },
                creative: {
                  id: "creative_live_1",
                  title: "Current Active Offer",
                },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      try {
        const { POST } = await import("@/app/api/whatsapp/ads/sync/route");
        const req = new NextRequest(
          "http://localhost:3000/api/whatsapp/ads/sync",
          { method: "POST" }
        );

        const res = await POST(req);
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.syncedCount).toBe(1);
        expect(data.prunedCount).toBe(1);
        // The database now has exactly 1 ad matching Meta Ads Manager, NOT 2!
        expect(data.ads).toHaveLength(1);
        expect(data.ads[0].metaAdId).toBe("meta_ad_live_1");
        expect(data.ads[0].name).toBe("Current Active Campaign");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("translates Meta API error and returns 400 with user-friendly message", async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async () => {
        return new Response(
          JSON.stringify({
            error: {
              code: 190,
              message: "Error validating access token: Session has expired.",
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      try {
        const { POST } = await import("@/app/api/whatsapp/ads/sync/route");

        const req = new NextRequest(
          "http://localhost:3000/api/whatsapp/ads/sync",
          { method: "POST" }
        );

        const res = await POST(req);
        const data = await res.json();

        expect(res.status).toBe(400);
        expect(data.success).toBe(false);
        expect(data.error).toContain("expired or was revoked");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe("GET /api/whatsapp/ads", () => {
    it("returns 401 Unauthorized when session is unauthenticated", async () => {
      mockCurrentUser = null;
      const { GET } = await import("@/app/api/whatsapp/ads/route");

      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads");
      const res = await GET(req);
      const data = await res.json();

      expect(res.status).toBe(401);
      expect(data.success).toBe(false);
    });

    it("returns 403 Forbidden when user is an agent", async () => {
      mockCurrentUser = {
        id: "agent-002",
        email: "agent2@company.com",
        role: "agent",
      };
      const { GET } = await import("@/app/api/whatsapp/ads/route");

      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads");
      const res = await GET(req);
      const data = await res.json();

      expect(res.status).toBe(403);
      expect(data.success).toBe(false);
    });

    it("returns cached ads when sync is not requested", async () => {
      mockAdsDatabase = [
        {
          id: "db-1",
          userId: "test-biz-user-123",
          metaAdId: "meta_1",
          name: "Cached Ad 1",
          status: "ACTIVE",
        },
      ];

      const { GET } = await import("@/app/api/whatsapp/ads/route");
      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads");
      const res = await GET(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.ads).toHaveLength(1);
      expect(data.ads[0].name).toBe("Cached Ad 1");
    });

    it("performs live sync when ?sync=true is requested", async () => {
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async () => {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "meta_synced_on_load",
                name: "Synced on Page Load",
                status: "ACTIVE",
                campaign: { id: "camp_on_load" },
                adset: { id: "adset_on_load", daily_budget: "1000" },
                creative: { id: "creative_on_load", title: "Instant Offer" },
              },
            ],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      try {
        const { GET } = await import("@/app/api/whatsapp/ads/route");
        const req = new NextRequest(
          "http://localhost:3000/api/whatsapp/ads?sync=true"
        );
        const res = await GET(req);
        const data = await res.json();

        expect(res.status).toBe(200);
        expect(data.success).toBe(true);
        expect(data.ads).toHaveLength(1);
        expect(data.ads[0].name).toBe("Synced on Page Load");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe("POST /api/whatsapp/ads CTA validation", () => {
    beforeEach(() => {
      mockCurrentUser = {
        id: "test-biz-user-123",
        email: "marketing@company.com",
        role: "business",
      };
      mockBusinessCredentials = {
        id: "cred-123",
        userId: "test-biz-user-123",
        wabaId: "waba-123",
        phoneNumberId: "phone-123",
        adAccountId: "act_99887766",
        facebookPageId: "page_123456",
        accessToken: "EAAB_test_access_token",
        metaAdsAccessToken: "EAAB_test_marketing_token",
      };
    });

    it("rejects invalid ctaType string with 400", async () => {
      const { POST } = await import("@/app/api/whatsapp/ads/route");

      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignName: "Test Campaign",
          headline: "Test Headline",
          primaryText: "Test Primary Text",
          ctaType: "INVALID_CTA_TYPE",
          welcomeMessage: { greetingText: "Hello there" },
        }),
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain('Invalid call to action type "INVALID_CTA_TYPE"');
    });

    it("rejects WHATSAPP_MESSAGE on WEBSITE_TO_WHATSAPP modality with 400", async () => {
      const { POST } = await import("@/app/api/whatsapp/ads/route");

      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          campaignName: "Test Web Campaign",
          headline: "Test Headline",
          primaryText: "Test Primary Text",
          conversionModality: "WEBSITE_TO_WHATSAPP",
          websiteUrl: "https://mybusiness.com",
          ctaType: "WHATSAPP_MESSAGE",
        }),
      });

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain("cannot be used with Website-to-WhatsApp");
    });
  });
});

