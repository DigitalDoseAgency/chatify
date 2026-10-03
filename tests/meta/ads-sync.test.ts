import { describe, it, expect, mock, beforeEach } from "bun:test";
import {
  parseMetaAdToRecord,
  extractInsightsData,
  fetchAccountAdsFromMeta,
} from "@/lib/meta/ads-orchestrator";

describe("Meta Ads Ingestion & In-Memory Mapper (Ticket 01)", () => {
  const dummyUserId = "11111111-2222-3333-4444-555555555555";

  describe("extractInsightsData", () => {
    it("parses valid insights actions and costs", () => {
      const insightsData = {
        impressions: "12500",
        reach: "9800",
        spend: "55.75",
        cpc: "0.55",
        cpm: "4.46",
        ctr: "2.5",
        actions: [
          {
            action_type: "onsite_conversion.messaging_conversation_started_7d",
            value: "22",
          },
          { action_type: "link_click", value: "101" },
        ],
        cost_per_action_type: [
          {
            action_type: "onsite_conversion.messaging_conversation_started_7d",
            value: "2.53",
          },
        ],
      };

      const result = extractInsightsData(insightsData);
      expect(result.impressions).toBe(12500);
      expect(result.reach).toBe(9800);
      expect(result.spend).toBe(55.75);
      expect(result.cpc).toBe(0.55);
      expect(result.cpm).toBe(4.46);
      expect(result.ctr).toBe(2.5);
      expect(result.conversationsStarted).toBe(22);
      expect(result.costPerConversation).toBe(2.53);
      expect(typeof result.lastSyncedAt).toBe("string");
    });

    it("handles empty or missing insights safely with zero defaults", () => {
      const result = extractInsightsData(undefined);
      expect(result.impressions).toBe(0);
      expect(result.reach).toBe(0);
      expect(result.spend).toBe(0);
      expect(result.conversationsStarted).toBe(0);
      expect(result.costPerConversation).toBe(0);
    });

    it("supports contact action as fallback for conversations started", () => {
      const insightsData = {
        impressions: "1000",
        spend: "10.00",
        actions: [{ action_type: "contact", value: "5" }],
      };
      const result = extractInsightsData(insightsData);
      expect(result.conversationsStarted).toBe(5);
      expect(result.results).toBe(5);
    });

    it("parses onsite_conversion.total_messaging_connection and total_messaging_connection", () => {
      const insightsData = {
        impressions: "5000",
        spend: "40.00",
        actions: [
          { action_type: "onsite_conversion.total_messaging_connection", value: "18" },
        ],
        cost_per_action_type: [
          { action_type: "onsite_conversion.total_messaging_connection", value: "2.22" },
        ],
      };
      const result = extractInsightsData(insightsData, "CONVERSATIONS");
      expect(result.conversationsStarted).toBe(18);
      expect(result.results).toBe(18);
      expect(result.resultType).toBe("Messaging Connections");
      expect(result.costPerResult).toBe(2.22);
      expect(result.costPerConversation).toBe(2.22);
    });

    it("maps LINK_CLICKS optimization goal to link_click results", () => {
      const insightsData = {
        impressions: "8000",
        spend: "30.00",
        actions: [
          { action_type: "link_click", value: "65" },
        ],
      };
      const result = extractInsightsData(insightsData, "LINK_CLICKS");
      expect(result.results).toBe(65);
      expect(result.resultType).toBe("Link Clicks");
      // Fallback cost calculation: 30 / 65 = 0.46
      expect(result.costPerResult).toBe(0.46);
    });

    it("maps LEAD_GENERATION optimization goal to lead results", () => {
      const insightsData = {
        impressions: "12000",
        spend: "150.00",
        actions: [
          { action_type: "lead", value: "12" },
        ],
        cost_per_action_type: [
          { action_type: "lead", value: "12.50" },
        ],
      };
      const result = extractInsightsData(insightsData, "LEAD_GENERATION");
      expect(result.results).toBe(12);
      expect(result.resultType).toBe("Leads");
      expect(result.costPerResult).toBe(12.50);
    });

    it("computes costPerResult fallback from spend / results when cost_per_action_type is missing", () => {
      const insightsData = {
        impressions: "2000",
        spend: "50.00",
        actions: [
          { action_type: "onsite_conversion.messaging_conversation_started_7d", value: "10" },
        ],
        cost_per_action_type: [],
      };
      const result = extractInsightsData(insightsData);
      expect(result.results).toBe(10);
      expect(result.conversationsStarted).toBe(10);
      expect(result.costPerResult).toBe(5.00);
      expect(result.costPerConversation).toBe(5.00);
    });

    it("parses extended telemetry metrics (clicks, inline link clicks, frequency, rankings)", () => {
      const insightsData = {
        impressions: "15000",
        reach: "12000",
        spend: "120.00",
        clicks: "450",
        inline_link_clicks: "320",
        cost_per_inline_link_click: "0.38",
        frequency: "1.25",
        quality_ranking: "ABOVE_AVERAGE",
        engagement_rate_ranking: "AVERAGE",
        conversion_rate_ranking: "BELOW_AVERAGE_35",
      };

      const result = extractInsightsData(insightsData);
      expect(result.clicks).toBe(450);
      expect(result.inlineLinkClicks).toBe(320);
      expect(result.costPerInlineLinkClick).toBe(0.38);
      expect(result.frequency).toBe(1.25);
      expect(result.qualityRanking).toBe("ABOVE_AVERAGE");
      expect(result.engagementRateRanking).toBe("AVERAGE");
      expect(result.conversionRateRanking).toBe("BELOW_AVERAGE_35");
    });
  });

  describe("parseMetaAdToRecord", () => {
    it("correctly maps standard Meta Graph API ad object", () => {
      const rawAd = {
        id: "238510987654321",
        name: "Holiday Promo Ad",
        status: "ACTIVE",
        effective_status: "ACTIVE",
        campaign: {
          id: "238510987650001",
          name: "Holiday Campaign",
          objective: "OUTCOME_ENGAGEMENT",
          status: "ACTIVE",
        },
        adset: {
          id: "238510987651111",
          name: "Holiday Ad Set",
          daily_budget: "3000",
          destination_type: "WHATSAPP",
          optimization_goal: "CONVERSATIONS",
        },
        creative: {
          id: "238510987652222",
          name: "Holiday Creative",
          title: "Get 30% Off on WhatsApp",
          body: "Click below to talk directly with our sales team.",
          image_url: "https://example.com/banner.jpg",
          image_hash: "hash123456",
          page_welcome_message: JSON.stringify({
            type: "VISUAL_EDITOR",
            version: 2,
            text_format: {
              customer_action_type: "autofill_message",
              message: {
                text: "Hello! Welcome to our store.",
                autofill_message: { content: "I want the 30% discount!" },
              },
            },
          }),
        },
        insights: {
          data: [
            {
              impressions: "5000",
              spend: "25.00",
              actions: [
                {
                  action_type:
                    "onsite_conversion.messaging_conversation_started_7d",
                  value: "10",
                },
              ],
            },
          ],
        },
      };

      const record = parseMetaAdToRecord(dummyUserId, rawAd, "USD");

      expect(record.userId).toBe(dummyUserId);
      expect(record.metaAdId).toBe("238510987654321");
      expect(record.metaCampaignId).toBe("238510987650001");
      expect(record.metaAdSetId).toBe("238510987651111");
      expect(record.metaCreativeId).toBe("238510987652222");
      expect(record.name).toBe("Holiday Promo Ad");
      expect(record.objective).toBe("OUTCOME_ENGAGEMENT");
      expect(record.status).toBe("ACTIVE");
      expect(record.dailyBudget).toBe(3000);
      expect(record.currency).toBe("USD");
      expect(record.headline).toBe("Get 30% Off on WhatsApp");
      expect(record.primaryText).toBe(
        "Click below to talk directly with our sales team."
      );
      expect(record.mediaUrl).toBe("https://example.com/banner.jpg");
      expect(record.imageHash).toBe("hash123456");
      expect(record.welcomeMessageType).toBe("autofill");
      expect(record.cachedInsights?.impressions).toBe(5000);
      expect(record.cachedInsights?.conversationsStarted).toBe(10);
    });

    it("falls back to object_story_spec.link_data for Ads Manager native ads", () => {
      const rawAd = {
        id: "238599999999",
        name: "Ads Manager Created Ad",
        status: "PAUSED",
        campaign: { id: "camp_1", objective: "OUTCOME_LEADS" },
        adset: { id: "adset_1", daily_budget: "1500" },
        creative: {
          id: "creative_1",
          object_story_spec: {
            link_data: {
              name: "Story Spec Headline",
              message: "Story Spec Primary Text",
              picture: "https://example.com/story-picture.jpg",
            },
          },
        },
      };

      const record = parseMetaAdToRecord(dummyUserId, rawAd);

      expect(record.headline).toBe("Story Spec Headline");
      expect(record.primaryText).toBe("Story Spec Primary Text");
      expect(record.mediaUrl).toBe("https://example.com/story-picture.jpg");
      expect(record.dailyBudget).toBe(1500);
    });

    it("detects ice_breakers welcomeMessageType correctly", () => {
      const rawAd = {
        id: "238511111111",
        name: "Icebreaker Ad",
        creative: {
          id: "creative_ib",
          page_welcome_message: JSON.stringify({
            text_format: {
              customer_action_type: "ice_breakers",
              message: {
                text: "Choose an option below:",
                ice_breakers: [{ title: "Option 1" }, { title: "Option 2" }],
              },
            },
          }),
        },
      };

      const record = parseMetaAdToRecord(dummyUserId, rawAd);
      expect(record.welcomeMessageType).toBe("ice_breakers");
    });

    it("extracts expanded ad details (preview link, review feedback, issues, targeting, video mediaType)", () => {
      const rawAd = {
        id: "ad_expanded_1",
        name: "Expanded Ad Details",
        status: "ACTIVE",
        effective_status: "ACTIVE",
        preview_shareable_link: "https://fb.me/preview_123",
        issues_info: [
          {
            error_code: 1885006,
            error_message: "Ad text exceeds standard length recommended for mobile viewports.",
            error_summary: "Mobile copy truncation",
            error_type: "WARNING",
          },
        ],
        ad_review_feedback: {
          global: { policy: "Passed standard review" },
        },
        campaign: {
          id: "camp_exp",
          name: "Campaign Exp",
          objective: "OUTCOME_ENGAGEMENT",
          buying_type: "AUCTION",
        },
        adset: {
          id: "adset_exp",
          targeting: {
            age_min: 21,
            age_max: 55,
            genders: [1, 2],
            geo_locations: { countries: ["IN"] },
          },
          promoted_object: {
            whatsapp_phone_number: "+919876543210",
          },
        },
        creative: {
          id: "creative_exp",
          video_id: "video_999",
          thumbnail_url: "https://example.com/video-thumb.jpg",
          call_to_action_type: "WHATSAPP_MESSAGE",
        },
      };

      const record = parseMetaAdToRecord(dummyUserId, rawAd);
      expect(record.mediaType).toBe("video");
      expect(record.mediaUrl).toBe("https://example.com/video-thumb.jpg");
      expect(record.cachedInsights?.previewShareableLink).toBe("https://fb.me/preview_123");
      expect(record.cachedInsights?.issuesInfo).toHaveLength(1);
      expect(record.cachedInsights?.issuesInfo?.[0].error_type).toBe("WARNING");
      expect(record.cachedInsights?.adReviewFeedback).toBeDefined();
      expect(record.cachedInsights?.targeting?.age_min).toBe(21);
      expect(record.cachedInsights?.targeting?.geo_locations?.countries).toEqual(["IN"]);
    });
  });

  describe("fetchAccountAdsFromMeta", () => {
    it("handles cursor-based pagination and terminates when paging.next is null", async () => {
      const originalFetch = globalThis.fetch;
      let requestCount = 0;

      globalThis.fetch = (async (url: any) => {
        requestCount++;
        const urlStr = String(url);

        if (requestCount === 1) {
          return new Response(
            JSON.stringify({
              data: [
                {
                  id: "ad_page1_1",
                  name: "Ad Page 1",
                  status: "ACTIVE",
                },
              ],
              paging: {
                next: "https://graph.facebook.com/v26.0/act_12345/ads?after=cursor_page_2",
                cursors: { after: "cursor_page_2" },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        } else {
          return new Response(
            JSON.stringify({
              data: [
                {
                  id: "ad_page2_1",
                  name: "Ad Page 2",
                  status: "PAUSED",
                },
              ],
              paging: {
                cursors: { after: "cursor_end" },
              },
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        }
      }) as any;

      try {
        const ads = await fetchAccountAdsFromMeta({
          adAccountId: "act_12345",
          accessToken: "EAAB_test_token",
        });

        expect(requestCount).toBe(2);
        expect(ads).toHaveLength(2);
        expect(ads[0].id).toBe("ad_page1_1");
        expect(ads[1].id).toBe("ad_page2_1");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("translates code 190 expired token into actionable message", async () => {
      const originalFetch = globalThis.fetch;

      globalThis.fetch = (async () => {
        return new Response(
          JSON.stringify({
            error: {
              message: "Error validating access token: Session has expired.",
              type: "OAuthException",
              code: 190,
              error_subcode: 463,
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      try {
        await expect(
          fetchAccountAdsFromMeta({
            adAccountId: "act_12345",
            accessToken: "expired_token",
          })
        ).rejects.toThrow("Your Meta access token has expired or was revoked");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("translates code 100 subcode 33 permission denied into actionable message", async () => {
      const originalFetch = globalThis.fetch;

      globalThis.fetch = (async () => {
        return new Response(
          JSON.stringify({
            error: {
              message: "Unsupported get request. Object with ID 'act_12345' does not exist or missing permissions.",
              type: "GraphMethodException",
              code: 100,
              error_subcode: 33,
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      try {
        await expect(
          fetchAccountAdsFromMeta({
            adAccountId: "act_12345",
            accessToken: "token_without_ads_read",
          })
        ).rejects.toThrow("Meta Ad Account access denied (Code 100, Subcode 33)");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
    it("constructs API request URL cleanly without any filtering parameter in the query string", async () => {
      const originalFetch = globalThis.fetch;
      let requestedUrl = "";

      globalThis.fetch = (async (url: any) => {
        requestedUrl = String(url);
        return new Response(
          JSON.stringify({
            data: [],
            paging: {},
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      try {
        await fetchAccountAdsFromMeta({
          adAccountId: "act_12345",
          accessToken: "EAAB_test_token",
        });

        expect(requestedUrl).toContain("/v26.0/act_12345/ads?");
        expect(requestedUrl).toContain("fields=");
        expect(requestedUrl).not.toContain("filtering=");
        expect(requestedUrl).not.toContain("&filtering");

        // Verify expanded fields are requested
        expect(requestedUrl).toContain("preview_shareable_link");
        expect(requestedUrl).toContain("issues_info");
        expect(requestedUrl).toContain("ad_review_feedback");
        expect(requestedUrl).toContain("recommendations");
        expect(requestedUrl).toContain("tracking_specs");
        expect(requestedUrl).toContain("targeting");
        expect(requestedUrl).toContain("promoted_object");
        expect(requestedUrl).toContain("call_to_action_type");
        expect(requestedUrl).toContain("asset_feed_spec");
        expect(requestedUrl).toContain("inline_link_clicks");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("filters ads in-memory by statusFilter from ad details", async () => {
      const originalFetch = globalThis.fetch;

      globalThis.fetch = (async () => {
        return new Response(
          JSON.stringify({
            data: [
              { id: "ad_1", name: "Active Ad", effective_status: "ACTIVE" },
              { id: "ad_2", name: "Paused Ad", effective_status: "PAUSED" },
              { id: "ad_3", name: "Review Ad", effective_status: "PENDING_REVIEW" },
              { id: "ad_4", name: "Archived Ad", effective_status: "ARCHIVED" },
            ],
            paging: {},
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      try {
        const activeOnly = await fetchAccountAdsFromMeta({
          adAccountId: "act_12345",
          accessToken: "EAAB_test_token",
          statusFilter: ["ACTIVE"],
        });
        expect(activeOnly).toHaveLength(1);
        expect(activeOnly[0].id).toBe("ad_1");

        const activeAndPaused = await fetchAccountAdsFromMeta({
          adAccountId: "act_12345",
          accessToken: "EAAB_test_token",
          statusFilter: ["ACTIVE", "PAUSED"],
        });
        expect(activeAndPaused).toHaveLength(2);
        expect(activeAndPaused.map((a) => a.id)).toEqual(["ad_1", "ad_2"]);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("filters Click-to-WhatsApp ads in-memory across destination, welcome message, CTA, and phone number", async () => {
      const originalFetch = globalThis.fetch;

      globalThis.fetch = (async () => {
        return new Response(
          JSON.stringify({
            data: [
              {
                id: "wa_dest",
                name: "WhatsApp Dest Ad",
                adset: { destination_type: "WHATSAPP" },
              },
              {
                id: "wa_welcome",
                name: "Welcome Msg Ad",
                creative: { page_welcome_message: JSON.stringify({ greeting: "Hi" }) },
              },
              {
                id: "wa_cta",
                name: "CTA Ad",
                creative: { call_to_action_type: "WHATSAPP_MESSAGE" },
              },
              {
                id: "wa_chat_cta",
                name: "Chat With Us CTA Ad",
                creative: {
                  object_story_spec: {
                    link_data: { call_to_action: { type: "CHAT_WITH_US" } },
                  },
                },
              },
              {
                id: "wa_phone",
                name: "Promoted Phone Ad",
                adset: { promoted_object: { whatsapp_phone_number: "+1234567890" } },
              },
              {
                id: "non_wa",
                name: "Generic Website Ad",
                adset: { destination_type: "WEBSITE" },
                creative: { call_to_action_type: "LEARN_MORE" },
              },
            ],
            paging: {},
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      try {
        const ctwaAds = await fetchAccountAdsFromMeta({
          adAccountId: "act_12345",
          accessToken: "EAAB_test_token",
          onlyWhatsApp: true,
        });

        expect(ctwaAds).toHaveLength(5);
        expect(ctwaAds.map((a) => a.id)).toEqual([
          "wa_dest",
          "wa_welcome",
          "wa_cta",
          "wa_chat_cta",
          "wa_phone",
        ]);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});


