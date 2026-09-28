import { describe, it, expect, mock } from "bun:test";
import {
  formatPageWelcomeMessage,
  normalizeAdAccountId,
  normalizePhoneNumber,
  type WelcomeMessageConfig,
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
        expect(capturedBody.targeting.instagram_positions).toEqual(["stream", "reels", "explore"]);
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
  });
});

