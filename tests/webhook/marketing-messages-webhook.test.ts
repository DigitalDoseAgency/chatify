import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

// Mock database state
const mockDb = {
  messages: new Map<string, any>(),
  campaignMessages: new Map<string, any>(),
  credentials: {
    id: "cred_mktg_1",
    userId: "user_mktg_tenant",
    phoneNumberId: "phone_mktg_101",
    displayPhoneNumber: "+15551112222",
    wabaId: "waba_mktg_202",
    accessToken: "EAAG_mock_token_mktg",
  },
};

mock.module("@/lib/db/queries", () => ({
  getBusinessCredentialsByPhoneNumberId: async (phoneId: string) => {
    return phoneId === "phone_mktg_101" ? mockDb.credentials : undefined;
  },
  getBusinessCredentialsByWabaId: async (wabaId: string) => {
    return wabaId === "waba_mktg_202" ? mockDb.credentials : undefined;
  },
  getMessageByMetaId: async (metaId: string) => {
    return mockDb.messages.get(metaId);
  },
  updateMessageStatus: async (
    metaMessageId: string,
    status: string,
    errorCode?: string,
    errorMessage?: string,
    statusMetadata?: Record<string, unknown>
  ) => {
    const existing = mockDb.messages.get(metaMessageId);
    if (!existing) return undefined;
    const updated = {
      ...existing,
      status,
      errorCode,
      errorMessage,
      metadata: { ...(existing.metadata || {}), ...(statusMetadata || {}) },
    };
    mockDb.messages.set(metaMessageId, updated);
    return updated;
  },
  getCampaignMessageByMetaId: async (metaId: string) => {
    return mockDb.campaignMessages.get(metaId);
  },
  updateCampaignMessageStatusByMetaId: async (
    metaId: string,
    status: any,
    _timestampKey?: string,
    errorMessage?: string,
    _timestamp?: Date
  ) => {
    const existing = mockDb.campaignMessages.get(metaId);
    if (!existing) return undefined;
    const updated = { ...existing, status, errorMessage };
    mockDb.campaignMessages.set(metaId, updated);
    return updated;
  },
  getContactByUserAndPhone: async () => undefined,
  createContact: async (d: any) => ({ id: "c1", ...d }),
  updateContact: async (_u: string, id: string, d: any) => ({ id, ...d }),
  getOrCreateConversation: async () => ({ id: 101, userId: "user_mktg_tenant" }),
  updateConversationLastMessage: async () => ({ id: 101 }),
  createMessage: async (d: any) => ({ id: "m1", ...d }),
  updateConversationReferral: async () => {},
  createWhatsAppOrder: async () => undefined,
}));

mock.module("@/lib/socket/server", () => ({
  emitNewMessage: () => {},
  emitMessageStatus: () => {},
  emitConversationUpdated: () => {},
  emitContactCreated: () => {},
  emitContactUpdated: () => {},
  emitOrderReceived: () => {},
}));

mock.module("@/lib/socket/redis-pubsub", () => ({
  publishRealtimeEvent: async () => {},
}));

import { POST } from "@/app/api/whatsapp/webhook/route";

describe("Ticket 03: Marketing Messages Webhook Statuses & Reclassification", () => {
  beforeEach(() => {
    mockDb.messages.clear();
    mockDb.campaignMessages.clear();
  });

  it("should process delivery receipts with origin.type: 'marketing_lite' and pricing.category: 'marketing_lite'", async () => {
    const wamid = "wamid.HBgLMktgTest123456789";
    mockDb.messages.set(wamid, {
      id: "uuid_msg_1",
      conversationId: 101,
      metaMessageId: wamid,
      status: "sent",
      direction: "outbound",
      metadata: {},
    });

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba_mktg_202",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551112222",
                  phone_number_id: "phone_mktg_101",
                },
                statuses: [
                  {
                    id: wamid,
                    status: "delivered",
                    timestamp: "1776315600",
                    recipient_id: "15559876543",
                    conversation: {
                      id: "conv_meta_999",
                      origin: {
                        type: "marketing_lite",
                      },
                    },
                    pricing: {
                      billable: true,
                      pricing_model: "PMP",
                      category: "marketing_lite",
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
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const updated = mockDb.messages.get(wamid);
    expect(updated).toBeDefined();
    expect(updated.status).toBe("delivered");
    expect(updated.metadata?.conversation?.originType).toBe("marketing_lite");
    expect(updated.metadata?.pricing?.category).toBe("marketing_lite");
    expect(updated.metadata?.pricing?.pricingModel).toBe("PMP");
  });

  it("should process template_category_update webhook events without error", async () => {
    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba_mktg_202",
          changes: [
            {
              field: "template_category_update",
              value: {
                message_template_id: "1234567890",
                message_template_name: "summer_flash_sale",
                previous_category: "UTILITY",
                current_category: "UTILITY",
                new_category: "MARKETING",
              },
            },
          ],
        },
      ],
    };

    const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.received).toBe(true);
  });
});
