import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as flowRouter from "@/lib/flows/flow-router";

describe("Webhook End-to-End Orchestration (POST /api/whatsapp/webhook)", () => {
  let routerSpy: any;
  let getCredsSpy: any;
  let getMsgSpy: any;
  let getContactSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;

  beforeEach(() => {
    // Mock credentials
    getCredsSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue({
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
    } as any);

    getMsgSpy = spyOn(queries, "getMessageByMetaId").mockResolvedValue(undefined as any);

    getContactSpy = spyOn(queries, "getContactByUserAndPhone").mockResolvedValue({
      id: "contact-1",
      userId: "user-tenant-1",
      name: "John Doe",
      phoneNumber: "+15559876543",
      category: "Lead",
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    getConvSpy = spyOn(queries, "getOrCreateConversation").mockResolvedValue({
      id: 101,
      userId: "user-tenant-1",
      customerPhoneNumber: "+15559876543",
      status: "open",
      unreadCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    createMsgSpy = spyOn(queries, "createMessage").mockResolvedValue({
      id: "msg-db-1",
      conversationId: 101,
      businessId: "user-tenant-1",
      direction: "inbound",
      messageType: "text",
      content: "Hello",
      status: "delivered",
      createdAt: new Date(),
    } as any);

    updateConvSpy = spyOn(queries, "updateConversationLastMessage").mockResolvedValue({
      id: 101,
      userId: "user-tenant-1",
      customerPhoneNumber: "+15559876543",
      status: "open",
      unreadCount: 1,
      lastMessage: "Hello",
      lastMessageAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    routerSpy = spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue({
      action: "flow_started",
      flowId: "flow-123",
      sessionId: "session-456",
    });
  });

  afterEach(() => {
    getCredsSpy?.mockRestore();
    getMsgSpy?.mockRestore();
    getContactSpy?.mockRestore();
    getConvSpy?.mockRestore();
    createMsgSpy?.mockRestore();
    updateConvSpy?.mockRestore();
    routerSpy?.mockRestore();
  });

  it("returns 200 and routes incoming text message through routeInboundCustomerMessage", async () => {
    const webhookPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551234567",
                  phone_number_id: "phone-12345",
                },
                contacts: [
                  {
                    profile: { name: "John Doe" },
                    wa_id: "15559876543",
                  },
                ],
                messages: [
                  {
                    from: "15559876543",
                    id: "wamid.HBgLMTU1NTk4NzY1NDM=",
                    timestamp: "1710000000",
                    text: { body: "Hello" },
                    type: "text",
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
      body: JSON.stringify(webhookPayload),
      headers: {
        "content-type": "application/json",
      },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    const json = await response.json();
    expect(json.success).toBe(true);

    // Verify router was called with correct parameters
    expect(routerSpy).toHaveBeenCalledTimes(1);
    const callArgs = routerSpy.mock.calls[0][0];
    expect(callArgs.userId).toBe("user-tenant-1");
    expect(callArgs.conversationId).toBe(101);
    expect(callArgs.contentText).toBe("Hello");
    expect(callArgs.customerPhoneNumber).toContain("15559876543");
  });

  it("handles interactive button reply messages correctly", async () => {
    const interactivePayload = {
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
                    from: "15559876543",
                    id: "wamid.HBgLMTU1NTk4NzY1NDQ=",
                    timestamp: "1710000010",
                    type: "interactive",
                    interactive: {
                      type: "button_reply",
                      button_reply: {
                        id: "btn_sales",
                        title: "Sales Inquiry",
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
      body: JSON.stringify(interactivePayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    expect(routerSpy).toHaveBeenCalledTimes(1);
    const callArgs = routerSpy.mock.calls[0][0];
    expect(callArgs.contentText).toBe("Sales Inquiry");
    expect(callArgs.interactiveReply).toEqual({
      type: "button_reply",
      id: "btn_sales",
      title: "Sales Inquiry",
    });
  });

  it("skips message routing if message already exists (idempotency)", async () => {
    // Simulate duplicate message
    getMsgSpy.mockResolvedValueOnce({
      id: "existing-msg-1",
      metaMessageId: "wamid.duplicate",
    } as any);

    const duplicatePayload = {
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
                    from: "15559876543",
                    id: "wamid.duplicate",
                    timestamp: "1710000020",
                    text: { body: "Duplicate message" },
                    type: "text",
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
      body: JSON.stringify(duplicatePayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    // Should NOT have called router for duplicate
    expect(routerSpy).toHaveBeenCalledTimes(0);
  });

  it("ignores non-whatsapp events gracefully with 200 received", async () => {
    const invalidPayload = {
      object: "facebook_page",
      entry: [],
    };

    const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
      method: "POST",
      body: JSON.stringify(invalidPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);
    const json = await response.json();
    expect(json.received).toBe(true);
    expect(routerSpy).toHaveBeenCalledTimes(0);
  });
});
