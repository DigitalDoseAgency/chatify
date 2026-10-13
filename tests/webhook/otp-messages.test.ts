import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

// Mock database state
const mockDb = {
  messages: new Map<string, any>(),
  conversations: new Map<string, any>(),
  contacts: new Map<string, any>(),
  tenants: new Map<string, any>([
    [
      "phone_1001",
      {
        id: "cred_tenant_1",
        userId: "user_tenant_1",
        phoneNumberId: "phone_1001",
        displayPhoneNumber: "+15550001111",
        wabaId: "waba_2002",
        accessToken: "EAAG_mock_token_tenant1",
      },
    ],
    [
      "phone_9999",
      {
        id: "cred_tenant_2",
        userId: "user_tenant_2",
        phoneNumberId: "phone_9999",
        displayPhoneNumber: "+15550009999",
        wabaId: "waba_9999",
        accessToken: "EAAG_mock_token_tenant2",
      },
    ],
  ]),
};

import * as actualQueries from "@/lib/db/queries";

mock.module("@/lib/db/queries", () => ({
  ...actualQueries,
  getBusinessCredentialsByPhoneNumberId: async (phoneId: string) => {
    return mockDb.tenants.get(phoneId);
  },
  getBusinessCredentialsByWabaId: async (wabaId: string) => {
    for (const cred of mockDb.tenants.values()) {
      if (cred.wabaId === wabaId) return cred;
    }
    return undefined;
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
    const cleanDigits = customerPhone.replace(/\D/g, "");
    const key = `${userId}:${cleanDigits}`;
    if (mockDb.conversations.has(key)) {
      return mockDb.conversations.get(key);
    }
    const conv = {
      id: Math.floor(Math.random() * 100000) + 1,
      userId,
      customerPhoneNumber: `+${cleanDigits}`,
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
    for (const [key, conv] of mockDb.conversations.entries()) {
      if (conv.id === convId) {
        conv.message = message;
        conv.lastMessageAt = new Date();
        if (incrementUnread) conv.unreadCount = (conv.unreadCount || 0) + 1;
        return conv;
      }
    }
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

function createWebhookPostRequest(payload: any) {
  return new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
}

describe("WhatsApp Inbound OTP Messages & Webhook Resilience Regression Suite", () => {
  beforeEach(() => {
    mockDb.messages.clear();
    mockDb.conversations.clear();
    mockDb.contacts.clear();
  });

  // -------------------------------------------------------------------------
  // Handshake Verification
  // -------------------------------------------------------------------------
  it("0. Webhook handshake verification endpoint (GET) returns challenge correctly", async () => {
    const { GET } = await import("@/app/api/whatsapp/webhook/route");
    const prevToken = process.env.META_WEBHOOK_VERIFY_TOKEN;
    process.env.META_WEBHOOK_VERIFY_TOKEN = "test_handshake_verify_token";

    try {
      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=test_handshake_verify_token&hub.challenge=CHALLENGE_98765"
      );
      const res = await GET(req);
      expect(res.status).toBe(200);
      const body = await res.text();
      expect(body).toBe("CHALLENGE_98765");
    } finally {
      process.env.META_WEBHOOK_VERIFY_TOKEN = prevToken;
    }
  });

  // -------------------------------------------------------------------------
  // 1. Normal text message: "Your OTP is 123456"
  // -------------------------------------------------------------------------
  it("1. Normal text message: 'Your OTP is 123456' is extracted, saved, and not marked unsupported", async () => {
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
                contacts: [{ profile: { name: "Bank Verification" }, wa_id: "16505559876" }],
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.otp.normal.1",
                    timestamp: "1749416501",
                    type: "text",
                    text: { body: "Your OTP is 123456" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const res = await POST(createWebhookPostRequest(payload));
    expect(res.status).toBe(200);

    const stored = mockDb.messages.get("wamid.otp.normal.1");
    expect(stored).toBeDefined();
    expect(stored.direction).toBe("inbound");
    expect(stored.messageType).toBe("text");
    expect(stored.content).toBe("Your OTP is 123456");
    expect(stored.metadata?.isUnsupported).toBeUndefined();
    expect(stored.businessId).toBe("user_tenant_1");
  });

  // -------------------------------------------------------------------------
  // 2. Numeric-only message: "012345" (preserves leading zero)
  // -------------------------------------------------------------------------
  it("2. Numeric-only message: '012345' preserves leading zeros without coercion to number", async () => {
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
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.otp.numeric.012345",
                    timestamp: "1749416502",
                    type: "text",
                    text: { body: "012345" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const res = await POST(createWebhookPostRequest(payload));
    expect(res.status).toBe(200);

    const stored = mockDb.messages.get("wamid.otp.numeric.012345");
    expect(stored).toBeDefined();
    expect(stored.content).toBe("012345");
    expect(typeof stored.content).toBe("string");
    expect(stored.messageType).toBe("text");
  });

  // -------------------------------------------------------------------------
  // 3. Text message containing punctuation and Unicode
  // -------------------------------------------------------------------------
  it("3. Text message containing punctuation and Unicode preserves symbols and text exactly", async () => {
    const { POST } = await import("@/app/api/whatsapp/webhook/route");
    const unicodeText = "🔒 Your verification code is 849-201! Valid for 10 mins. Do not share.";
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
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.otp.unicode.punctuation",
                    timestamp: "1749416503",
                    type: "text",
                    text: { body: unicodeText },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const res = await POST(createWebhookPostRequest(payload));
    expect(res.status).toBe(200);

    const stored = mockDb.messages.get("wamid.otp.unicode.punctuation");
    expect(stored).toBeDefined();
    expect(stored.content).toBe(unicodeText);
  });

  // -------------------------------------------------------------------------
  // 4. Actual unsupported-message event with error object (e.g. 131051)
  // -------------------------------------------------------------------------
  it("4. Actual unsupported-message event (code 131051) preserves error metadata and provides clear diagnosis", async () => {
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
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.unsupported.b2b.template",
                    timestamp: "1749416504",
                    type: "unsupported",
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

    const res = await POST(createWebhookPostRequest(payload));
    expect(res.status).toBe(200);

    const stored = mockDb.messages.get("wamid.unsupported.b2b.template");
    expect(stored).toBeDefined();
    expect(stored.messageType).toBe("unsupported");
    expect(stored.content).toContain("Unsupported message");
    expect(stored.content).toContain("131051");
    expect(stored.metadata?.isUnsupported).toBe(true);
    expect(stored.metadata?.errorCode).toBe("131051");
    expect(stored.metadata?.errors).toBeDefined();
    expect(stored.metadata.errors[0].code).toBe(131051);
  });

  // -------------------------------------------------------------------------
  // 5. Missing or unknown message type
  // -------------------------------------------------------------------------
  it("5. Missing or unknown message type: infers text from msg.text and gracefully falls back for unknown types", async () => {
    const { POST } = await import("@/app/api/whatsapp/webhook/route");

    // Case A: msg.type is missing, but msg.text is present
    const payloadMissingType = {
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
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.missing.type.text",
                    timestamp: "1749416505",
                    text: { body: "Your OTP is 998877" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const resA = await POST(createWebhookPostRequest(payloadMissingType));
    expect(resA.status).toBe(200);
    const storedA = mockDb.messages.get("wamid.missing.type.text");
    expect(storedA).toBeDefined();
    expect(storedA.messageType).toBe("text");
    expect(storedA.content).toBe("Your OTP is 998877");

    // Case B: Future unknown type
    const payloadUnknownType = {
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
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.future.unknown.1",
                    timestamp: "1749416506",
                    type: "future_meta_feature",
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const resB = await POST(createWebhookPostRequest(payloadUnknownType));
    expect(resB.status).toBe(200);
    const storedB = mockDb.messages.get("wamid.future.unknown.1");
    expect(storedB).toBeDefined();
    expect(storedB.content).toBe("[future_meta_feature message]");
  });

  // -------------------------------------------------------------------------
  // 6. Interactive button and list replies
  // -------------------------------------------------------------------------
  it("6. Interactive button and list replies correctly extract title/payload", async () => {
    const { POST } = await import("@/app/api/whatsapp/webhook/route");

    // Case A: Interactive button_reply (e.g. from an OTP authentication button)
    const payloadBtnReply = {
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
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.interactive.btn.1",
                    timestamp: "1749416507",
                    type: "interactive",
                    interactive: {
                      type: "button_reply",
                      button_reply: {
                        id: "copy_code_btn",
                        title: "Copy 741852",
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

    const resA = await POST(createWebhookPostRequest(payloadBtnReply));
    expect(resA.status).toBe(200);
    const storedA = mockDb.messages.get("wamid.interactive.btn.1");
    expect(storedA).toBeDefined();
    expect(storedA.content).toBe("Copy 741852");
    expect(storedA.metadata?.interactiveReply?.type).toBe("button_reply");

    // Case B: type === 'button' (quick reply)
    const payloadQuickReply = {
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
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.button.quick.1",
                    timestamp: "1749416508",
                    type: "button",
                    button: {
                      text: "Confirm OTP",
                      payload: "OTP_PAYLOAD_852963",
                    },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const resB = await POST(createWebhookPostRequest(payloadQuickReply));
    expect(resB.status).toBe(200);
    const storedB = mockDb.messages.get("wamid.button.quick.1");
    expect(storedB).toBeDefined();
    expect(storedB.content).toBe("Confirm OTP");
    expect(storedB.metadata?.interactiveReply?.payload).toBe("OTP_PAYLOAD_852963");
  });

  // -------------------------------------------------------------------------
  // 7. Webhook containing multiple messages in a single batch
  // -------------------------------------------------------------------------
  it("7. Webhook containing multiple messages processes all items in sequence", async () => {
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
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.batch.1",
                    timestamp: "1749416509",
                    type: "text",
                    text: { body: "Your login code is 112233" },
                  },
                  {
                    from: "16505559876",
                    id: "wamid.batch.2",
                    timestamp: "1749416510",
                    type: "text",
                    text: { body: "005544" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const res = await POST(createWebhookPostRequest(payload));
    expect(res.status).toBe(200);

    const msg1 = mockDb.messages.get("wamid.batch.1");
    const msg2 = mockDb.messages.get("wamid.batch.2");
    expect(msg1).toBeDefined();
    expect(msg2).toBeDefined();
    expect(msg1.content).toBe("Your login code is 112233");
    expect(msg2.content).toBe("005544");
  });

  // -------------------------------------------------------------------------
  // 8. Webhook containing status updates but no incoming messages
  // -------------------------------------------------------------------------
  it("8. Webhook containing status updates but no incoming messages does not create phantom messages", async () => {
    const { POST } = await import("@/app/api/whatsapp/webhook/route");

    // Pre-insert an outbound message
    mockDb.messages.set("wamid.outbound.otp.1", {
      id: "db_msg_outbound_1",
      conversationId: 55,
      direction: "outbound",
      status: "sent",
      metaMessageId: "wamid.outbound.otp.1",
      content: "Your OTP is 123456",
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
                    id: "wamid.outbound.otp.1",
                    status: "delivered",
                    timestamp: "1749416511",
                    recipient_id: "16505559876",
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const initialMessageCount = mockDb.messages.size;
    const res = await POST(createWebhookPostRequest(payload));
    expect(res.status).toBe(200);

    // No new messages should have been inserted
    expect(mockDb.messages.size).toBe(initialMessageCount);
    const updated = mockDb.messages.get("wamid.outbound.otp.1");
    expect(updated.status).toBe("delivered");
  });

  // -------------------------------------------------------------------------
  // 9. Duplicate delivery of the same Meta message ID (Deduplication)
  // -------------------------------------------------------------------------
  it("9. Duplicate delivery of the same Meta message ID is skipped safely on webhook retry", async () => {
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
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.retry.test.otp",
                    timestamp: "1749416512",
                    type: "text",
                    text: { body: "Your OTP code is 456789" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    // First delivery
    const res1 = await POST(createWebhookPostRequest(payload));
    expect(res1.status).toBe(200);
    const initialDbMsgId = mockDb.messages.get("wamid.retry.test.otp")?.id;
    expect(initialDbMsgId).toBeDefined();

    // Second delivery (simulating Meta webhook retry)
    const res2 = await POST(createWebhookPostRequest(payload));
    expect(res2.status).toBe(200);

    // Verify the record was not replaced or duplicated
    const finalDbMsg = mockDb.messages.get("wamid.retry.test.otp");
    expect(finalDbMsg.id).toBe(initialDbMsgId);
  });

  // -------------------------------------------------------------------------
  // 10. Correct tenant and WhatsApp phone-number association
  // -------------------------------------------------------------------------
  it("10. Inbound OTP is associated with the exact tenant matching the destination phone_number_id", async () => {
    const { POST } = await import("@/app/api/whatsapp/webhook/route");

    // Message targeted at tenant 2 (phone_9999 -> user_tenant_2)
    const payloadTenant2 = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba_9999",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "15550009999",
                  phone_number_id: "phone_9999",
                },
                messages: [
                  {
                    from: "16505559876",
                    id: "wamid.tenant2.otp.1",
                    timestamp: "1749416513",
                    type: "text",
                    text: { body: "Tenant 2 OTP: 334455" },
                  },
                ],
              },
            },
          ],
        },
      ],
    };

    const res = await POST(createWebhookPostRequest(payloadTenant2));
    expect(res.status).toBe(200);

    const storedTenant2 = mockDb.messages.get("wamid.tenant2.otp.1");
    expect(storedTenant2).toBeDefined();
    expect(storedTenant2.businessId).toBe("user_tenant_2");
    expect(storedTenant2.content).toBe("Tenant 2 OTP: 334455");

    // Ensure conversation was isolated to user_tenant_2
    const convKey = `user_tenant_2:16505559876`;
    const conv = mockDb.conversations.get(convKey);
    expect(conv).toBeDefined();
    expect(conv.userId).toBe("user_tenant_2");
  });
});
