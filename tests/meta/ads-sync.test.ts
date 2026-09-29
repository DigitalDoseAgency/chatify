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
  });
});

