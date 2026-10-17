import { describe, it, expect, mock, afterEach } from "bun:test";
import {
  sendWhatsAppTemplateMessage,
  validateMediaConstraints,
} from "@/lib/meta/whatsapp-messaging";
import {
  sendWhatsAppCampaignMessage,
} from "@/lib/meta/messages";
import {
  resolveMetaMessagingEndpoint,
} from "@/lib/meta/constants";

describe("Ticket 01: Meta Marketing Messages API Migration", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("1. resolveMetaMessagingEndpoint", () => {
    it("should resolve to marketing_messages endpoint for MARKETING template category", () => {
      const url = resolveMetaMessagingEndpoint("phone_12345", "MARKETING", true, "v26.0");
      expect(url).toBe("https://graph.facebook.com/v26.0/phone_12345/marketing_messages");
    });

    it("should resolve to marketing_messages endpoint case-insensitively", () => {
      const url = resolveMetaMessagingEndpoint("phone_12345", "marketing", true, "v26.0");
      expect(url).toBe("https://graph.facebook.com/v26.0/phone_12345/marketing_messages");
    });

    it("should resolve to messages endpoint for UTILITY template category", () => {
      const url = resolveMetaMessagingEndpoint("phone_12345", "UTILITY", true, "v26.0");
      expect(url).toBe("https://graph.facebook.com/v26.0/phone_12345/messages");
    });

    it("should resolve to messages endpoint for AUTHENTICATION template category", () => {
      const url = resolveMetaMessagingEndpoint("phone_12345", "AUTHENTICATION", true, "v26.0");
      expect(url).toBe("https://graph.facebook.com/v26.0/phone_12345/messages");
    });

    it("should resolve to messages endpoint for non-template service messages regardless of category", () => {
      const url = resolveMetaMessagingEndpoint("phone_12345", "MARKETING", false, "v26.0");
      expect(url).toBe("https://graph.facebook.com/v26.0/phone_12345/messages");
    });

    it("should resolve to messages endpoint when category is undefined or null", () => {
      const urlNull = resolveMetaMessagingEndpoint("phone_12345", null, true, "v26.0");
      const urlUndefined = resolveMetaMessagingEndpoint("phone_12345", undefined, true, "v26.0");
      expect(urlNull).toBe("https://graph.facebook.com/v26.0/phone_12345/messages");
      expect(urlUndefined).toBe("https://graph.facebook.com/v26.0/phone_12345/messages");
    });
  });

  describe("2. sendWhatsAppTemplateMessage Category-Aware Routing", () => {
    it("should dispatch MARKETING template to /marketing_messages endpoint", async () => {
      let capturedUrl = "";
      let capturedBody: any = null;

      globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
        capturedUrl = url.toString();
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({
            messaging_product: "whatsapp",
            contacts: [{ input: "15551234567", wa_id: "15551234567" }],
            messages: [{ id: "wamid.marketing123", message_status: "accepted" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppTemplateMessage({
        phoneNumberId: "phone_marketing_1",
        accessToken: "test_token",
        to: "15551234567",
        templateName: "promo_summer_blast",
        languageCode: "en_US",
        category: "MARKETING",
      });

      expect(result.success).toBe(true);
      expect(result.metaMessageId).toBe("wamid.marketing123");
      expect(capturedUrl).toContain("/phone_marketing_1/marketing_messages");
      expect(capturedBody.template.name).toBe("promo_summer_blast");
    });

    it("should dispatch UTILITY template to standard /messages endpoint", async () => {
      let capturedUrl = "";

      globalThis.fetch = mock(async (url: string | URL | Request) => {
        capturedUrl = url.toString();
        return new Response(
          JSON.stringify({
            messages: [{ id: "wamid.utility456" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppTemplateMessage({
        phoneNumberId: "phone_utility_1",
        accessToken: "test_token",
        to: "15551234567",
        templateName: "order_confirmation_2026",
        category: "UTILITY",
      });

      expect(result.success).toBe(true);
      expect(capturedUrl).toContain("/phone_utility_1/messages");
      expect(capturedUrl).not.toContain("/marketing_messages");
    });

    it("should attach optimization_spec when bidding parameters are provided on MARKETING templates", async () => {
      let capturedBody: any = null;

      globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({ messages: [{ id: "wamid.bidMsg123" }] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      await sendWhatsAppTemplateMessage({
        phoneNumberId: "phone_bidding_1",
        accessToken: "test_token",
        to: "15551234567",
        templateName: "promo_vip_sale",
        category: "MARKETING",
        optimizationSpec: {
          bidStrategy: "LOWEST_COST_WITH_BID_CAP",
          bidAmount: 18.5,
        },
      });

      expect(capturedBody.optimization_spec).toBeDefined();
      expect(capturedBody.optimization_spec.bid_strategy).toBe("LOWEST_COST_WITH_BID_CAP");
      expect(capturedBody.optimization_spec.bid_amount).toBe(18.5);
    });
  });

  describe("3. sendWhatsAppCampaignMessage Category-Aware Routing & Media Support", () => {
    it("should route campaign marketing template to /marketing_messages", async () => {
      let capturedUrl = "";
      let capturedBody: any = null;

      globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
        capturedUrl = url.toString();
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({ messages: [{ id: "wamid.campMarketing789" }] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppCampaignMessage({
        phoneNumberId: "phone_camp_1",
        accessToken: "test_token",
        to: "15551234567",
        templateData: {
          templateName: "flash_deal_autumn",
          category: "MARKETING",
        },
      });

      expect(result.success).toBe(true);
      expect(capturedUrl).toContain("/phone_camp_1/marketing_messages");
      expect(capturedBody.template.name).toBe("flash_deal_autumn");
    });

    it("should route campaign utility template to standard /messages", async () => {
      let capturedUrl = "";

      globalThis.fetch = mock(async (url: string | URL | Request) => {
        capturedUrl = url.toString();
        return new Response(
          JSON.stringify({ messages: [{ id: "wamid.campUtility789" }] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppCampaignMessage({
        phoneNumberId: "phone_camp_1",
        accessToken: "test_token",
        to: "15551234567",
        templateData: {
          templateName: "appointment_reminder",
          category: "UTILITY",
        },
      });

      expect(result.success).toBe(true);
      expect(capturedUrl).toContain("/phone_camp_1/messages");
      expect(capturedUrl).not.toContain("/marketing_messages");
    });

    it("should attach optimization_spec to campaign marketing dispatch when bidAmount is provided", async () => {
      let capturedBody: any = null;

      globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({ messages: [{ id: "wamid.campBid999" }] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      await sendWhatsAppCampaignMessage({
        phoneNumberId: "phone_camp_1",
        accessToken: "test_token",
        to: "15551234567",
        templateData: {
          templateName: "holiday_flash_sale",
          category: "MARKETING",
        },
        optimizationSpec: {
          bidStrategy: "LOWEST_COST_WITH_BID_CAP",
          bidAmount: 25.0,
        },
      });

      expect(capturedBody.optimization_spec).toBeDefined();
      expect(capturedBody.optimization_spec.bid_amount).toBe(25.0);
    });

    it("should route text-fallback campaign messages to standard /messages", async () => {
      let capturedUrl = "";
      let capturedBody: any = null;

      globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
        capturedUrl = url.toString();
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({ messages: [{ id: "wamid.textCamp123" }] }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppCampaignMessage({
        phoneNumberId: "phone_camp_1",
        accessToken: "test_token",
        to: "15551234567",
        textFallback: "Simple text broadcast",
      });

      expect(result.success).toBe(true);
      expect(capturedUrl).toContain("/phone_camp_1/messages");
      expect(capturedUrl).not.toContain("/marketing_messages");
      expect(capturedBody.type).toBe("text");
    });
  });

  describe("4. Media Validation for GIF Marketing Assets", () => {
    it("should validate and allow image/gif buffer up to 5 MB", () => {
      const gifBuffer = Buffer.alloc(2 * 1024 * 1024); // 2 MB GIF
      const result = validateMediaConstraints(gifBuffer, "image/gif", "image");
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it("should reject image/gif exceeding 5 MB limit", () => {
      const hugeGifBuffer = Buffer.alloc(6 * 1024 * 1024); // 6 MB GIF
      const result = validateMediaConstraints(hugeGifBuffer, "image/gif", "image");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("exceeds Meta limit of 5 MB");
    });
  });
});
