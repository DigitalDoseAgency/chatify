import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as serverSocket from "@/lib/socket/server";
import * as redisPubSub from "@/lib/socket/redis-pubsub";

describe("Webhook Realtime Status Updates via Redis Pub/Sub", () => {
  let getCredsSpy: any;
  let getMsgSpy: any;
  let getContactSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;
  let updateStatusSpy: any;
  let emitStatusSpy: any;
  let emitNewMsgSpy: any;
  let emitConvUpdatedSpy: any;
  let publishRealtimeSpy: any;

  beforeEach(() => {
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
      name: "Jane Doe",
      phoneNumber: "+15559876543",
      category: "Customer",
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    getConvSpy = spyOn(queries, "getOrCreateConversation").mockResolvedValue({
      id: 202,
      userId: "user-tenant-1",
      customerPhoneNumber: "+15559876543",
      status: "open",
      unreadCount: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    createMsgSpy = spyOn(queries, "createMessage").mockImplementation(async (data: any) => ({
      id: "msg-db-inbound-1",
      ...data,
      createdAt: data.createdAt || new Date(),
    }));

    updateConvSpy = spyOn(queries, "updateConversationLastMessage").mockResolvedValue({
      id: 202,
      userId: "user-tenant-1",
      customerPhoneNumber: "+15559876543",
      status: "open",
      unreadCount: 1,
      message: "Customer reply",
      lastMessageAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    } as any);

    spyOn(queries, "getCampaignMessageByMetaId").mockResolvedValue(undefined as any);

    updateStatusSpy = spyOn(queries, "updateMessageStatus").mockResolvedValue({
      id: "msg-db-outbound-1",
      conversationId: 202,
      metaMessageId: "wamid.outbound.789",
      status: "delivered",
    } as any);

    emitStatusSpy = spyOn(serverSocket, "emitMessageStatus");
    emitNewMsgSpy = spyOn(serverSocket, "emitNewMessage");
    emitConvUpdatedSpy = spyOn(serverSocket, "emitConversationUpdated");
    publishRealtimeSpy = spyOn(redisPubSub, "publishRealtimeEvent").mockResolvedValue(true);
  });

  afterEach(() => {
    getCredsSpy?.mockRestore();
    getMsgSpy?.mockRestore();
    getContactSpy?.mockRestore();
    getConvSpy?.mockRestore();
    createMsgSpy?.mockRestore();
    updateConvSpy?.mockRestore();
    updateStatusSpy?.mockRestore();
    emitStatusSpy?.mockRestore();
    emitNewMsgSpy?.mockRestore();
    emitConvUpdatedSpy?.mockRestore();
    publishRealtimeSpy?.mockRestore();
  });

  it("triggers realtime emitMessageStatus when delivery receipt arrives", async () => {
    const statusPayload = {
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
                statuses: [
                  {
                    id: "wamid.outbound.789",
                    status: "delivered",
                    timestamp: "1726359000",
                    recipient_id: "15559876543",
                    conversation: {
                      id: "meta-conv-999",
                      origin: { type: "service" },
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
      body: JSON.stringify(statusPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    // 1. updateMessageStatus must have been called
    expect(updateStatusSpy).toHaveBeenCalledTimes(1);
    expect(updateStatusSpy.mock.calls[0][0]).toBe("wamid.outbound.789");
    expect(updateStatusSpy.mock.calls[0][1]).toBe("delivered");

    // 2. emitMessageStatus must have been invoked for realtime delivery
    expect(emitStatusSpy).toHaveBeenCalledTimes(1);
    const [userId, convId, metaMsgId, newStatus] = emitStatusSpy.mock.calls[0];
    expect(userId).toBe("user-tenant-1");
    expect(convId).toBe(202);
    expect(metaMsgId).toBe("wamid.outbound.789");
    expect(newStatus).toBe("delivered");
  });

  it("propagates error details in realtime emitMessageStatus when message fails", async () => {
    updateStatusSpy.mockResolvedValue({
      id: "msg-db-outbound-failed",
      conversationId: 202,
      metaMessageId: "wamid.outbound.failed",
      status: "failed",
    } as any);

    const failedPayload = {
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
                statuses: [
                  {
                    id: "wamid.outbound.failed",
                    status: "failed",
                    timestamp: "1726359100",
                    recipient_id: "15559876543",
                    errors: [
                      {
                        code: 131047,
                        title: "Re-engagement message",
                        message: "Service window expired",
                        error_data: {
                          details: "24-hour customer service window expired",
                        },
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
      body: JSON.stringify(failedPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    expect(emitStatusSpy).toHaveBeenCalledTimes(1);
    const [userId, convId, metaMsgId, newStatus, errCode, errMsg] = emitStatusSpy.mock.calls[0];
    expect(userId).toBe("user-tenant-1");
    expect(convId).toBe(202);
    expect(metaMsgId).toBe("wamid.outbound.failed");
    expect(newStatus).toBe("failed");
    expect(errCode).toBe("131047");
    expect(errMsg).toContain("24-hour customer service window expired");
  });

  it("triggers realtime emitNewMessage and emitConversationUpdated on inbound message", async () => {
    const inboundPayload = {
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
                    id: "wamid.inbound.realtime.1",
                    timestamp: "1726359200",
                    text: { body: "Customer reply" },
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
      body: JSON.stringify(inboundPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    expect(emitNewMsgSpy).toHaveBeenCalledTimes(1);
    const [userId, convId, messagePayload] = emitNewMsgSpy.mock.calls[0];
    expect(userId).toBe("user-tenant-1");
    expect(convId).toBe(202);
    expect(messagePayload.content).toBe("Customer reply");
    expect(messagePayload.direction).toBe("inbound");

    expect(emitConvUpdatedSpy).toHaveBeenCalledTimes(1);
  });
});
