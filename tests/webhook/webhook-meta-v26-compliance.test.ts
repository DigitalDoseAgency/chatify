import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as redisPubSub from "@/lib/socket/redis-pubsub";

describe("Meta Graph API v26.0 Webhook Compliance & Schema Alignment Suite (TDD)", () => {
  let getCredsSpy: any;
  let getWabaCredsSpy: any;
  let getMsgSpy: any;
  let getContactSpy: any;
  let createContactSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;
  let pubSubSpy: any;
  let flowRouterSpy: any;

  const defaultCred = {
    id: "cred-v26-test",
    userId: "tenant-owner-v26",
    phoneNumberId: "phone-meta-v26",
    wabaId: "waba-meta-v26",
    accessToken: "meta-access-token-v26",
    businessName: "Test Store v26",
    displayPhoneNumber: "+15551234567",
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  beforeEach(() => {
    getCredsSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue(defaultCred as any);
    getWabaCredsSpy = spyOn(queries, "getBusinessCredentialsByWabaId").mockResolvedValue(defaultCred as any);

    const flowRouter = require("@/lib/flows/flow-router");
    flowRouterSpy = spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue(undefined as any);

    const campaignQueries = require("@/lib/db/queries/campaign-messages");
    spyOn(campaignQueries, "getCampaignMessageByMetaId").mockResolvedValue(undefined as any);
    spyOn(campaignQueries, "updateCampaignMessageStatusByMetaId").mockResolvedValue(undefined as any);

    getMsgSpy = spyOn(queries, "getMessageByMetaId").mockResolvedValue(undefined as any);
    getContactSpy = spyOn(queries, "getContactByUserAndPhone").mockResolvedValue(undefined as any);
    createContactSpy = spyOn(queries, "createContact").mockImplementation(async (data: any) => ({
      id: "contact-v26-uuid",
      ...data,
    } as any));

    getConvSpy = spyOn(queries, "getOrCreateConversation").mockResolvedValue({
      id: 901,
      userId: "tenant-owner-v26",
      customerPhoneNumber: "+15559998888",
      unreadCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    createMsgSpy = spyOn(queries, "createMessage").mockImplementation(async (params: any) => ({
      id: "msg-v26-created",
      ...params,
      createdAt: params.createdAt || new Date(),
      updatedAt: new Date(),
    }));

    updateConvSpy = spyOn(queries, "updateConversationLastMessage").mockResolvedValue({
      id: 901,
      userId: "tenant-owner-v26",
      customerPhoneNumber: "+15559998888",
      lastMessage: "Test",
    } as any);

    pubSubSpy = spyOn(redisPubSub, "publishRealtimeEvent").mockResolvedValue(1 as any);
  });

  afterEach(() => {
    getCredsSpy?.mockRestore?.();
    getWabaCredsSpy?.mockRestore?.();
    flowRouterSpy?.mockRestore?.();
    getMsgSpy?.mockRestore?.();
    getContactSpy?.mockRestore?.();
    createContactSpy?.mockRestore?.();
    getConvSpy?.mockRestore?.();
    createMsgSpy?.mockRestore?.();
    updateConvSpy?.mockRestore?.();
    pubSubSpy?.mockRestore?.();
  });

  // =========================================================================
  // TEST 1: account_alerts nested alert_info structure (Meta Graph API v26.0)
  // =========================================================================
  it("parses account_alerts with official nested alert_info structure", async () => {
    const alertPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-v26",
          changes: [
            {
              field: "account_alerts",
              value: {
                entity_type: "WABA",
                entity_id: "waba-meta-v26",
                alert_info: {
                  alert_type: "HIGH_SPAM_RATE",
                  alert_severity: "CRITICAL",
                  alert_status: "ACTIVE",
                  alert_description: "Spam complaint rate has exceeded recommended threshold.",
                },
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
      method: "POST",
      body: JSON.stringify(alertPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    const alertCall = pubSubSpy.mock.calls.find(
      (call: any[]) => call[0] === "account:status" && call[2]?.type === "account_alerts"
    );
    expect(alertCall).toBeDefined();
    expect(alertCall[2]?.alertType).toBe("HIGH_SPAM_RATE");
    expect(alertCall[2]?.severity).toBe("CRITICAL");
    expect(alertCall[2]?.description).toContain("Spam complaint rate has exceeded");
  });

  // =========================================================================
  // TEST 2: template_category_update current_category field (Meta Graph API v26.0)
  // =========================================================================
  it("parses template_category_update using official current_category field", async () => {
    const templatePayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-v26",
          changes: [
            {
              field: "template_category_update",
              value: {
                message_template_id: "tmpl_99999",
                message_template_name: "shipping_update",
                message_template_language: "en_US",
                current_category: "UTILITY",
                new_category: "MARKETING",
                correct_category: "MARKETING",
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
      method: "POST",
      body: JSON.stringify(templatePayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    const alertCall = pubSubSpy.mock.calls.find(
      (call: any[]) => call[0] === "account:status" && call[2]?.type === "template_category_update"
    );
    expect(alertCall).toBeDefined();
    expect(alertCall[2]?.templateId).toBe("tmpl_99999");
    expect(alertCall[2]?.previousCategory).toBe("UTILITY");
    expect(alertCall[2]?.newCategory).toBe("MARKETING");
  });

  // =========================================================================
  // TEST 3: business_capability_update max_phone_numbers_per_waba (Meta Graph API v26.0)
  // =========================================================================
  it("parses business_capability_update with official max_phone_numbers_per_waba", async () => {
    const capabilityPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-v26",
          changes: [
            {
              field: "business_capability_update",
              value: {
                metadata: { phone_number_id: "phone-meta-v26" },
                max_daily_conversations_per_business: 25000,
                max_phone_numbers_per_waba: 10,
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
      method: "POST",
      body: JSON.stringify(capabilityPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    const alertCall = pubSubSpy.mock.calls.find(
      (call: any[]) => call[0] === "account:status" && call[2]?.type === "business_capability_update"
    );
    expect(alertCall).toBeDefined();
    expect(alertCall[2]?.maxDailyConversationsPerBusiness).toBe(25000);
    expect(alertCall[2]?.maxPhoneNumbersPerBusiness).toBe(10);
  });

  // =========================================================================
  // TEST 4: phone_number_quality_update with max_daily_conversations_per_business
  // =========================================================================
  it("parses phone_number_quality_update with max_daily_conversations_per_business tier limit", async () => {
    const qualityPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-v26",
          changes: [
            {
              field: "phone_number_quality_update",
              value: {
                metadata: { phone_number_id: "phone-meta-v26" },
                display_phone_number: "+15551234567",
                event: "THROUGHPUT_UPGRADE",
                max_daily_conversations_per_business: 100000,
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
      method: "POST",
      body: JSON.stringify(qualityPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    const alertCall = pubSubSpy.mock.calls.find(
      (call: any[]) => call[0] === "account:status" && call[2]?.type === "phone_number_quality_update"
    );
    expect(alertCall).toBeDefined();
    expect(alertCall[2]?.event).toBe("THROUGHPUT_UPGRADE");
    expect(alertCall[2]?.currentLimit).toBe(100000);
  });

  // =========================================================================
  // TEST 5: Inbound customer message with Business-Scoped User ID (BSUID user_id)
  // =========================================================================
  it("resolves contact profile name when user_id is provided in contacts and messages", async () => {
    const bsuidPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-v26",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { phone_number_id: "phone-meta-v26" },
                contacts: [
                  {
                    profile: { name: "Alice Wonderland" },
                    wa_id: "15559998888",
                    user_id: "US.alice_bsuid_12345",
                  },
                ],
                messages: [
                  {
                    from: "15559998888",
                    id: "wamid.v26.bsuid.1",
                    timestamp: "1739321000",
                    type: "text",
                    text: { body: "Testing BSUID contact matching" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
      method: "POST",
      body: JSON.stringify(bsuidPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    expect(createContactSpy).toHaveBeenCalled();
    const contactArg = createContactSpy.mock.calls[0][0];
    expect(contactArg.name).toBe("Alice Wonderland");
  });

  // =========================================================================
  // TEST 6: Message status receipt with recipient_user_id and omitted conversation
  // =========================================================================
  it("processes status receipts with recipient_user_id and without conversation object (v24+/v26+ default)", async () => {
    const updateStatusSpy = spyOn(queries, "updateMessageStatus").mockResolvedValue({
      id: "msg-v26-status",
      conversationId: 901,
      metaMessageId: "wamid.outbound.v26.1",
      status: "delivered",
    } as any);

    const statusPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-v26",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { phone_number_id: "phone-meta-v26" },
                statuses: [
                  {
                    id: "wamid.outbound.v26.1",
                    status: "delivered",
                    timestamp: "1739321050",
                    recipient_id: "15559998888",
                    recipient_user_id: "US.alice_bsuid_12345",
                    // Note: conversation is intentionally omitted as per v24.0+ Meta spec
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
      method: "POST",
      body: JSON.stringify(statusPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    expect(updateStatusSpy).toHaveBeenCalled();
    const updateArgs = updateStatusSpy.mock.calls[0];
    expect(updateArgs[0]).toBe("wamid.outbound.v26.1");
    expect(updateArgs[1]).toBe("delivered");
    expect(updateArgs[4]?.recipientUserId).toBe("US.alice_bsuid_12345");

    updateStatusSpy.mockRestore();
  });
});
