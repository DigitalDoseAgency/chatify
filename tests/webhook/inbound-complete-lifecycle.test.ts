import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as flowRouter from "@/lib/flows/flow-router";
import * as redisPubSub from "@/lib/socket/redis-pubsub";

describe("End-to-End Inbound Message Ingestion & Verification (Ticket 05)", () => {
  let getCredsPhoneSpy: any;
  let getCredsWabaSpy: any;
  let getMsgSpy: any;
  let getContactSpy: any;
  let createContactSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;
  let updateStatusSpy: any;
  let routerSpy: any;
  let publishSpy: any;

  const mockCred = {
    id: "cred-live-1",
    userId: "tenant-owner-100",
    phoneNumberId: "phone-meta-12345",
    wabaId: "waba-meta-67890",
    accessToken: "test-meta-token",
    businessName: "Super Store",
    displayPhoneNumber: "+15551234567",
  };

  beforeEach(() => {
    getCredsPhoneSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue(mockCred as any);
    getCredsWabaSpy = spyOn(queries, "getBusinessCredentialsByWabaId").mockResolvedValue(mockCred as any);
    getMsgSpy = spyOn(queries, "getMessageByMetaId").mockResolvedValue(undefined as any);

    getContactSpy = spyOn(queries, "getContactByUserAndPhone").mockResolvedValue(undefined as any);
    createContactSpy = spyOn(queries, "createContact").mockResolvedValue({
      id: "contact-new-1",
      userId: "tenant-owner-100",
      name: "Alice Wonderland",
      phoneNumber: "+15559871111",
    } as any);

    getConvSpy = spyOn(queries, "getOrCreateConversation").mockResolvedValue({
      id: 501,
      userId: "tenant-owner-100",
      customerPhoneNumber: "+15559871111",
      status: "open",
      unreadCount: 0,
    } as any);

    createMsgSpy = spyOn(queries, "createMessage").mockResolvedValue({
      id: "msg-db-501",
      conversationId: 501,
      businessId: "tenant-owner-100",
      direction: "inbound",
      messageType: "text",
      content: "Can I get a product quote?",
      status: "delivered",
      metaMessageId: "wamid.ALICE_QUOTE_123",
      createdAt: new Date(),
    } as any);

    updateConvSpy = spyOn(queries, "updateConversationLastMessage").mockResolvedValue({
      id: 501,
      userId: "tenant-owner-100",
      lastMessage: "Can I get a product quote?",
    } as any);

    updateStatusSpy = spyOn(queries, "updateMessageStatus").mockResolvedValue({} as any);

    routerSpy = spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue({
      action: "ai_fallback",
      message: "AI reply generated",
    } as any);

    publishSpy = spyOn(redisPubSub, "publishRealtimeEvent").mockResolvedValue(true as any);
  });

  afterEach(() => {
    getCredsPhoneSpy?.mockRestore?.();
    getCredsWabaSpy?.mockRestore?.();
    getMsgSpy?.mockRestore?.();
    getContactSpy?.mockRestore?.();
    createContactSpy?.mockRestore?.();
    getConvSpy?.mockRestore?.();
    createMsgSpy?.mockRestore?.();
    updateConvSpy?.mockRestore?.();
    updateStatusSpy?.mockRestore?.();
    routerSpy?.mockRestore?.();
    publishSpy?.mockRestore?.();
  });

  it("ingests inbound text message, creates contact & conversation, and returns HTTP 200 within SLA", async () => {
    const startTime = Date.now();

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-67890",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551234567",
                  phone_number_id: "phone-meta-12345",
                },
                contacts: [
                  {
                    profile: { name: "Alice Wonderland" },
                    wa_id: "15559871111",
                  },
                ],
                messages: [
                  {
                    from: "15559871111",
                    id: "wamid.ALICE_QUOTE_123",
                    timestamp: "1726358400",
                    type: "text",
                    text: { body: "Can I get a product quote?" },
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
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    const duration = Date.now() - startTime;

    expect(res.status).toBe(200);
    expect(duration).toBeLessThan(1000); // Well under Meta's 20-second timeout

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.received).toBe(true);

    // Assert Contact was created with profile name
    expect(createContactSpy).toHaveBeenCalled();
    const contactArg = createContactSpy.mock.calls[0][0];
    expect(contactArg.name).toBe("Alice Wonderland");
    expect(contactArg.phoneNumber).toBe("+15559871111");

    // Assert Message was created with metaMessageId
    expect(createMsgSpy).toHaveBeenCalled();
    const msgArg = createMsgSpy.mock.calls[0][0];
    expect(msgArg.metaMessageId).toBe("wamid.ALICE_QUOTE_123");
    expect(msgArg.content).toBe("Can I get a product quote?");

    // Assert Flow/AI router was triggered
    expect(routerSpy).toHaveBeenCalled();
  });

  it("enforces idempotency: ignores duplicate Meta webhook delivery without double-inserting", async () => {
    // Simulate message already existing in DB from a previous attempt
    getMsgSpy.mockResolvedValueOnce({
      id: "msg-existing-99",
      conversationId: 501,
      metaMessageId: "wamid.ALICE_QUOTE_123",
      content: "Can I get a product quote?",
    } as any);

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-67890",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551234567",
                  phone_number_id: "phone-meta-12345",
                },
                messages: [
                  {
                    from: "15559871111",
                    id: "wamid.ALICE_QUOTE_123",
                    timestamp: "1726358400",
                    type: "text",
                    text: { body: "Can I get a product quote?" },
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
      headers: { "content-type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    // Database insert and flow router should NOT be called again
    expect(createMsgSpy).not.toHaveBeenCalled();
    expect(routerSpy).not.toHaveBeenCalled();
  });

  it("handles emoji reaction by updating target message without creating new chat bubbles", async () => {
    getMsgSpy.mockImplementation(async (id: string) => {
      if (id === "wamid.ORIGINAL_MESSAGE_001") {
        return {
          id: "msg-target-1",
          conversationId: 501,
          metaMessageId: "wamid.ORIGINAL_MESSAGE_001",
          status: "delivered",
          metadata: {},
        } as any;
      }
      return undefined;
    });

    const reactionPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-67890",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551234567",
                  phone_number_id: "phone-meta-12345",
                },
                messages: [
                  {
                    from: "15559871111",
                    id: "wamid.REACTION_MSG_001",
                    timestamp: "1726358500",
                    type: "reaction",
                    reaction: {
                      message_id: "wamid.ORIGINAL_MESSAGE_001",
                      emoji: "👍",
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
      headers: { "content-type": "application/json" },
      body: JSON.stringify(reactionPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    // Must NOT create a new message bubble
    expect(createMsgSpy).not.toHaveBeenCalled();

    // Must update status/metadata of target message
    expect(updateStatusSpy).toHaveBeenCalled();
    const updateArg = updateStatusSpy.mock.calls[0];
    expect(updateArg[0]).toBe("wamid.ORIGINAL_MESSAGE_001");
    expect(updateArg[4]?.reactions?.[0]?.emoji).toBe("👍");
  });
});
