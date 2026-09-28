import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as flowRouter from "@/lib/flows/flow-router";

describe("Webhook Batch Resilience & Per-Message Isolation", () => {
  let getCredsSpy: any;
  let getMsgSpy: any;
  let getContactSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;
  let routerSpy: any;

  beforeEach(() => {
    getCredsSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue({
      id: "cred-1",
      userId: "user-tenant-1",
      phoneNumberId: "phone-12345",
      wabaId: "waba-12345",
      accessToken: "meta-access-token",
    } as any);

    getMsgSpy = spyOn(queries, "getMessageByMetaId").mockResolvedValue(undefined as any);

    getContactSpy = spyOn(queries, "getContactByUserAndPhone").mockResolvedValue({
      id: "contact-1",
      userId: "user-tenant-1",
      name: "Customer One",
      phoneNumber: "+15559876543",
    } as any);

    getConvSpy = spyOn(queries, "getOrCreateConversation").mockResolvedValue({
      id: 101,
      userId: "user-tenant-1",
      customerPhoneNumber: "+15559876543",
      status: "open",
    } as any);

    updateConvSpy = spyOn(queries, "updateConversationLastMessage").mockResolvedValue({
      id: 101,
      userId: "user-tenant-1",
      customerPhoneNumber: "+15559876543",
      message: "Success message",
      unreadCount: 1,
      status: "open",
    } as any);

    routerSpy = spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue({
      handled: true,
      tier: "flow",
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

  it("continues processing remaining messages in batch if one message fails database insertion", async () => {
    let callCount = 0;
    createMsgSpy = spyOn(queries, "createMessage").mockImplementation(async (payload: any) => {
      callCount++;
      if (callCount === 1) {
        // First message fails due to unique constraint or DB error
        throw new Error('duplicate key value violates unique constraint "messages_meta_message_id_idx"');
      }
      return {
        id: "msg-db-2",
        conversationId: 101,
        businessId: "user-tenant-1",
        direction: "inbound",
        messageType: "text",
        content: payload.content,
        status: "delivered",
        createdAt: new Date(),
      } as any;
    });

    const payload = {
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
                  phone_number_id: "phone-12345",
                  display_phone_number: "+15551234567",
                },
                contacts: [
                  {
                    profile: { name: "Test User" },
                    wa_id: "15559876543",
                  },
                ],
                messages: [
                  {
                    from: "15559876543",
                    id: "wamid.FAIL_001",
                    timestamp: "1710000000",
                    type: "text",
                    text: { body: "Failing message 1" },
                  },
                  {
                    from: "15559876543",
                    id: "wamid.SUCCESS_002",
                    timestamp: "1710000001",
                    type: "text",
                    text: { body: "Succeeding message 2" },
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

    const data = await res.json();
    expect(data.received).toBe(true);

    // createMessage should have been called for BOTH messages even though the first threw
    expect(createMsgSpy).toHaveBeenCalledTimes(2);
  });
});
