import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

// Mock database queries
const mockDb = {
  messages: new Map<string, any>(),
  conversations: new Map<string, any>(),
  contacts: new Map<string, any>(),
  credentials: {
    id: "cred_123",
    userId: "user_tenant_1",
    phoneNumberId: "phone_1001",
    displayPhoneNumber: "+15550001111",
    wabaId: "waba_2002",
    accessToken: "EAAG_mock_token",
  },
};

import * as actualQueries from "@/lib/db/queries";

mock.module("@/lib/db/queries", () => ({
  ...actualQueries,
  getBusinessCredentialsByPhoneNumberId: async (phoneId: string) => {
    return phoneId === "phone_1001" ? mockDb.credentials : undefined;
  },
  getBusinessCredentialsByWabaId: async (wabaId: string) => {
    return wabaId === "waba_2002" ? mockDb.credentials : undefined;
  },
  getContactByUserAndPhone: async (userId: string, phone: string) => {
    return mockDb.contacts.get(`${userId}:${phone}`);
  },
  createContact: async (data: any) => {
    const contact = { id: `contact_${Date.now()}`, ...data };
    mockDb.contacts.set(`${data.userId}:${data.phoneNumber.replace(/\D/g, "")}`, contact);
    return contact;
  },
  updateContact: async (userId: string, id: string, data: any) => {
    return { id, ...data };
  },
  getOrCreateConversation: async (userId: string, customerPhone: string, initialMessage?: string) => {
    const key = `${userId}:${customerPhone.replace(/\D/g, "")}`;
    if (mockDb.conversations.has(key)) {
      return mockDb.conversations.get(key);
    }
    const conv = {
      id: Math.floor(Math.random() * 10000) + 1,
      userId,
      customerPhoneNumber: `+${customerPhone.replace(/\D/g, "")}`,
      message: initialMessage || "",
      unreadCount: 0,
      createdAt: new Date(),
      lastMessageAt: new Date(),
    };
    mockDb.conversations.set(key, conv);
    return conv;
  },
  updateConversationLastMessage: async (
    convId: number,
    message: string,
    incrementUnread: boolean,
    msgType?: string,
    metaMessageId?: string
  ) => {
    return { id: convId, message, lastMessageAt: new Date() };
  },
  getMessageByMetaId: async (metaId: string) => {
    return mockDb.messages.get(metaId);
  },
  createMessage: async (data: any) => {
    const msg = {
      id: `msg_${Date.now()}_${Math.random()}`,
      ...data,
    };
    if (data.metaMessageId) {
      mockDb.messages.set(data.metaMessageId, msg);
    }
    return msg;
  },
  updateMessageStatus: async (
    metaId: string,
    status: string,
    errorCode?: string,
    errorMessage?: string,
    metadata?: any
  ) => {
    const existing = mockDb.messages.get(metaId);
    if (!existing) return undefined;
    const updated = {
      ...existing,
      status,
      errorCode,
      errorMessage,
      metadata: { ...(existing.metadata || {}), ...(metadata || {}) },
    };
    mockDb.messages.set(metaId, updated);
    return updated;
  },
  updateConversationReferral: async () => {},
  getCampaignMessageByMetaId: async () => undefined,
  updateCampaignMessageStatusByMetaId: async () => {},
  createWhatsAppOrder: async (data: any) => ({ id: `order_${Date.now()}`, ...data }),
  getActiveFlowSession: async () => null,
  updateFlowSessionState: async () => {},
}));

mock.module("@/lib/flows/flow-router", () => ({
  routeInboundCustomerMessage: async () => ({ handled: true }),
}));

mock.module("@/lib/socket/server", () => ({
  emitNewMessage: () => {},
  emitMessageStatus: () => {},
  emitConversationUpdated: () => {},
  emitContactCreated: () => {},
  emitContactUpdated: () => {},
  emitContactDeleted: () => {},
  emitOrderReceived: () => {},
  emitAgentTyping: () => {},
}));

mock.module("@/lib/socket/redis-pubsub", () => ({
  publishRealtimeEvent: async () => {},
}));

mock.module("@/lib/meta/background-worker", () => ({
  scheduleBackgroundTask: (_id: string, fn: () => Promise<void>) => {
    fn().catch(() => {});
  },
}));

