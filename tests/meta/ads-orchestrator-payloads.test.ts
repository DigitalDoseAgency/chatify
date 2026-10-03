import { describe, it, expect, mock } from "bun:test";
import {
  formatPageWelcomeMessage,
  normalizeAdAccountId,
  normalizePhoneNumber,
  resolveAdSetOptimizationSettings,
  translateMetaApiError,
  updateMarketingAdStatus,
  type WelcomeMessageConfig,
  type MetaCallToActionType,
  isValidCallToActionType,
  getDefaultCallToAction,
  validateCallToActionCompatibility,
  getCallToActionLabel,
  getSupportedCallToActions,
  VALID_META_CTA_TYPES,
} from "@/lib/meta/ads-orchestrator";

describe("Meta Ads Orchestrator & Payloads (Unit Tests)", () => {
  describe("normalizeAdAccountId", () => {
    it("ensures 'act_' prefix on account ID", () => {
      expect(normalizeAdAccountId("12345678")).toBe("act_12345678");
      expect(normalizeAdAccountId("act_12345678")).toBe("act_12345678");
      expect(normalizeAdAccountId("  99887766  ")).toBe("act_99887766");
    });
  });

  describe("normalizePhoneNumber", () => {
    it("strips all non-digit characters", () => {
      expect(normalizePhoneNumber("+1 (555) 019-2834")).toBe("15550192834");
      expect(normalizePhoneNumber("91-98765-43210")).toBe("919876543210");
    });
  });

  describe("formatPageWelcomeMessage", () => {
    it("formats autofill welcome message into strict VISUAL_EDITOR v2 JSON", () => {
      const config: WelcomeMessageConfig = {
        type: "autofill",
        greetingText: "Welcome to our store! How can we help?",
        autofillContent: "Hi! I am interested in your services.",
      };

      const jsonString = formatPageWelcomeMessage(config);
      const parsed = JSON.parse(jsonString);

      expect(parsed.type).toBe("VISUAL_EDITOR");
      expect(parsed.version).toBe(2);
      expect(parsed.landing_screen_type).toBe("welcome_message");
      expect(parsed.media_type).toBe("text");
      expect(parsed.text_format.customer_action_type).toBe("autofill_message");
      expect(parsed.text_format.message.text).toBe("Welcome to our store! How can we help?");
      expect(parsed.text_format.message.autofill_message.content).toBe("Hi! I am interested in your services.");
    });

    it("formats icebreakers welcome message into strict VISUAL_EDITOR v2 JSON", () => {
      const config: WelcomeMessageConfig = {
        type: "ice_breakers",
        greetingText: "Hi! Choose an option below:",
        icebreakers: [
          { title: "View Products", response: "Show me your product catalog" },
          { title: "Book a Call", response: "I want to book an appointment" },
        ],
      };

      const jsonString = formatPageWelcomeMessage(config);
      const parsed = JSON.parse(jsonString);

      expect(parsed.type).toBe("VISUAL_EDITOR");
      expect(parsed.text_format.customer_action_type).toBe("ice_breakers");
      expect(parsed.text_format.message.ice_breakers).toHaveLength(2);
      expect(parsed.text_format.message.ice_breakers[0].title).toBe("View Products");
      expect(parsed.text_format.message.ice_breakers[0].response).toBe("Show me your product catalog");
    });

    it("throws error if greeting text is empty or exceeds 300 chars", () => {
      expect(() =>
        formatPageWelcomeMessage({
          type: "autofill",
          greetingText: "",
          autofillContent: "Hello",
        })
      ).toThrow("Greeting text cannot be empty");

      expect(() =>
        formatPageWelcomeMessage({
          type: "autofill",
          greetingText: "a".repeat(301),
          autofillContent: "Hello",
        })
      ).toThrow("exceeds maximum length of 300 characters");
    });

    it("throws error if more than 4 icebreakers are provided", () => {
      expect(() =>
        formatPageWelcomeMessage({
          type: "ice_breakers",
          greetingText: "Hi",
          icebreakers: [
            { title: "1" },
            { title: "2" },
            { title: "3" },
            { title: "4" },
            { title: "5" },
          ],
        })
      ).toThrow("Maximum of 4 icebreakers allowed");
    });
  });

  describe("createMarketingAdSet payload structure", () => {
    it("uses advantage_audience: 0 when custom ageMax < 65 is provided to preserve user age ceiling", async () => {
      let capturedUrl = "";
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (url: any, init?: any) => {
        capturedUrl = String(url);
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "adset_mock_123" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdSet } = await import("@/lib/meta/ads-orchestrator");

        const adSetId = await createMarketingAdSet({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          campaignId: "campaign_123",
          name: "Test Ad Set",
          dailyBudget: 2000,
          pageId: "page_987654",
          targeting: {
            countries: ["US", "CA"],
            ageMin: 21,
            ageMax: 55,
          },
        });

        expect(adSetId).toBe("adset_mock_123");
        expect(capturedUrl).toContain("/act_12345678/adsets");
        expect(capturedBody).toBeDefined();
        expect(capturedBody.promoted_object).toEqual({ page_id: "page_987654" });
        expect(capturedBody.destination_type).toBe("WHATSAPP");
        expect(capturedBody.bid_strategy).toBe("LOWEST_COST_WITHOUT_CAP");
        expect(capturedBody.targeting).toBeDefined();
        // Since ageMax is 55 (< 65), advantage_audience is set to 0 to prevent Meta subcode 1870189 error
        expect(capturedBody.targeting.targeting_automation).toEqual({
          advantage_audience: 0,
        });
        expect(capturedBody.targeting.age_min).toBe(21);
        expect(capturedBody.targeting.age_max).toBe(55);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("uses advantage_audience: 1 and age_max: 65 when ageMax is 65", async () => {
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "adset_mock_456" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdSet } = await import("@/lib/meta/ads-orchestrator");

        await createMarketingAdSet({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          campaignId: "campaign_123",
          name: "Full Spectrum Ad Set",
          dailyBudget: 1500,
          pageId: "page_987654",
          targeting: {
            ageMin: 18,
            ageMax: 65,
          },
        });

        expect(capturedBody.targeting.targeting_automation).toEqual({
          advantage_audience: 1,
        });
        expect(capturedBody.targeting.age_max).toBe(65);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("clamps age_max to 65 if advantage_audience: 1 is explicitly forced with ageMax < 65", async () => {
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "adset_mock_789" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdSet } = await import("@/lib/meta/ads-orchestrator");

        await createMarketingAdSet({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          campaignId: "campaign_123",
          name: "Forced Advantage Ad Set",
          dailyBudget: 1500,
          pageId: "page_987654",
          targeting: {
            ageMin: 25,
            ageMax: 45,
            advantageAudience: 1,
          },
        });

        expect(capturedBody.targeting.targeting_automation).toEqual({
          advantage_audience: 1,
        });
        expect(capturedBody.targeting.age_max).toBe(65);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("correctly compiles user-controlled manual placements, positions, and device platforms", async () => {
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "adset_mock_manual_placements" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdSet } = await import("@/lib/meta/ads-orchestrator");

        await createMarketingAdSet({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          campaignId: "campaign_123",
          name: "Custom Manual Placements Ad Set",
          dailyBudget: 3000,
          pageId: "page_987654",
          targeting: {
            placementType: "MANUAL",
            publisherPlatforms: ["facebook", "instagram"],
            facebookPositions: ["feed", "story", "facebook_reels"],
            instagramPositions: ["stream", "reels", "explore"],
            devicePlatforms: ["mobile"],
            ageMin: 25,
            ageMax: 45,
            advantageAudience: 0,
          },
        });

        expect(capturedBody.targeting.publisher_platforms).toEqual(["facebook", "instagram"]);
        expect(capturedBody.targeting.facebook_positions).toEqual(["feed", "story", "facebook_reels"]);
        // Deprecated "explore" is automatically mapped and sanitized to "explore_home"
        expect(capturedBody.targeting.instagram_positions).toEqual(["stream", "reels", "explore_home"]);
        expect(capturedBody.targeting.messenger_positions).toBeUndefined();
        expect(capturedBody.targeting.device_platforms).toEqual(["mobile"]);
        expect(capturedBody.targeting.targeting_automation).toEqual({ advantage_audience: 0 });
        expect(capturedBody.targeting.age_min).toBe(25);
        expect(capturedBody.targeting.age_max).toBe(45);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("correctly compiles Advantage+ automatic placements with no position constraints", async () => {
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "adset_mock_auto_placements" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdSet } = await import("@/lib/meta/ads-orchestrator");

        await createMarketingAdSet({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          campaignId: "campaign_123",
          name: "Advantage Placements Ad Set",
          dailyBudget: 2500,
          pageId: "page_987654",
          targeting: {
            placementType: "AUTOMATIC",
            devicePlatforms: ["desktop"],
            ageMin: 18,
            ageMax: 65,
            advantageAudience: 1,
          },
        });

        expect(capturedBody.targeting.publisher_platforms).toEqual(["facebook", "instagram", "messenger"]);
        expect(capturedBody.targeting.facebook_positions).toBeUndefined();
        expect(capturedBody.targeting.instagram_positions).toBeUndefined();
        expect(capturedBody.targeting.messenger_positions).toBeUndefined();
        expect(capturedBody.targeting.device_platforms).toEqual(["desktop"]);
        expect(capturedBody.targeting.targeting_automation).toEqual({ advantage_audience: 1 });
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("honors custom optimization_goal, bid_strategy, and billing_event when supplied", async () => {
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "adset_mock_custom_bidding" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdSet } = await import("@/lib/meta/ads-orchestrator");

        await createMarketingAdSet({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          campaignId: "campaign_123",
          name: "Custom Bidding Ad Set",
          dailyBudget: 5000,
          pageId: "page_987654",
          optimizationGoal: "LEAD_GENERATION",
          bidStrategy: "COST_CAP",
          billingEvent: "LINK_CLICKS",
          targeting: {
            ageMin: 20,
            ageMax: 60,
            advantageAudience: 0,
          },
        });

        expect(capturedBody.optimization_goal).toBe("LEAD_GENERATION");
        expect(capturedBody.bid_strategy).toBe("COST_CAP");
        expect(capturedBody.billing_event).toBe("LINK_CLICKS");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("correctly compiles granular Instagram Reels only on Mobile only", async () => {
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "adset_mock_ig_reels" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdSet } = await import("@/lib/meta/ads-orchestrator");

        await createMarketingAdSet({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          campaignId: "campaign_123",
          name: "Instagram Reels Mobile Only Ad Set",
          dailyBudget: 2500,
          pageId: "page_987654",
          targeting: {
            placementType: "MANUAL",
            publisherPlatforms: ["instagram"],
            instagramPositions: ["reels"],
            devicePlatforms: ["mobile"],
            ageMin: 18,
            ageMax: 35,
            advantageAudience: 0,
          },
        });

        expect(capturedBody.targeting.publisher_platforms).toEqual(["instagram"]);
        expect(capturedBody.targeting.instagram_positions).toEqual(["reels"]);
        expect(capturedBody.targeting.facebook_positions).toBeUndefined();
        expect(capturedBody.targeting.messenger_positions).toBeUndefined();
        expect(capturedBody.targeting.device_platforms).toEqual(["mobile"]);
        expect(capturedBody.targeting.age_min).toBe(18);
        expect(capturedBody.targeting.age_max).toBe(35);
        expect(capturedBody.targeting.targeting_automation).toEqual({ advantage_audience: 0 });
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("configures destination_type: 'WEBSITE' and optimization_goal: 'LINK_CLICKS' when conversionModality is WEBSITE_TO_WHATSAPP", async () => {
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "adset_mock_website_to_wa" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdSet } = await import("@/lib/meta/ads-orchestrator");

        const adSetId = await createMarketingAdSet({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          campaignId: "campaign_traffic_123",
          name: "Website to WhatsApp Ad Set",
          dailyBudget: 2000,
          pageId: "page_987654",
          conversionModality: "WEBSITE_TO_WHATSAPP",
        });

        expect(adSetId).toBe("adset_mock_website_to_wa");
        expect(capturedBody.destination_type).toBe("WEBSITE");
        expect(capturedBody.optimization_goal).toBe("LINK_CLICKS");
        // For website destination without pixel, promoted_object is omitted
        expect(capturedBody.promoted_object).toBeUndefined();
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("ensures Instagram & Facebook Stories positions when conversionModality is WHATSAPP_STATUS with manual placements", async () => {
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "adset_mock_status" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdSet } = await import("@/lib/meta/ads-orchestrator");

        const adSetId = await createMarketingAdSet({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          campaignId: "campaign_status_123",
          name: "WhatsApp Status & Stories Ad Set",
          dailyBudget: 2000,
          pageId: "page_987654",
          conversionModality: "WHATSAPP_STATUS",
          targeting: {
            placementType: "MANUAL",
          },
        });

        expect(adSetId).toBe("adset_mock_status");
        expect(capturedBody.destination_type).toBe("WHATSAPP");
        expect(capturedBody.promoted_object).toEqual({ page_id: "page_987654" });
        expect(capturedBody.targeting.publisher_platforms).toContain("instagram");
        expect(capturedBody.targeting.publisher_platforms).toContain("facebook");
        expect(capturedBody.targeting.instagram_positions).toContain("story");
        expect(capturedBody.targeting.facebook_positions).toContain("story");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe("createMarketingCampaign ODAX objectives", () => {
    it("submits the correct ODAX objective for all 5 WhatsApp objectives", async () => {
      const objectives = [
        "OUTCOME_ENGAGEMENT",
        "OUTCOME_LEADS",
        "OUTCOME_SALES",
        "OUTCOME_TRAFFIC",
        "OUTCOME_AWARENESS",
      ] as const;

      const capturedObjectives: string[] = [];
      const originalFetch = globalThis.fetch;

      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          const body = JSON.parse(init.body);
          capturedObjectives.push(body.objective);
        }
        return new Response(JSON.stringify({ id: `campaign_${capturedObjectives.length}` }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingCampaign } = await import("@/lib/meta/ads-orchestrator");

        for (const obj of objectives) {
          await createMarketingCampaign({
            adAccountId: "act_12345678",
            accessToken: "test_token",
            name: `Campaign ${obj}`,
            objective: obj,
          });
        }

        expect(capturedObjectives).toEqual([
          "OUTCOME_ENGAGEMENT",
          "OUTCOME_LEADS",
          "OUTCOME_SALES",
          "OUTCOME_TRAFFIC",
          "OUTCOME_AWARENESS",
        ]);
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe("createMarketingAdCreative modalities & CTA", () => {
    it("configures website destination URL and LEARN_MORE CTA for WEBSITE_TO_WHATSAPP modality", async () => {
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "creative_mock_web" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdCreative } = await import("@/lib/meta/ads-orchestrator");

        await createMarketingAdCreative({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          name: "Website to WhatsApp Creative",
          pageId: "page_123",
          headline: "Chat on our Store",
          primaryText: "Visit our store and talk to sales",
          conversionModality: "WEBSITE_TO_WHATSAPP",
          websiteUrl: "https://myshop.com/catalog",
          ctaType: "LEARN_MORE",
        });

        expect(capturedBody).toBeDefined();
        const linkData = capturedBody.object_story_spec.link_data;
        expect(linkData.link).toBe("https://myshop.com/catalog");
        expect(linkData.call_to_action.type).toBe("LEARN_MORE");
        expect(linkData.call_to_action.value.link).toBe("https://myshop.com/catalog");
        expect(linkData.call_to_action.value.app_destination).toBeUndefined();
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("configures WHATSAPP_MESSAGE and app_destination: WHATSAPP for CLICK_TO_WHATSAPP modality", async () => {
      let capturedBody: any = null;

      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) {
          capturedBody = JSON.parse(init.body);
        }
        return new Response(JSON.stringify({ id: "creative_mock_ctwa" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdCreative } = await import("@/lib/meta/ads-orchestrator");

        await createMarketingAdCreative({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          name: "CTWA Creative",
          pageId: "page_123",
          whatsappPhoneNumber: "+1 (555) 123-4567",
          headline: "Chat With Us",
          primaryText: "Instant support on WhatsApp",
          conversionModality: "CLICK_TO_WHATSAPP",
          pageWelcomeMessage: JSON.stringify({ type: "VISUAL_EDITOR" }),
        });

        expect(capturedBody).toBeDefined();
        const linkData = capturedBody.object_story_spec.link_data;
        expect(linkData.link).toBe("https://wa.me/15551234567");
        expect(linkData.call_to_action.type).toBe("WHATSAPP_MESSAGE");
        expect(linkData.call_to_action.value.app_destination).toBe("WHATSAPP");
        expect(linkData.page_welcome_message).toBeDefined();
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it.each([
      ["ORDER_NOW", "ORDER_NOW"],
      ["SHOP_NOW", "SHOP_NOW"],
      ["GET_QUOTE", "GET_QUOTE"],
      ["BOOK_NOW", "BOOK_NOW"],
      ["CHAT_WITH_US", "CHAT_WITH_US"],
      ["CONTACT_US", "CONTACT_US"],
      ["SIGN_UP", "SIGN_UP"],
      ["APPLY_NOW", "APPLY_NOW"],
      ["NO_BUTTON", "NO_BUTTON"],
    ])("configures %s CTA with app_destination: WHATSAPP for Direct WhatsApp", async (ctaType, expectedType) => {
      let capturedBody: any = null;
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) capturedBody = JSON.parse(init.body);
        return new Response(JSON.stringify({ id: `creative_mock_${ctaType}` }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdCreative } = await import("@/lib/meta/ads-orchestrator");
        await createMarketingAdCreative({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          name: `CTWA ${ctaType} Creative`,
          pageId: "page_123",
          whatsappPhoneNumber: "+1 555 987 6543",
          headline: "Special Promo",
          primaryText: "Chat with us today",
          conversionModality: "CLICK_TO_WHATSAPP",
          ctaType: ctaType as any,
        });

        expect(capturedBody).toBeDefined();
        const linkData = capturedBody.object_story_spec.link_data;
        expect(linkData.call_to_action.type).toBe(expectedType);
        expect(linkData.call_to_action.value.app_destination).toBe("WHATSAPP");
        expect(linkData.call_to_action.value.link).toBe("https://wa.me/15559876543");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("defaults to WHATSAPP_MESSAGE when ctaType is not provided for Direct WhatsApp Engagement", async () => {
      let capturedBody: any = null;
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) capturedBody = JSON.parse(init.body);
        return new Response(JSON.stringify({ id: "creative_mock_default" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdCreative } = await import("@/lib/meta/ads-orchestrator");
        await createMarketingAdCreative({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          name: "Default Creative",
          pageId: "page_123",
          whatsappPhoneNumber: "+1 555 000 1111",
          headline: "Default Headline",
          primaryText: "Default text",
          conversionModality: "CLICK_TO_WHATSAPP",
          objective: "OUTCOME_ENGAGEMENT",
        });

        expect(capturedBody).toBeDefined();
        const linkData = capturedBody.object_story_spec.link_data;
        expect(linkData.call_to_action.type).toBe("WHATSAPP_MESSAGE");
        expect(linkData.call_to_action.value.app_destination).toBe("WHATSAPP");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("defaults to ORDER_NOW for OUTCOME_SALES objective when ctaType is not provided", async () => {
      let capturedBody: any = null;
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) capturedBody = JSON.parse(init.body);
        return new Response(JSON.stringify({ id: "creative_mock_sales_default" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdCreative } = await import("@/lib/meta/ads-orchestrator");
        await createMarketingAdCreative({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          name: "Sales Default Creative",
          pageId: "page_123",
          whatsappPhoneNumber: "+1 555 000 2222",
          headline: "Sales Headline",
          primaryText: "Order now via WhatsApp",
          conversionModality: "CLICK_TO_WHATSAPP",
          objective: "OUTCOME_SALES",
        });

        expect(capturedBody).toBeDefined();
        const linkData = capturedBody.object_story_spec.link_data;
        expect(linkData.call_to_action.type).toBe("ORDER_NOW");
        expect(linkData.call_to_action.value.app_destination).toBe("WHATSAPP");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("defaults to GET_QUOTE for OUTCOME_LEADS objective when ctaType is not provided", async () => {
      let capturedBody: any = null;
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) capturedBody = JSON.parse(init.body);
        return new Response(JSON.stringify({ id: "creative_mock_leads_default" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdCreative } = await import("@/lib/meta/ads-orchestrator");
        await createMarketingAdCreative({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          name: "Leads Default Creative",
          pageId: "page_123",
          whatsappPhoneNumber: "+1 555 000 3333",
          headline: "Leads Headline",
          primaryText: "Get your personalized quote",
          conversionModality: "CLICK_TO_WHATSAPP",
          objective: "OUTCOME_LEADS",
        });

        expect(capturedBody).toBeDefined();
        const linkData = capturedBody.object_story_spec.link_data;
        expect(linkData.call_to_action.type).toBe("GET_QUOTE");
        expect(linkData.call_to_action.value.app_destination).toBe("WHATSAPP");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("configures custom CTA (ORDER_NOW) with website link for WEBSITE_TO_WHATSAPP modality", async () => {
      let capturedBody: any = null;
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (_url: any, init?: any) => {
        if (init?.body) capturedBody = JSON.parse(init.body);
        return new Response(JSON.stringify({ id: "creative_mock_web_order" }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }) as any;

      try {
        const { createMarketingAdCreative } = await import("@/lib/meta/ads-orchestrator");
        await createMarketingAdCreative({
          adAccountId: "act_12345678",
          accessToken: "test_token",
          name: "Website Order Creative",
          pageId: "page_123",
          headline: "Shop Our Store",
          primaryText: "Order directly on our site",
          conversionModality: "WEBSITE_TO_WHATSAPP",
          websiteUrl: "https://store.example.com/products",
          ctaType: "ORDER_NOW",
        });

        expect(capturedBody).toBeDefined();
        const linkData = capturedBody.object_story_spec.link_data;
        expect(linkData.link).toBe("https://store.example.com/products");
        expect(linkData.call_to_action.type).toBe("ORDER_NOW");
        expect(linkData.call_to_action.value.link).toBe("https://store.example.com/products");
        expect(linkData.call_to_action.value.app_destination).toBeUndefined();
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe("Meta CTA Data Layer & Classification Utilities", () => {
    it("validates valid and invalid CTA types via isValidCallToActionType", () => {
      expect(isValidCallToActionType("WHATSAPP_MESSAGE")).toBe(true);
      expect(isValidCallToActionType("ORDER_NOW")).toBe(true);
      expect(isValidCallToActionType("SHOP_NOW")).toBe(true);
      expect(isValidCallToActionType("GET_QUOTE")).toBe(true);
      expect(isValidCallToActionType("BOOK_NOW")).toBe(true);
      expect(isValidCallToActionType("CHAT_WITH_US")).toBe(true);
      expect(isValidCallToActionType("CONTACT_US")).toBe(true);
      expect(isValidCallToActionType("LEARN_MORE")).toBe(true);
      expect(isValidCallToActionType("SIGN_UP")).toBe(true);
      expect(isValidCallToActionType("APPLY_NOW")).toBe(true);
      expect(isValidCallToActionType("NO_BUTTON")).toBe(true);

      expect(isValidCallToActionType("RANDOM_BUTTON")).toBe(false);
      expect(isValidCallToActionType("")).toBe(false);
      expect(isValidCallToActionType(null)).toBe(false);
      expect(isValidCallToActionType(undefined)).toBe(false);
    });

    it("returns human-readable labels for CTAs via getCallToActionLabel", () => {
      expect(getCallToActionLabel("WHATSAPP_MESSAGE")).toBe("Send WhatsApp Message");
      expect(getCallToActionLabel("ORDER_NOW")).toBe("Order Now");
      expect(getCallToActionLabel("SHOP_NOW")).toBe("Shop Now");
      expect(getCallToActionLabel("GET_QUOTE")).toBe("Get Quote");
      expect(getCallToActionLabel("BOOK_NOW")).toBe("Book Now");
      expect(getCallToActionLabel("CHAT_WITH_US")).toBe("Chat With Us");
      expect(getCallToActionLabel("CONTACT_US")).toBe("Contact Us");
      expect(getCallToActionLabel("LEARN_MORE")).toBe("Learn More");
      expect(getCallToActionLabel("SIGN_UP")).toBe("Sign Up");
      expect(getCallToActionLabel("APPLY_NOW")).toBe("Apply Now");
      expect(getCallToActionLabel("NO_BUTTON")).toBe("No Button");
    });

    it("resolves default CTA by objective and modality via getDefaultCallToAction", () => {
      expect(getDefaultCallToAction("OUTCOME_ENGAGEMENT", "CLICK_TO_WHATSAPP")).toBe("WHATSAPP_MESSAGE");
      expect(getDefaultCallToAction("OUTCOME_SALES", "CLICK_TO_WHATSAPP")).toBe("ORDER_NOW");
      expect(getDefaultCallToAction("OUTCOME_LEADS", "CLICK_TO_WHATSAPP")).toBe("GET_QUOTE");
      expect(getDefaultCallToAction("OUTCOME_TRAFFIC", "CLICK_TO_WHATSAPP")).toBe("LEARN_MORE");
      expect(getDefaultCallToAction("OUTCOME_ENGAGEMENT", "WEBSITE_TO_WHATSAPP")).toBe("LEARN_MORE");
      expect(getDefaultCallToAction("OUTCOME_TRAFFIC", "WEBSITE_TO_WHATSAPP")).toBe("LEARN_MORE");
    });

    it("validates CTA compatibility via validateCallToActionCompatibility", () => {
      expect(validateCallToActionCompatibility("WHATSAPP_MESSAGE", "OUTCOME_ENGAGEMENT", "CLICK_TO_WHATSAPP").valid).toBe(true);
      expect(validateCallToActionCompatibility("ORDER_NOW", "OUTCOME_SALES", "CLICK_TO_WHATSAPP").valid).toBe(true);
      expect(validateCallToActionCompatibility("LEARN_MORE", "OUTCOME_TRAFFIC", "WEBSITE_TO_WHATSAPP").valid).toBe(true);

      // Incompatible: WHATSAPP_MESSAGE on WEBSITE_TO_WHATSAPP
      const invalidWeb = validateCallToActionCompatibility("WHATSAPP_MESSAGE", "OUTCOME_TRAFFIC", "WEBSITE_TO_WHATSAPP");
      expect(invalidWeb.valid).toBe(false);
      expect(invalidWeb.reason).toContain("cannot be used with Website-to-WhatsApp");

      // Invalid enum string
      const invalidEnum = validateCallToActionCompatibility("INVALID_ACTION");
      expect(invalidEnum.valid).toBe(false);
      expect(invalidEnum.reason).toContain("Supported types are");
    });

    it("filters and sorts supported CTAs via getSupportedCallToActions", () => {
      const webOptions = getSupportedCallToActions("OUTCOME_TRAFFIC", "WEBSITE_TO_WHATSAPP");
      expect(webOptions.some((opt) => opt.type === "WHATSAPP_MESSAGE")).toBe(false);
      expect(webOptions.some((opt) => opt.type === "LEARN_MORE")).toBe(true);

      const ctwaOptions = getSupportedCallToActions("OUTCOME_ENGAGEMENT", "CLICK_TO_WHATSAPP");
      expect(ctwaOptions.some((opt) => opt.type === "WHATSAPP_MESSAGE")).toBe(true);
      expect(ctwaOptions[0].type).toBe("WHATSAPP_MESSAGE");
    });
  });

  describe("createFullClickToWhatsAppAd ctaType persistence", () => {
    it("persists ctaType in welcomeMessageData and cachedInsights in database record", async () => {
      let savedRecord: any = null;
      const originalFetch = globalThis.fetch;
      globalThis.fetch = (async (url: any) => {
        const urlStr = String(url);
        if (urlStr.includes("/campaigns")) {
          return new Response(JSON.stringify({ id: "camp_mock_cta" }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        if (urlStr.includes("/adsets")) {
          return new Response(JSON.stringify({ id: "adset_mock_cta" }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        if (urlStr.includes("/adcreatives")) {
          return new Response(JSON.stringify({ id: "creative_mock_cta" }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        if (urlStr.includes("/ads")) {
          return new Response(JSON.stringify({ id: "ad_mock_cta" }), { status: 200, headers: { "Content-Type": "application/json" } });
        }
        return new Response(JSON.stringify({ id: "mock_ok" }), { status: 200, headers: { "Content-Type": "application/json" } });
      }) as any;

      try {
        const { createFullClickToWhatsAppAd } = await import("@/lib/meta/ads-orchestrator");
        await createFullClickToWhatsAppAd(
          {
            userId: "user_test_cta",
            adAccountId: "act_12345678",
            accessToken: "token_cta",
            pageId: "page_cta",
            whatsappPhoneNumber: "+1 555 444 3333",
            campaignName: "CTA Persistence Test",
            objective: "OUTCOME_SALES",
            conversionModality: "CLICK_TO_WHATSAPP",
            ctaType: "SHOP_NOW",
            dailyBudget: 2500,
            headline: "Buy Now",
            primaryText: "Exclusive discounts",
            welcomeMessage: {
              type: "autofill",
              greetingText: "Hello! Welcome to our store.",
              autofillContent: "I'd like to browse products.",
            },
          },
          async (recordPayload) => {
            savedRecord = recordPayload;
            return { id: "local_ad_cta_saved", ...recordPayload };
          }
        );

        expect(savedRecord).toBeDefined();
        expect(savedRecord.cachedInsights.ctaType).toBe("SHOP_NOW");
        expect(savedRecord.welcomeMessageData.ctaType).toBe("SHOP_NOW");
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });

  describe("resolveAdSetOptimizationSettings & Performance Goal Resolution", () => {
    it("resolves OUTCOME_AWARENESS to REACH and billing_event IMPRESSIONS", () => {
      const res = resolveAdSetOptimizationSettings({
        objective: "OUTCOME_AWARENESS",
        conversionModality: "WHATSAPP_STATUS",
      });
      expect(res.destinationType).toBe("WHATSAPP");
      expect(res.optimizationGoal).toBe("REACH");
      expect(res.billingEvent).toBe("IMPRESSIONS");
    });

    it("resolves OUTCOME_TRAFFIC to LINK_CLICKS", () => {
      const resWhatsApp = resolveAdSetOptimizationSettings({
        objective: "OUTCOME_TRAFFIC",
        conversionModality: "CLICK_TO_WHATSAPP",
      });
      expect(resWhatsApp.destinationType).toBe("WHATSAPP");
      expect(resWhatsApp.optimizationGoal).toBe("LINK_CLICKS");
      expect(resWhatsApp.billingEvent).toBe("IMPRESSIONS");

      const resWeb = resolveAdSetOptimizationSettings({
        objective: "OUTCOME_TRAFFIC",
        conversionModality: "WEBSITE_TO_WHATSAPP",
      });
      expect(resWeb.destinationType).toBe("WEBSITE");
      expect(resWeb.optimizationGoal).toBe("LINK_CLICKS");
    });

    it("resolves OUTCOME_ENGAGEMENT to CONVERSATIONS", () => {
      const res = resolveAdSetOptimizationSettings({
        objective: "OUTCOME_ENGAGEMENT",
        conversionModality: "CLICK_TO_WHATSAPP",
      });
      expect(res.destinationType).toBe("WHATSAPP");
      expect(res.optimizationGoal).toBe("CONVERSATIONS");
      expect(res.billingEvent).toBe("IMPRESSIONS");
    });

    it("resolves OUTCOME_LEADS to CONVERSATIONS or LEAD_GENERATION", () => {
      const resDefault = resolveAdSetOptimizationSettings({
        objective: "OUTCOME_LEADS",
        conversionModality: "CLICK_TO_WHATSAPP",
      });
      expect(resDefault.optimizationGoal).toBe("CONVERSATIONS");

      const resCustom = resolveAdSetOptimizationSettings({
        objective: "OUTCOME_LEADS",
        conversionModality: "CLICK_TO_WHATSAPP",
        optimizationGoal: "LEAD_GENERATION",
      });
      expect(resCustom.optimizationGoal).toBe("LEAD_GENERATION");
    });

    it("resolves OUTCOME_SALES to CONVERSATIONS", () => {
      const res = resolveAdSetOptimizationSettings({
        objective: "OUTCOME_SALES",
        conversionModality: "CLICK_TO_WHATSAPP",
      });
      expect(res.optimizationGoal).toBe("CONVERSATIONS");
    });

    it("translates Meta 'Performance goal isn't available' error into human-actionable advice", () => {
      const err = translateMetaApiError({
        message: "Invalid parameter",
        code: 100,
        error_subcode: 1815857,
        error_user_title: "Performance goal isn't available",
        error_user_msg: "You can't use the selected performance goal with your campaign objective. Please select a different goal or edit your campaign.",
      });
      expect(err).toContain("Performance goal mismatch");
      expect(err).toContain("For Engagement, Leads, and Sales, use 'Maximize Conversations' (CONVERSATIONS)");
      expect(err).toContain("for Traffic, use 'Maximize Link Clicks' (LINK_CLICKS)");
      expect(err).toContain("for Awareness, use 'Maximize Reach' (REACH)");
    });
  });

  describe("updateMarketingAdStatus", () => {
    it("synchronizes PAUSED status across Campaign, Ad Set, and Ad levels on Meta Graph API", async () => {
      const originalFetch = globalThis.fetch;
      const calls: Array<{ url: string; method: string; body: any }> = [];

      try {
        globalThis.fetch = (async (url: any, init?: any) => {
          calls.push({
            url: String(url),
            method: init?.method || "GET",
            body: init?.body ? JSON.parse(init.body) : undefined,
          });
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }) as any;

        const result = await updateMarketingAdStatus({
          campaignId: "camp_sync_123",
          adSetId: "adset_sync_456",
          adId: "ad_sync_789",
          accessToken: "EAABmockToken",
          status: "PAUSED",
        });

        expect(result).toBe(true);
        expect(calls).toHaveLength(3);

        // Verify Campaign was paused
        expect(calls[0].url).toContain("/camp_sync_123");
        expect(calls[0].method).toBe("POST");
        expect(calls[0].body).toEqual({ status: "PAUSED" });

        // Verify Ad Set was paused
        expect(calls[1].url).toContain("/adset_sync_456");
        expect(calls[1].method).toBe("POST");
        expect(calls[1].body).toEqual({ status: "PAUSED" });

        // Verify Ad was paused
        expect(calls[2].url).toContain("/ad_sync_789");
        expect(calls[2].method).toBe("POST");
        expect(calls[2].body).toEqual({ status: "PAUSED" });
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("synchronizes ACTIVE status across Campaign, Ad Set, and Ad levels on Meta Graph API", async () => {
      const originalFetch = globalThis.fetch;
      const calls: Array<{ url: string; method: string; body: any }> = [];

      try {
        globalThis.fetch = (async (url: any, init?: any) => {
          calls.push({
            url: String(url),
            method: init?.method || "GET",
            body: init?.body ? JSON.parse(init.body) : undefined,
          });
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }) as any;

        const result = await updateMarketingAdStatus({
          campaignId: "camp_sync_123",
          adSetId: "adset_sync_456",
          adId: "ad_sync_789",
          accessToken: "EAABmockToken",
          status: "ACTIVE",
        });

        expect(result).toBe(true);
        expect(calls).toHaveLength(3);

        // Verify Campaign was resumed
        expect(calls[0].url).toContain("/camp_sync_123");
        expect(calls[0].method).toBe("POST");
        expect(calls[0].body).toEqual({ status: "ACTIVE" });

        // Verify Ad Set was resumed
        expect(calls[1].url).toContain("/adset_sync_456");
        expect(calls[1].method).toBe("POST");
        expect(calls[1].body).toEqual({ status: "ACTIVE" });

        // Verify Ad was resumed
        expect(calls[2].url).toContain("/ad_sync_789");
        expect(calls[2].method).toBe("POST");
        expect(calls[2].body).toEqual({ status: "ACTIVE" });
      } finally {
        globalThis.fetch = originalFetch;
      }
    });

    it("supports legacy calls updating only adId when campaignId is omitted", async () => {
      const originalFetch = globalThis.fetch;
      const calls: Array<{ url: string; method: string; body: any }> = [];

      try {
        globalThis.fetch = (async (url: any, init?: any) => {
          calls.push({
            url: String(url),
            method: init?.method || "GET",
            body: init?.body ? JSON.parse(init.body) : undefined,
          });
          return new Response(JSON.stringify({ success: true }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          });
        }) as any;

        const result = await updateMarketingAdStatus({
          adId: "ad_legacy_only",
          accessToken: "EAABmockToken",
          status: "PAUSED",
        });

        expect(result).toBe(true);
        expect(calls).toHaveLength(1);
        expect(calls[0].url).toContain("/ad_legacy_only");
        expect(calls[0].body).toEqual({ status: "PAUSED" });
      } finally {
        globalThis.fetch = originalFetch;
      }
    });
  });
});


