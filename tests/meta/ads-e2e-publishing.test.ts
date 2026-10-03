import { describe, it, expect, beforeEach, afterEach, mock } from "bun:test";
import {
  createFullClickToWhatsAppAd,
  translateMetaApiError,
  formatPageWelcomeMessage,
} from "@/lib/meta/ads-orchestrator";

describe("Meta Ads E2E Publishing Pipeline & Remediation (Integration Tests)", () => {
  const originalFetch = globalThis.fetch;
  let requests: Array<{ url: string; method: string; body?: any }> = [];

  beforeEach(() => {
    requests = [];
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  const setupMockFetch = (responses: Record<string, any>) => {
    globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = typeof input === "string" ? input : input.toString();
      const method = init?.method || "GET";
      let body: any = undefined;

      if (init?.body && typeof init.body === "string") {
        try {
          body = JSON.parse(init.body);
        } catch {
          body = init.body;
        }
      }

      requests.push({ url, method, body });

      if (method === "DELETE") {
        const resp = responses.delete || { success: true };
        const status = resp._status || 200;
        return new Response(JSON.stringify(resp), {
          status,
          headers: { "Content-Type": "application/json" },
        });
      }

      // Match endpoints
      if (url.includes("/campaigns")) {
        const resp = responses.campaign || { id: "camp_mock_123" };
        const status = resp._status || (resp.error ? 400 : 200);
        return new Response(JSON.stringify(resp), {
          status,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/adsets")) {
        const resp = responses.adset || { id: "adset_mock_123" };
        const status = resp._status || (resp.error ? 400 : 200);
        return new Response(JSON.stringify(resp), {
          status,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/adcreatives")) {
        const resp = responses.adcreative || { id: "creative_mock_123" };
        const status = resp._status || (resp.error ? 400 : 200);
        return new Response(JSON.stringify(resp), {
          status,
          headers: { "Content-Type": "application/json" },
        });
      }
      if (url.includes("/ads")) {
        const resp = responses.ad || { id: "ad_mock_123" };
        const status = resp._status || (resp.error ? 400 : 200);
        return new Response(JSON.stringify(resp), {
          status,
          headers: { "Content-Type": "application/json" },
        });
      }

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as any;
  };

  it("successfully publishes a Click to WhatsApp campaign (E2E full flow)", async () => {
    setupMockFetch({
      campaign: { id: "camp_ctwa_001" },
      adset: { id: "adset_ctwa_001" },
      adcreative: { id: "creative_ctwa_001" },
      ad: { id: "ad_ctwa_001" },
    });

    const mockDbSaver = mock(async (data: any) => ({
      id: "local_db_ad_1",
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));

    const result = await createFullClickToWhatsAppAd(
      {
        userId: "user_test_123",
        adAccountId: "act_99887766",
        accessToken: "EAABmockToken",
        pageId: "page_554433",
        whatsappPhoneNumber: "+15550001234",
        campaignName: "[WhatsApp] Engagement Campaign - 2026-09-30",
        objective: "OUTCOME_ENGAGEMENT",
        conversionModality: "CLICK_TO_WHATSAPP",
        dailyBudget: 2500, // $25.00
        currency: "USD",
        targeting: {
          ageMin: 21,
          ageMax: 65,
          advantageAudience: 1,
          placementType: "AUTOMATIC",
        },
        headline: "Chat with Solar Expert",
        primaryText: "Get clean rooftop solar power with zero down payment.",
        imageHash: "hash_mock_creative_123",
        welcomeMessage: {
          type: "ice_breakers",
          greetingText: "Hello! Welcome to Clean Solar. How can we help?",
          icebreakers: [
            { title: "Get a free quote", response: "I want a free solar quote." },
            { title: "Speak with specialist", response: "Can I speak with a specialist?" },
          ],
        },
        status: "PAUSED",
      },
      mockDbSaver
    );

    expect(result).toBeDefined();
    expect(result.metaAdId).toBe("ad_ctwa_001");
    expect(result.metaCampaignId).toBe("camp_ctwa_001");
    expect(result.metaAdSetId).toBe("adset_ctwa_001");
    expect(result.metaCreativeId).toBe("creative_ctwa_001");
    expect(result.conversionModality).toBe("CLICK_TO_WHATSAPP");

    // Verify Campaign request payload
    const campaignReq = requests.find((r) => r.url.includes("/campaigns"));
    expect(campaignReq).toBeDefined();
    expect(campaignReq?.body.objective).toBe("OUTCOME_ENGAGEMENT");
    expect(campaignReq?.body.status).toBe("PAUSED");

    // Verify Ad Set request payload
    const adsetReq = requests.find((r) => r.url.includes("/adsets"));
    expect(adsetReq).toBeDefined();
    expect(adsetReq?.body.destination_type).toBe("WHATSAPP");
    expect(adsetReq?.body.optimization_goal).toBe("CONVERSATIONS");
    expect(adsetReq?.body.daily_budget).toBe(2500);
    expect(adsetReq?.body.promoted_object?.page_id).toBe("page_554433");

    // Verify Creative request payload
    const creativeReq = requests.find((r) => r.url.includes("/adcreatives"));
    expect(creativeReq).toBeDefined();
    expect(creativeReq?.body.object_story_spec?.link_data?.call_to_action?.type).toBe("WHATSAPP_MESSAGE");
    expect(creativeReq?.body.object_story_spec?.link_data?.call_to_action?.value?.app_destination).toBe("WHATSAPP");
    expect(creativeReq?.body.object_story_spec?.link_data?.page_welcome_message).toBeDefined();

    // Verify DB Saver was invoked
    expect(mockDbSaver).toHaveBeenCalledTimes(1);
  });

  it("successfully publishes a Website to WhatsApp campaign (E2E full flow)", async () => {
    setupMockFetch({
      campaign: { id: "camp_web_001" },
      adset: { id: "adset_web_001" },
      adcreative: { id: "creative_web_001" },
      ad: { id: "ad_web_001" },
    });

    const mockDbSaver = mock(async (data: any) => ({
      id: "local_db_ad_2",
      ...data,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }));

    const result = await createFullClickToWhatsAppAd(
      {
        userId: "user_test_456",
        adAccountId: "act_99887766",
        accessToken: "EAABmockToken",
        pageId: "page_554433",
        campaignName: "[WhatsApp] Traffic Campaign - 2026-09-30",
        objective: "OUTCOME_TRAFFIC",
        conversionModality: "WEBSITE_TO_WHATSAPP",
        websiteUrl: "https://mybusiness.com/whatsapp-offer",
        ctaType: "LEARN_MORE",
        dailyBudget: 5000,
        currency: "USD",
        targeting: {
          ageMin: 18,
          ageMax: 55,
          advantageAudience: 0,
          placementType: "AUTOMATIC",
        },
        headline: "Explore Our New Catalog",
        primaryText: "Visit our store to check deals and chat with us on WhatsApp.",
        imageHash: "hash_web_creative_456",
        status: "PAUSED",
      },
      mockDbSaver
    );

    expect(result).toBeDefined();
    expect(result.conversionModality).toBe("WEBSITE_TO_WHATSAPP");

    // Verify Ad Set configuration: destination_type must be WEBSITE, optimization_goal LINK_CLICKS
    const adsetReq = requests.find((r) => r.url.includes("/adsets"));
    expect(adsetReq).toBeDefined();
    expect(adsetReq?.body.destination_type).toBe("WEBSITE");
    expect(adsetReq?.body.optimization_goal).toBe("LINK_CLICKS");
    expect(adsetReq?.body.promoted_object).toBeUndefined();

    // Verify Creative configuration: website URL link and LEARN_MORE CTA
    const creativeReq = requests.find((r) => r.url.includes("/adcreatives"));
    expect(creativeReq).toBeDefined();
    expect(creativeReq?.body.object_story_spec?.link_data?.link).toBe("https://mybusiness.com/whatsapp-offer");
    expect(creativeReq?.body.object_story_spec?.link_data?.call_to_action?.type).toBe("LEARN_MORE");
    expect(creativeReq?.body.object_story_spec?.link_data?.call_to_action?.value?.link).toBe("https://mybusiness.com/whatsapp-offer");
    expect(creativeReq?.body.object_story_spec?.link_data?.page_welcome_message).toBeUndefined();
  });

  it("successfully publishes a WhatsApp Status & Stories campaign with automatic placement bundling", async () => {
    setupMockFetch({
      campaign: { id: "camp_status_001" },
      adset: { id: "adset_status_001" },
      adcreative: { id: "creative_status_001" },
      ad: { id: "ad_status_001" },
    });

    const mockDbSaver = mock(async (data: any) => ({
      id: "local_db_ad_3",
      ...data,
    }));

    const result = await createFullClickToWhatsAppAd(
      {
        userId: "user_test_789",
        adAccountId: "act_99887766",
        accessToken: "EAABmockToken",
        pageId: "page_554433",
        campaignName: "[WhatsApp] Awareness Status Campaign",
        objective: "OUTCOME_AWARENESS",
        conversionModality: "WHATSAPP_STATUS",
        dailyBudget: 1500,
        currency: "USD",
        targeting: {
          placementType: "MANUAL",
          publisherPlatforms: ["instagram"],
          instagramPositions: ["reels"],
        },
        headline: "Check our Daily Status",
        primaryText: "Flash sale today only! Message us on WhatsApp.",
        imageHash: "hash_status_creative_789",
        status: "PAUSED",
      },
      mockDbSaver
    );

    expect(result).toBeDefined();
    expect(result.conversionModality).toBe("WHATSAPP_STATUS");

    // Verify that WHATSAPP_STATUS bundles story placements per Meta specification
    const adsetReq = requests.find((r) => r.url.includes("/adsets"));
    expect(adsetReq).toBeDefined();
    expect(adsetReq?.body.optimization_goal).toBe("REACH");
    expect(adsetReq?.body.targeting.publisher_platforms).toContain("instagram");
    expect(adsetReq?.body.targeting.publisher_platforms).toContain("facebook");
    expect(adsetReq?.body.targeting.instagram_positions).toContain("story");
    expect(adsetReq?.body.targeting.facebook_positions).toContain("story");
  });

  describe("Automatic Rollback Safeguards on Mid-Pipeline Failure", () => {
    it("triggers automatic campaign rollback (DELETE /{campaignId}) when downstream Ad Set creation fails", async () => {
      setupMockFetch({
        campaign: { id: "camp_rollback_adset_fail" },
        adset: {
          error: {
            code: 100,
            error_subcode: 1885272,
            message: "The budget is below minimum",
            error_user_msg: "Your daily budget must be at least ₹100.00.",
          },
        },
      });

      const mockDbSaver = mock(async (data: any) => ({
        id: "local_db_ad_rollback",
        ...data,
      }));

      let thrownError: any = null;
      try {
        await createFullClickToWhatsAppAd(
          {
            userId: "user_test_rollback_1",
            adAccountId: "act_99887766",
            accessToken: "EAABmockToken",
            pageId: "page_554433",
            campaignName: "[Rollback Test] Failing Ad Set Campaign",
            objective: "OUTCOME_ENGAGEMENT",
            conversionModality: "CLICK_TO_WHATSAPP",
            dailyBudget: 50,
            currency: "INR",
            headline: "Rollback Test Headline",
            primaryText: "Rollback Test Primary Text",
            imageHash: "hash_mock_creative_123",
          },
          mockDbSaver
        );
      } catch (err: any) {
        thrownError = err;
      }

      // Verify the pipeline threw the translated error
      expect(thrownError).toBeDefined();
      expect(thrownError.message).toContain("Your daily budget must be at least ₹100.00.");

      // Verify DB was NOT saved
      expect(mockDbSaver).not.toHaveBeenCalled();

      // Verify Rollback DELETE request was dispatched to Meta Graph API
      const deleteReq = requests.find((r) => r.method === "DELETE");
      expect(deleteReq).toBeDefined();
      expect(deleteReq?.url).toContain("/camp_rollback_adset_fail");
    });

    it("triggers automatic campaign rollback (DELETE /{campaignId}) when downstream Ad Creative creation fails", async () => {
      setupMockFetch({
        campaign: { id: "camp_rollback_creative_fail" },
        adset: { id: "adset_ok_123" },
        adcreative: {
          error: {
            code: 100,
            message: "Invalid image hash or media asset",
          },
        },
      });

      const mockDbSaver = mock(async () => ({}));

      let thrownError: any = null;
      try {
        await createFullClickToWhatsAppAd(
          {
            userId: "user_test_rollback_2",
            adAccountId: "act_99887766",
            accessToken: "EAABmockToken",
            pageId: "page_554433",
            campaignName: "[Rollback Test] Failing Creative Campaign",
            objective: "OUTCOME_ENGAGEMENT",
            conversionModality: "CLICK_TO_WHATSAPP",
            dailyBudget: 2000,
            currency: "USD",
            headline: "Rollback Creative Headline",
            primaryText: "Rollback Creative Primary Text",
            imageHash: "hash_corrupt_asset",
          },
          mockDbSaver
        );
      } catch (err: any) {
        thrownError = err;
      }

      expect(thrownError).toBeDefined();
      expect(mockDbSaver).not.toHaveBeenCalled();

      const deleteReq = requests.find((r) => r.method === "DELETE");
      expect(deleteReq).toBeDefined();
      expect(deleteReq?.url).toContain("/camp_rollback_creative_fail");
    });
  });

  describe("Multi-CTA Publishing Flows", () => {
    it("successfully publishes an e-commerce campaign with ORDER_NOW CTA button", async () => {
      setupMockFetch({
        campaign: { id: "camp_order_now_001" },
        adset: { id: "adset_order_now_001" },
        adcreative: { id: "creative_order_now_001" },
        ad: { id: "ad_order_now_001" },
      });

      const mockDbSaver = mock(async (data: any) => ({
        id: "local_db_order_now",
        ...data,
      }));

      const result = await createFullClickToWhatsAppAd(
        {
          userId: "user_ecommerce_1",
          adAccountId: "act_99887766",
          accessToken: "EAABmockToken",
          pageId: "page_554433",
          campaignName: "[E-Commerce] Weekend Flash Sale",
          objective: "OUTCOME_SALES",
          conversionModality: "CLICK_TO_WHATSAPP",
          ctaType: "ORDER_NOW",
          dailyBudget: 3500,
          currency: "USD",
          headline: "Order Handcrafted Ceramics",
          primaryText: "Flash sale: 30% off all artisan bowls this weekend only. Tap Order Now to chat with our shop on WhatsApp.",
          imageHash: "hash_ceramics_deal",
        },
        mockDbSaver
      );

      expect(result).toBeDefined();
      expect(result.metaAdId).toBe("ad_order_now_001");

      const creativeReq = requests.find((r) => r.url.includes("/adcreatives"));
      expect(creativeReq).toBeDefined();
      expect(creativeReq?.body.object_story_spec?.link_data?.call_to_action?.type).toBe("ORDER_NOW");
      expect(creativeReq?.body.object_story_spec?.link_data?.call_to_action?.value?.app_destination).toBe("WHATSAPP");

      expect(mockDbSaver).toHaveBeenCalledTimes(1);
      const savedData = mockDbSaver.mock.calls[0][0];
      expect(savedData.cachedInsights?.ctaType).toBe("ORDER_NOW");
      expect(savedData.welcomeMessageData?.ctaType).toBe("ORDER_NOW");
    });

    it("successfully publishes a lead generation campaign with GET_QUOTE CTA button", async () => {
      setupMockFetch({
        campaign: { id: "camp_quote_001" },
        adset: { id: "adset_quote_001" },
        adcreative: { id: "creative_quote_001" },
        ad: { id: "ad_quote_001" },
      });

      const mockDbSaver = mock(async (data: any) => ({
        id: "local_db_quote",
        ...data,
      }));

      const result = await createFullClickToWhatsAppAd(
        {
          userId: "user_lead_1",
          adAccountId: "act_99887766",
          accessToken: "EAABmockToken",
          pageId: "page_554433",
          campaignName: "[Solar] Free Commercial Quote",
          objective: "OUTCOME_LEADS",
          conversionModality: "CLICK_TO_WHATSAPP",
          ctaType: "GET_QUOTE",
          dailyBudget: 4000,
          currency: "USD",
          headline: "Request an Instant Solar Quote",
          primaryText: "Cut commercial utility bills by 60%. Chat with our energy engineering team on WhatsApp.",
          imageHash: "hash_solar_panel",
        },
        mockDbSaver
      );

      expect(result).toBeDefined();
      expect(result.metaAdId).toBe("ad_quote_001");

      const creativeReq = requests.find((r) => r.url.includes("/adcreatives"));
      expect(creativeReq).toBeDefined();
      expect(creativeReq?.body.object_story_spec?.link_data?.call_to_action?.type).toBe("GET_QUOTE");
      expect(creativeReq?.body.object_story_spec?.link_data?.call_to_action?.value?.app_destination).toBe("WHATSAPP");

      expect(mockDbSaver).toHaveBeenCalledTimes(1);
      const savedData = mockDbSaver.mock.calls[0][0];
      expect(savedData.cachedInsights?.ctaType).toBe("GET_QUOTE");
      expect(savedData.welcomeMessageData?.ctaType).toBe("GET_QUOTE");
    });

    it("successfully publishes a customer contact campaign with CONTACT_US CTA button", async () => {
      setupMockFetch({
        campaign: { id: "camp_contact_001" },
        adset: { id: "adset_contact_001" },
        adcreative: { id: "creative_contact_001" },
        ad: { id: "ad_contact_001" },
      });

      const mockDbSaver = mock(async (data: any) => ({
        id: "local_db_contact",
        ...data,
      }));

      const result = await createFullClickToWhatsAppAd(
        {
          userId: "user_support_1",
          adAccountId: "act_99887766",
          accessToken: "EAABmockToken",
          pageId: "page_554433",
          campaignName: "[Support] Dental Clinic Consultation",
          objective: "OUTCOME_ENGAGEMENT",
          conversionModality: "CLICK_TO_WHATSAPP",
          ctaType: "CONTACT_US",
          dailyBudget: 2500,
          currency: "USD",
          headline: "Speak with Our Dental Care Team",
          primaryText: "Have questions about cosmetic dentistry? Reach out to our front desk instantly on WhatsApp.",
          imageHash: "hash_dental_smile",
        },
        mockDbSaver
      );

      expect(result).toBeDefined();
      expect(result.metaAdId).toBe("ad_contact_001");

      const creativeReq = requests.find((r) => r.url.includes("/adcreatives"));
      expect(creativeReq).toBeDefined();
      expect(creativeReq?.body.object_story_spec?.link_data?.call_to_action?.type).toBe("CONTACT_US");
      expect(creativeReq?.body.object_story_spec?.link_data?.call_to_action?.value?.app_destination).toBe("WHATSAPP");

      expect(mockDbSaver).toHaveBeenCalledTimes(1);
      const savedContactData = mockDbSaver.mock.calls[0][0];
      expect(savedContactData.cachedInsights?.ctaType).toBe("CONTACT_US");
      expect(savedContactData.welcomeMessageData?.ctaType).toBe("CONTACT_US");
    });
  });

  describe("Error translation and remediation guidance", () => {
    it("translates performance goal incompatibility error into clear guidance", () => {
      const err = translateMetaApiError({
        code: 100,
        message: "Invalid parameter",
        error_user_title: "Performance goal isn't available",
        error_user_msg: "You can't use the selected performance goal with your campaign objective. Please select a different goal or edit your campaign.",
      });
      expect(err).toContain("Performance goal mismatch");
      expect(err).toContain("CONVERSATIONS");
      expect(err).toContain("LINK_CLICKS");
      expect(err).toContain("REACH");
    });

    it("translates IG Explore placement deprecation error into actionable guidance", () => {
      const err = translateMetaApiError({
        code: 100,
        message: "Invalid parameter",
        error_user_title: "IG Explore placement is deprecated",
        error_user_msg: "IG Explore placement is deprecated for this API version and cannot be selected. Please remove it from your targeting.",
      });
      expect(err).toContain("IG Explore placement is deprecated");
      expect(err).toContain("Instagram Reels or Explore Grid");
    });

    it("translates WhatsApp page link error into actionable Business Suite instructions", () => {
      const err = translateMetaApiError({
        code: 100,
        error_subcode: 1487246,
        message: "Page is not connected to WhatsApp",
      });
      expect(err).toContain("Page Settings -> Linked Accounts -> WhatsApp");
    });

    it("translates Dev Mode error into clear app live mode advice", () => {
      const err = translateMetaApiError({
        code: 10,
        error_subcode: 1885183,
        message: "Application is in development mode",
      });
      expect(err).toContain("Development Mode");
      expect(err).toContain("Live Mode");
    });

    it("translates low budget constraint error with currency advice", () => {
      const err = translateMetaApiError({
        code: 100,
        error_subcode: 1885272,
        message: "The budget is below minimum",
        error_user_msg: "Your daily budget must be at least ₹100.00.",
      });
      expect(err).toContain("Your daily budget must be at least ₹100.00.");
    });

    it("translates token expiration error (Code 190)", () => {
      const err = translateMetaApiError({
        code: 190,
        message: "Error validating access token",
      });
      expect(err).toContain("expired or was revoked");
    });

    it("translates missing permissions error (Code 100, Subcode 33)", () => {
      const err = translateMetaApiError({
        code: 100,
        error_subcode: 33,
        message: "Missing ads_management permission",
      });
      expect(err).toContain("ads_management");
    });
  });

  describe("Welcome message formatting constraints", () => {
    it("rejects empty greeting text", () => {
      expect(() =>
        formatPageWelcomeMessage({
          type: "autofill",
          greetingText: "",
        })
      ).toThrow("Greeting text cannot be empty.");
    });

    it("rejects greeting text over 300 characters", () => {
      expect(() =>
        formatPageWelcomeMessage({
          type: "autofill",
          greetingText: "A".repeat(301),
        })
      ).toThrow("exceeds maximum length of 300 characters");
    });

    it("rejects more than 4 icebreaker items", () => {
      expect(() =>
        formatPageWelcomeMessage({
          type: "ice_breakers",
          greetingText: "Hi there!",
          icebreakers: [
            { title: "One" },
            { title: "Two" },
            { title: "Three" },
            { title: "Four" },
            { title: "Five" },
          ],
        })
      ).toThrow("Maximum of 4 icebreakers allowed");
    });

    it("rejects icebreaker title over 80 characters", () => {
      expect(() =>
        formatPageWelcomeMessage({
          type: "ice_breakers",
          greetingText: "Hi there!",
          icebreakers: [{ title: "X".repeat(81) }],
        })
      ).toThrow("exceeds maximum length of 80 characters");
    });
  });
});