describe("Meta WhatsApp Messages Webhook - Inbound, Outbound & Status Receipts", () => {
  beforeEach(() => {
    mockDb.messages.clear();
    mockDb.conversations.clear();
    mockDb.contacts.clear();
  });

  it("should process inbound text message and store metaMessageId and direction=inbound", async () => {
    const { POST } = await import("@/app/api/whatsapp/webhook/route");

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba_2002",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "15550001111",
                  phone_number_id: "phone_1001",
                },
                contacts: [
                  {
                    profile: { name: "Alice Customer" },
                    wa_id: "16505559876",
                  },
                ],
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.HBgLMTY1MDU1NTk4NzY=",
                    timestamp: "1749416383",
                    type: "text",
                    text: { body: "Can I get pricing for the premium plan?" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost/api/whatsapp/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const stored = mockDb.messages.get("wamid.HBgLMTY1MDU1NTk4NzY=");
    expect(stored).toBeDefined();
    expect(stored.direction).toBe("inbound");
    expect(stored.content).toBe("Can I get pricing for the premium plan?");
    expect(stored.metaMessageId).toBe("wamid.HBgLMTY1MDU1NTk4NzY=");
    expect(stored.status).toBe("delivered");
  });

  it("should process companion device echo (smb_message_echoes) as direction=outbound", async () => {
    const { POST } = await import("@/app/api/whatsapp/webhook/route");

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba_2002",
          changes: [
            {
              field: "smb_message_echoes",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "15550001111",
                  phone_number_id: "phone_1001",
                },
                smb_message_echoes: {
                  from: "15550001111",
                  to: "16505559876",
                  id: "wamid.HBgLMjEwNTEyMzQ1NgA=",
                  timestamp: "1749416400",
                  type: "text",
                  text: { body: "Sure, our premium plan is $49/month." },
                },
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost/api/whatsapp/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const stored = mockDb.messages.get("wamid.HBgLMjEwNTEyMzQ1NgA=");
    expect(stored).toBeDefined();
    expect(stored.direction).toBe("outbound");
    expect(stored.content).toBe("Sure, our premium plan is $49/month.");
    expect(stored.metadata?.isEcho).toBe(true);
  });

  it("should update message status to read when read status receipt arrives", async () => {
    const { POST } = await import("@/app/api/whatsapp/webhook/route");

    // Pre-insert outbound message
    mockDb.messages.set("wamid.outbound_test_1", {
      id: "msg_out_1",
      conversationId: 99,
      direction: "outbound",
      status: "delivered",
      metaMessageId: "wamid.outbound_test_1",
      content: "Hello from agent",
    });

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba_2002",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "15550001111",
                  phone_number_id: "phone_1001",
                },
                statuses: [
                  {
                    id: "wamid.outbound_test_1",
                    status: "read",
                    timestamp: "1749416420",
                    recipient_id: "16505559876",
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost/api/whatsapp/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const updated = mockDb.messages.get("wamid.outbound_test_1");
    expect(updated).toBeDefined();
    expect(updated.status).toBe("read");
  });

  it("should capture error details on failed status receipt", async () => {
    const { POST } = await import("@/app/api/whatsapp/webhook/route");

    mockDb.messages.set("wamid.fail_test_1", {
      id: "msg_out_2",
      conversationId: 99,
      direction: "outbound",
      status: "sent",
      metaMessageId: "wamid.fail_test_1",
      content: "Marketing message",
    });

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba_2002",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "15550001111",
                  phone_number_id: "phone_1001",
                },
                statuses: [
                  {
                    id: "wamid.fail_test_1",
                    status: "failed",
                    timestamp: "1749416450",
                    recipient_id: "16505559876",
                    errors: [
                      {
                        code: 131047,
                        title: "Re-engagement message",
                        message: "More than 24 hours have passed since the customer last replied.",
                        error_data: { details: "24-hour service window expired" },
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

    const req = new NextRequest("http://localhost/api/whatsapp/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const failed = mockDb.messages.get("wamid.fail_test_1");
    expect(failed).toBeDefined();
    expect(failed.status).toBe("failed");
    expect(failed.errorCode).toBe("131047");
    expect(failed.errorMessage).toContain("24-hour service window expired");
  });
});
