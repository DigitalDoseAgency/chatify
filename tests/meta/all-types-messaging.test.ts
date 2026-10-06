import { describe, it, expect, mock, beforeEach } from "bun:test";
import {
  sendWhatsAppLocationMessage,
  sendWhatsAppContactsMessage,
  sendWhatsAppReactionMessage,
  sendWhatsAppMediaMessage,
  buildReplyButtonsMessage,
  buildListMessage,
  buildCtaUrlMessage,
  buildFlowMessage,
  buildLocationRequestMessage,
  buildSingleProductMessage,
  buildMultiProductMessage,
  buildCatalogMessage,
  buildOrderDetailsMessage,
  buildOrderStatusMessage,
} from "@/lib/meta/whatsapp-messaging";

describe("Meta Graph API v26.0 - All Message Types Suite", () => {
  let capturedFetch: { url: string; options: any } | null = null;

  beforeEach(() => {
    capturedFetch = null;
    globalThis.fetch = (async (url: string, options: any) => {
      capturedFetch = { url, options };
      return {
        ok: true,
        status: 200,
        json: async () => ({
          messaging_product: "whatsapp",
          contacts: [{ input: "15551234567", wa_id: "15551234567" }],
          messages: [{ id: "wamid.HBgLTest123456" }],
        }),
      };
    }) as any;
  });

  describe("Outbound Message Senders", () => {
    it("dispatches outbound location messages conforming to Meta v26.0", async () => {
      const result = await sendWhatsAppLocationMessage({
        phoneNumberId: "phone_12345",
        accessToken: "access_token_abc",
        to: "+15551234567",
        latitude: 37.483307,
        longitude: -122.148981,
        name: "Meta Headquarters",
        address: "1 Hacker Way, Menlo Park, CA 94025",
        replyToMessageId: "wamid.inbound.999",
      });

      expect(result.success).toBe(true);
      expect(result.metaMessageId).toBe("wamid.HBgLTest123456");
      expect(capturedFetch?.url).toContain("/v26.0/phone_12345/messages");

      const body = JSON.parse(capturedFetch?.options.body);
      expect(body.type).toBe("location");
      expect(body.location.latitude).toBe(37.483307);
      expect(body.location.longitude).toBe(-122.148981);
      expect(body.location.name).toBe("Meta Headquarters");
      expect(body.location.address).toBe("1 Hacker Way, Menlo Park, CA 94025");
      expect(body.context.message_id).toBe("wamid.inbound.999");
    });

    it("dispatches outbound contacts (vCard) messages conforming to Meta v26.0", async () => {
      const result = await sendWhatsAppContactsMessage({
        phoneNumberId: "phone_12345",
        accessToken: "access_token_abc",
        to: "15551234567",
        contacts: [
          {
            name: {
              formatted_name: "Jane Smith",
              first_name: "Jane",
              last_name: "Smith",
            },
            phones: [{ phone: "+15559876543", type: "WORK", wa_id: "15559876543" }],
            emails: [{ email: "jane@example.com", type: "WORK" }],
            org: { company: "Digital Dose", department: "Engineering", title: "Lead" },
          },
        ],
      });

      expect(result.success).toBe(true);
      const body = JSON.parse(capturedFetch?.options.body);
      expect(body.type).toBe("contacts");
      expect(body.contacts.length).toBe(1);
      expect(body.contacts[0].name.formatted_name).toBe("Jane Smith");
      expect(body.contacts[0].phones[0].phone).toBe("+15559876543");
      expect(body.contacts[0].org.company).toBe("Digital Dose");
    });

    it("dispatches outbound reaction messages and reaction removals conforming to Meta v26.0", async () => {
      const result = await sendWhatsAppReactionMessage({
        phoneNumberId: "phone_12345",
        accessToken: "access_token_abc",
        to: "15551234567",
        messageId: "wamid.target.777",
        emoji: "🚀",
      });

      expect(result.success).toBe(true);
      let body = JSON.parse(capturedFetch?.options.body);
      expect(body.type).toBe("reaction");
      expect(body.reaction.message_id).toBe("wamid.target.777");
      expect(body.reaction.emoji).toBe("🚀");

      // Reaction removal (emoji = "")
      await sendWhatsAppReactionMessage({
        phoneNumberId: "phone_12345",
        accessToken: "access_token_abc",
        to: "15551234567",
        messageId: "wamid.target.777",
        emoji: "",
      });
      body = JSON.parse(capturedFetch?.options.body);
      expect(body.reaction.emoji).toBe("");
    });

    it("dispatches outbound sticker messages conforming to Meta v26.0", async () => {
      const result = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_12345",
        accessToken: "access_token_abc",
        to: "15551234567",
        type: "sticker",
        mediaId: "sticker_media_123",
      });

      expect(result.success).toBe(true);
      const body = JSON.parse(capturedFetch?.options.body);
      expect(body.type).toBe("sticker");
      expect(body.sticker.id).toBe("sticker_media_123");
    });
  });

  describe("Interactive Message Builders conforming to Meta v26.0", () => {
    it("builds quick reply buttons message (interactive button)", () => {
      const msg = buildReplyButtonsMessage(
        "Would you like to speak to an agent?",
        [
          { id: "btn_yes", title: "Yes, please" },
          { id: "btn_no", title: "No, thanks" },
        ],
        {
          header: { type: "text", text: "Customer Support" },
          footerText: "Reply by tapping a button below",
        }
      );

      expect(msg.type).toBe("button");
      expect((msg.body as any).text).toBe("Would you like to speak to an agent?");
      expect((msg.header as any).text).toBe("Customer Support");
      expect((msg.footer as any).text).toBe("Reply by tapping a button below");
      expect((msg.action as any).buttons.length).toBe(2);
      expect((msg.action as any).buttons[0].reply.id).toBe("btn_yes");
    });

    it("builds interactive list menu message", () => {
      const msg = buildListMessage(
        "Please select a department:",
        "View Departments",
        [
          {
            title: "Support",
            rows: [
              { id: "dept_billing", title: "Billing & Plans", description: "Invoices and subscription" },
              { id: "dept_tech", title: "Technical Support", description: "API and connectivity issues" },
            ],
          },
        ],
        { footerText: "Available 24/7" }
      );

      expect(msg.type).toBe("list");
      expect((msg.action as any).button).toBe("View Departments");
      expect((msg.action as any).sections.length).toBe(1);
      expect((msg.action as any).sections[0].rows.length).toBe(2);
    });

    it("builds CTA URL interactive message", () => {
      const msg = buildCtaUrlMessage("Visit our official portal:", "Open Website", "https://example.com");

      expect(msg.type).toBe("cta_url");
      expect((msg.action as any).name).toBe("cta_url");
      expect((msg.action as any).parameters.display_text).toBe("Open Website");
      expect((msg.action as any).parameters.url).toBe("https://example.com");
    });

    it("builds WhatsApp Flow interactive message", () => {
      const msg = buildFlowMessage(
        "Book an appointment with us:",
        "Book Now",
        "flow_id_123",
        "flow_token_abc",
        {
          screen: "APPOINTMENT_SCREEN",
          data: { customerId: "123" },
        }
      );

      expect(msg.type).toBe("flow");
      expect((msg.action as any).name).toBe("flow");
      expect((msg.action as any).parameters.flow_cta).toBe("Book Now");
      expect((msg.action as any).parameters.flow_id).toBe("flow_id_123");
      expect((msg.action as any).parameters.flow_action_payload.screen).toBe("APPOINTMENT_SCREEN");
    });

    it("builds Location Request interactive message", () => {
      const msg = buildLocationRequestMessage("Please share your current delivery address location.");

      expect(msg.type).toBe("location_request_message");
      expect((msg.body as any).text).toBe("Please share your current delivery address location.");
      expect((msg.action as any).name).toBe("send_location");
    });

    it("builds commerce product messages (SPM, MPM, Catalog)", () => {
      const spm = buildSingleProductMessage("cat_123", "SKU_001", "Check this product out!");
      expect(spm.type).toBe("product");
      expect((spm.action as any).catalog_id).toBe("cat_123");
      expect((spm.action as any).product_retailer_id).toBe("SKU_001");

      const mpm = buildMultiProductMessage("cat_123", "Our Top Picks", "Browse products:", [
        { title: "Shoes", product_items: [{ product_retailer_id: "SHOE_1" }] },
      ]);
      expect(mpm.type).toBe("product_list");
      expect((mpm.action as any).sections.length).toBe(1);

      const cat = buildCatalogMessage("Explore full store:", "Powered by WhatsApp", "SKU_THUMB");
      expect(cat.type).toBe("catalog_message");
      expect((cat.action as any).parameters.thumbnail_product_retailer_id).toBe("SKU_THUMB");
    });

    it("builds native checkout order details and status messages", () => {
      const orderDetails = buildOrderDetailsMessage({
        reference_id: "order_ref_101",
        type: "physical-goods",
        currency: "USD",
        total_amount: { value: 2999, offset: 100 },
        order: {
          items: [{ name: "T-Shirt", amount: { value: 2999, offset: 100 }, quantity: 1 }],
          subtotal: { value: 2999, offset: 100 },
        },
      });
      expect(orderDetails.type).toBe("order_details");
      expect((orderDetails.action as any).name).toBe("review_and_pay");

      const orderStatus = buildOrderStatusMessage("order_ref_101", "completed", "Order delivered!");
      expect(orderStatus.type).toBe("order_status");
      expect((orderStatus.action as any).name).toBe("review_order");
    });
  });
});
