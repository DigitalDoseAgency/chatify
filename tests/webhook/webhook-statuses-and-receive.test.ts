import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as flowRouter from "@/lib/flows/flow-router";
import * as campaignQueries from "@/lib/db/queries/campaign-messages";

describe("Webhook Message Receive & Status Receipts Suite", () => {
  let routerSpy: any;
  let getCredsSpy: any;
  let getMsgSpy: any;
  let getContactSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;
  let updateStatusSpy: any;
  let getCampMsgSpy: any;
  let updateCampStatusSpy: any;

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

    createMsgSpy = spyOn(queries, "createMessage").mockImplementation(async (data: any) => ({
      id: "msg-db-1",
      ...data,
      createdAt: data.createdAt || new Date(),
    }));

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

    updateStatusSpy = spyOn(queries, "updateMessageStatus").mockResolvedValue({
      id: "msg-db-1",
      conversationId: 101,
      metaMessageId: "wamid.outbound123",
      status: "delivered",
    } as any);

    getCampMsgSpy = spyOn(campaignQueries, "getCampaignMessageByMetaId").mockResolvedValue(undefined);
    updateCampStatusSpy = spyOn(campaignQueries, "updateCampaignMessageStatusByMetaId").mockResolvedValue(undefined as any);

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
    updateStatusSpy?.mockRestore();
    routerSpy?.mockRestore();
    getCampMsgSpy?.mockRestore();
    updateCampStatusSpy?.mockRestore();
  });

  it("ensures inbound messages are saved with metaMessageId and authoritative timestamp", async () => {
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
                metadata: { phone_number_id: "phone-12345" },
                messages: [
                  {
                    from: "15559876543",
                    id: "wamid.inbound.test.999",
                    timestamp: "1726358400",
                    text: { body: "Hello with timestamp" },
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
      body: JSON.stringify(payload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    expect(createMsgSpy).toHaveBeenCalledTimes(1);
    const createdArgs = createMsgSpy.mock.calls[0][0];

    // Assert that metaMessageId is passed to createMessage (BUG #1 FIX)
    expect(createdArgs.metaMessageId).toBe("wamid.inbound.test.999");
    expect(createdArgs.whatsappMessageId).toBe("wamid.inbound.test.999");

    // Assert that authoritative timestamp is used (BUG #3 FIX)
    expect(createdArgs.createdAt).toBeInstanceOf(Date);
    expect(createdArgs.createdAt.getTime()).toBe(1726358400 * 1000);
  });

  it("handles emoji reactions without creating phantom chat messages or routing to flow", async () => {
    // Target message to which user reacts
    getMsgSpy.mockImplementation(async (id: string) => {
      if (id === "wamid.target.123") {
        return {
          id: "msg-target-1",
          conversationId: 101,
          metaMessageId: "wamid.target.123",
          status: "delivered",
          metadata: { reactions: [] },
        } as any;
      }
      return undefined;
    });

    const reactionPayload = {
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
                    id: "wamid.reaction.1",
                    timestamp: "1726358450",
                    type: "reaction",
                    reaction: {
                      message_id: "wamid.target.123",
                      emoji: "❤️",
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
      body: JSON.stringify(reactionPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    // Target message reaction should be updated
    expect(updateStatusSpy).toHaveBeenCalled();
    const updateArgs = updateStatusSpy.mock.calls[0];
    expect(updateArgs[0]).toBe("wamid.target.123");
    expect(updateArgs[4]?.reactions).toEqual([
      { from: "15559876543", emoji: "❤️", timestamp: "1726358450" },
    ]);

    // Critical: Reaction must NOT create a new chat message row in messages table (BUG #2 FIX)
    expect(createMsgSpy).toHaveBeenCalledTimes(0);

    // Reaction must NOT trigger the flow router or chatbot (BUG #2 FIX)
    expect(routerSpy).toHaveBeenCalledTimes(0);

    // Reaction must NOT update conversation lastMessage snippet (BUG #2 FIX)
    expect(updateConvSpy).toHaveBeenCalledTimes(0);
  });

  it("extracts full error_data.details when message delivery status is failed", async () => {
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
                    id: "wamid.failed.123",
                    status: "failed",
                    timestamp: "1726358500",
                    recipient_id: "15559876543",
                    errors: [
                      {
                        code: 131047,
                        title: "Re-engagement message",
                        message: "Service window expired",
                        error_data: {
                          details: "More than 24 hours have passed since the customer last replied.",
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

    expect(updateStatusSpy).toHaveBeenCalledTimes(1);
    const [metaId, status, errCode, errMsg, statusMeta] = updateStatusSpy.mock.calls[0];
    expect(metaId).toBe("wamid.failed.123");
    expect(status).toBe("failed");
    expect(errCode).toBe("131047");
    // Ensure error_data.details is captured in error message (BUG #6 FIX)
    expect(errMsg).toContain("More than 24 hours have passed");
    expect(statusMeta?.statusTimestamp).toBe("1726358500");
    expect(statusMeta?.recipientId).toBe("15559876543");
  });

  it("updates broadcast campaign_messages when status receipt matches a campaign message", async () => {
    getCampMsgSpy = spyOn(campaignQueries, "getCampaignMessageByMetaId").mockResolvedValue({
      id: "camp-msg-1",
      campaignId: "camp-100",
      status: "sent",
      metaMessageId: "wamid.campaign.999",
    } as any);

    updateCampStatusSpy = spyOn(campaignQueries, "updateCampaignMessageStatusByMetaId").mockResolvedValue({
      id: "camp-msg-1",
      status: "delivered",
    } as any);

    const campaignStatusPayload = {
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
                    id: "wamid.campaign.999",
                    status: "delivered",
                    timestamp: "1726358600",
                    recipient_id: "15559876543",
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
      body: JSON.stringify(campaignStatusPayload),
      headers: { "content-type": "application/json" },
    });

    const response = await POST(req);
    expect(response.status).toBe(200);

    // Verify campaign_messages was checked and updated (BUG #5 FIX)
    expect(updateCampStatusSpy).toHaveBeenCalledTimes(1);
    const campArgs = updateCampStatusSpy.mock.calls[0];
    expect(campArgs[0]).toBe("wamid.campaign.999");
    expect(campArgs[1]).toBe("delivered");
    expect(campArgs[2]).toBe("deliveredAt");
  });
});
