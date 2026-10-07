import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as redisPubSub from "@/lib/socket/redis-pubsub";

describe("Webhook Inbound Edge Cases & Lifecycle Suite (TDD)", () => {
  let getCredsSpy: any;
  let getWabaCredsSpy: any;
  let getMsgSpy: any;
  let getContactSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;
  let pubSubSpy: any;
  let flowRouterSpy: any;

  beforeEach(() => {
    const defaultCred = {
      id: "cred-1",
      userId: "user-tenant-1",
      phoneNumberId: "phone-12345",
      wabaId: "waba-12345",
      accessToken: "meta-access-token",
      wabaName: "Business WABA",
      businessName: "Test Business",
      displayPhoneNumber: "+15551234567",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    getCredsSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue(defaultCred as any);
    getWabaCredsSpy = spyOn(queries, "getBusinessCredentialsByWabaId").mockResolvedValue(defaultCred as any);

    // Mock flow router to prevent real DB queries during webhook routing
    const flowRouter = require("@/lib/flows/flow-router");
    flowRouterSpy = spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue(undefined as any);

    getMsgSpy = spyOn(queries, "getMessageByMetaId").mockResolvedValue(undefined as any);

    getContactSpy = spyOn(queries, "getContactByUserAndPhone").mockResolvedValue({
      id: "contact-1",
      userId: "user-tenant-1",
      name: "Alice Smith",
      phoneNumber: "+15551112233",
      category: "Customer",
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    getConvSpy = spyOn(queries, "getOrCreateConversation").mockResolvedValue({
      id: 201,
      userId: "user-tenant-1",
      customerPhoneNumber: "+15551112233",
      unreadCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    createMsgSpy = spyOn(queries, "createMessage").mockImplementation(async (params: any) => ({
      id: "msg-created-uuid",
      ...params,
      createdAt: params.createdAt || new Date(),
      updatedAt: new Date(),
    }));

    updateConvSpy = spyOn(queries, "updateConversationLastMessage").mockResolvedValue({
      id: 201,
      userId: "user-tenant-1",
      customerPhoneNumber: "+15551112233",
      unreadCount: 1,
      lastMessageSnippet: "test",
    } as any);

    pubSubSpy = spyOn(redisPubSub, "publishRealtimeEvent").mockResolvedValue(1 as any);
  });

  afterEach(() => {
    getCredsSpy?.mockRestore?.();
    getWabaCredsSpy?.mockRestore?.();
    flowRouterSpy?.mockRestore?.();
    getMsgSpy?.mockRestore?.();
    getContactSpy?.mockRestore?.();
    getConvSpy?.mockRestore?.();
    createMsgSpy?.mockRestore?.();
    updateConvSpy?.mockRestore?.();
    pubSubSpy?.mockRestore?.();
  });

  // =========================================================================
  // SLICE 1: Inbound Catalog Order (type: "order")
  // =========================================================================
  it("correctly parses inbound catalog order messages into structured items and readable content", async () => {
    const orderPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { phone_number_id: "phone-12345" },
                messages: [
                  {
                    from: "15551112233",
                    id: "wamid.order.123",
                    timestamp: "1726359000",
                    type: "order",
                    order: {
                      catalog_id: "catalog-999",
                      text: "Please pack with extra bubble wrap",
                      product_items: [
                        {
                          product_retailer_id: "SKU-SHIRT-BLUE",
                          quantity: 2,
                          item_price: 25.5,
                          currency: "USD",
                        },
                        {
                          product_retailer_id: "SKU-PANTS-BLACK",
                          quantity: 1,
                          item_price: 49.0,
                          currency: "USD",
                        },
                      ],
                    },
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
      body: JSON.stringify(orderPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    expect(createMsgSpy).toHaveBeenCalledTimes(1);
    const created = createMsgSpy.mock.calls[0][0];

    // Verify messageType is "order"
    expect(created.messageType).toBe("order");
    // Verify contentText is NOT the raw fallback "[order message]"
    expect(created.content).not.toBe("[order message]");
    expect(created.content).toContain("Order");
    expect(created.content).toContain("SKU-SHIRT-BLUE");
    expect(created.content).toContain("SKU-PANTS-BLACK");
    expect(created.content).toContain("Please pack with extra bubble wrap");

    // Verify structured order metadata is preserved
    expect(created.metadata?.order).toBeDefined();
    expect(created.metadata.order.catalogId).toBe("catalog-999");
    expect(created.metadata.order.items.length).toBe(2);
    expect(created.metadata.order.items[0].productRetailerId).toBe("SKU-SHIRT-BLUE");
  });

  // =========================================================================
  // SLICE 2: Inbound Interactive Location Request Response
  // =========================================================================
  it("correctly extracts interactive location_request_message responses", async () => {
    const locationInteractivePayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { phone_number_id: "phone-12345" },
                messages: [
                  {
                    from: "15551112233",
                    id: "wamid.interactive.loc.1",
                    timestamp: "1726359100",
                    type: "interactive",
                    interactive: {
                      type: "location_request_message",
                      location_request_message: {
                        latitude: 37.4842,
                        longitude: -122.1488,
                        name: "Meta Campus",
                        address: "1 Hacker Way, Menlo Park, CA",
                      },
                    },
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
      body: JSON.stringify(locationInteractivePayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    expect(createMsgSpy).toHaveBeenCalledTimes(1);
    const created = createMsgSpy.mock.calls[0][0];

    // Should not fall back to generic "Interactive Message"
    expect(created.content).toContain("Meta Campus");
    expect(created.content).toContain("1 Hacker Way");
    expect(created.metadata?.location).toBeDefined();
    expect(created.metadata.location.latitude).toBe(37.4842);
    expect(created.metadata.interactiveReply?.type).toBe("location_request_message");
  });

  // =========================================================================
  // SLICE 3: Inbound Unsupported Message & Message-Level Errors
  // =========================================================================
  it("captures unsupported message type errors and provides descriptive content", async () => {
    const unsupportedPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { phone_number_id: "phone-12345" },
                messages: [
                  {
                    from: "15551112233",
                    id: "wamid.unsupported.1",
                    timestamp: "1726359200",
                    type: "unsupported",
                    errors: [
                      {
                        code: 131051,
                        title: "Unsupported message type",
                        message: "Live location is not supported by WhatsApp Business Platform API.",
                      },
                    ],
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
      body: JSON.stringify(unsupportedPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    expect(createMsgSpy).toHaveBeenCalledTimes(1);
    const created = createMsgSpy.mock.calls[0][0];

    expect(created.content).toContain("Unsupported");
    expect(created.content).toContain("Live location is not supported");
    expect(created.metadata?.errors).toBeDefined();
    expect(created.metadata.errors[0].code).toBe(131051);
    expect(created.metadata?.isUnsupported).toBe(true);
  });

  it("translates generic 'Message type unknown' (code 131051) into actionable guidance", async () => {
    createMsgSpy.mockClear();
    const genericUnsupportedPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { phone_number_id: "phone-12345" },
                messages: [
                  {
                    from: "15551112233",
                    id: "wamid.unsupported.generic",
                    timestamp: "1726359205",
                    type: "unsupported",
                    unsupported: { type: "ephemeral" },
                    errors: [
                      {
                        code: 131051,
                        title: "Message type unknown",
                        message: "Message type is currently not supported.",
                      },
                    ],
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
      body: JSON.stringify(genericUnsupportedPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    expect(createMsgSpy).toHaveBeenCalledTimes(1);
    const created = createMsgSpy.mock.calls[0][0];

    expect(created.content).toContain("Unsupported");
    expect(created.content).toContain("Disappearing message not supported");
    expect(created.metadata?.isUnsupported).toBe(true);
    expect(created.metadata?.unsupportedSubtype).toBe("ephemeral");
  });

  // =========================================================================
  // SLICE 4: Top-Level Envelope Errors (value.errors[])
  // =========================================================================
  it("captures top-level envelope errors and emits real-time account status alert", async () => {
    const envelopeErrorPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: { phone_number_id: "phone-12345" },
                errors: [
                  {
                    code: 131031,
                    title: "Account has reached 24-hour limit",
                    message: "Account reached messaging limit tier. Cannot dispatch messages.",
                    error_data: { details: "Upgrade tier via Meta Business Manager" },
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
      body: JSON.stringify(envelopeErrorPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    // Verify publishRealtimeEvent was called with account:status and error details
    expect(pubSubSpy).toHaveBeenCalled();
    const alertCall = pubSubSpy.mock.calls.find(
      (call: any[]) => call[0] === "account:status" && call[2]?.type === "webhook_error"
    );
    expect(alertCall).toBeDefined();
    expect(alertCall[1]).toBe("user-tenant-1");
    expect(alertCall[2]?.errors[0]?.code).toBe(131031);
  });

  // =========================================================================
  // SLICE 5: Operational Lifecycle Webhooks
  // =========================================================================
  it("handles phone_number_name_update display name review events", async () => {
    const nameUpdatePayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "phone_number_name_update",
              value: {
                metadata: { phone_number_id: "phone-12345" },
                display_phone_number: "+15551234567",
                decision: "APPROVED",
                requested_verified_name: "DigitalDose Support",
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
      method: "POST",
      body: JSON.stringify(nameUpdatePayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    const alertCall = pubSubSpy.mock.calls.find(
      (call: any[]) => call[0] === "account:status" && call[2]?.type === "phone_number_name_update"
    );
    expect(alertCall).toBeDefined();
    expect(alertCall[2]?.decision).toBe("APPROVED");
    expect(alertCall[2]?.requestedVerifiedName).toBe("DigitalDose Support");
  });

  it("handles business_capability_update tier limit change events", async () => {
    const capabilityPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "business_capability_update",
              value: {
                metadata: { phone_number_id: "phone-12345" },
                max_daily_conversation_per_phone: 10000,
                max_phone_numbers_per_business: 5,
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
    expect(alertCall[2]?.maxDailyConversationPerPhone).toBe(10000);
  });

  it("handles account_alerts policy violation and warning events", async () => {
    const alertPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "account_alerts",
              value: {
                entity_type: "WABA",
                alert_type: "HIGH_SPAM_RATE",
                severity: "HIGH",
                description: "Spam complaint rate has exceeded recommended threshold.",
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
    expect(alertCall[2]?.severity).toBe("HIGH");
  });

  it("handles template_category_update reclassification events", async () => {
    const templatePayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "template_category_update",
              value: {
                message_template_id: "tmpl_123456",
                message_template_name: "order_confirmation",
                previous_category: "UTILITY",
                new_category: "MARKETING",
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
    expect(alertCall[2]?.templateId).toBe("tmpl_123456");
    expect(alertCall[2]?.newCategory).toBe("MARKETING");
  });
});
