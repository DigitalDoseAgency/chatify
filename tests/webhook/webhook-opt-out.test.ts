import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as userQueries from "@/lib/db/queries/users";
import * as flowRouter from "@/lib/flows/flow-router";
import * as whatsappMessaging from "@/lib/meta/whatsapp-messaging";
import * as socketServer from "@/lib/socket/server";

describe("Webhook Inbound Opt-Out Pipeline", () => {
  const mockCred = {
    id: "cred-opt-1",
    userId: "tenant-user-888",
    phoneNumberId: "phone-id-888",
    wabaId: "waba-id-888",
    accessToken: "meta-access-token",
  };

  const mockUser = {
    id: "tenant-user-888",
    username: "business_pro",
    email: "pro@business.com",
    optOutKeywords: ["STOP", "UNSUBSCRIBE", "CANCEL", "OPT OUT"],
    optOutMessage:
      "You have been successfully unsubscribed and will no longer receive messages from us. If you ever need assistance or wish to reconnect in the future, please feel free to message us anytime. Have a wonderful day!",
  };

  let credsPhoneSpy: any;
  let credsWabaSpy: any;
  let msgMetaSpy: any;
  let userSpy: any;
  let contactPhoneSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;
  let sendSpy: any;
  let deleteContactSpy: any;
  let emitDeletedSpy: any;
  let routerSpy: any;
  let createContactSpy: any;

  beforeEach(() => {
    credsPhoneSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue(mockCred as any);
    credsWabaSpy = spyOn(queries, "getBusinessCredentialsByWabaId").mockResolvedValue(mockCred as any);
    msgMetaSpy = spyOn(queries, "getMessageByMetaId").mockResolvedValue(undefined as any);
    userSpy = spyOn(userQueries, "getUserById").mockResolvedValue(mockUser as any);

    contactPhoneSpy = spyOn(queries, "getContactByUserAndPhone").mockResolvedValue({
      id: "contact-to-delete-123",
      userId: "tenant-user-888",
      name: "Opting Out Customer",
      phoneNumber: "+15551239999",
    } as any);

    deleteContactSpy = spyOn(queries, "deleteContact").mockResolvedValue(true);
    createContactSpy = spyOn(queries, "createContact").mockResolvedValue({} as any);
    emitDeletedSpy = spyOn(socketServer, "emitContactDeleted").mockImplementation(() => {});

    getConvSpy = spyOn(queries, "getOrCreateConversation").mockResolvedValue({
      id: 999,
      userId: "tenant-user-888",
      customerPhoneNumber: "+15551239999",
      status: "open",
    } as any);

    createMsgSpy = spyOn(queries, "createMessage").mockResolvedValue({
      id: "msg-inbound-stop",
      conversationId: 999,
      businessId: "tenant-user-888",
      direction: "inbound",
      content: "STOP",
    } as any);

    updateConvSpy = spyOn(queries, "updateConversationLastMessage").mockResolvedValue({
      id: 999,
      message: "STOP",
    } as any);

    sendSpy = spyOn(whatsappMessaging, "sendWhatsAppTextMessage").mockResolvedValue({
      success: true,
      metaMessageId: "wamid.CONFIRM_MSG_OUT",
    } as any);

    routerSpy = spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue({} as any);
  });

  afterEach(() => {
    credsPhoneSpy?.mockRestore?.();
    credsWabaSpy?.mockRestore?.();
    msgMetaSpy?.mockRestore?.();
    userSpy?.mockRestore?.();
    contactPhoneSpy?.mockRestore?.();
    deleteContactSpy?.mockRestore?.();
    createContactSpy?.mockRestore?.();
    emitDeletedSpy?.mockRestore?.();
    getConvSpy?.mockRestore?.();
    createMsgSpy?.mockRestore?.();
    updateConvSpy?.mockRestore?.();
    sendSpy?.mockRestore?.();
    routerSpy?.mockRestore?.();
  });

  it("identifies opt-out keyword 'STOP', sends warm confirmation, deletes contact, and bypasses flow routing", async () => {
    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-id-888",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551239999",
                  phone_number_id: "phone-id-888",
                },
                contacts: [
                  {
                    profile: { name: "Opting Out Customer" },
                    wa_id: "15551239999",
                  },
                ],
                messages: [
                  {
                    from: "15551239999",
                    id: "wamid.STOP_INBOUND_001",
                    timestamp: "1720000000",
                    type: "text",
                    text: {
                      body: "STOP",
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

    // 1. Sent professional confirmation message via WhatsApp Cloud API
    expect(sendSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        phoneNumberId: "phone-id-888",
        accessToken: "meta-access-token",
        to: "15551239999",
        text: expect.stringContaining("successfully unsubscribed"),
      })
    );

    // 2. Deleted contact from the database
    expect(deleteContactSpy).toHaveBeenCalledWith("tenant-user-888", "contact-to-delete-123");
    expect(emitDeletedSpy).toHaveBeenCalledWith("tenant-user-888", "contact-to-delete-123");

    // 3. Did NOT call createContact or downstream flowRouter
    expect(createContactSpy).not.toHaveBeenCalled();
    expect(routerSpy).not.toHaveBeenCalled();
  });

  it("does not trigger opt-out for regular messages like 'Hi, I would like to buy'", async () => {
    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-id-888",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551239999",
                  phone_number_id: "phone-id-888",
                },
                contacts: [
                  {
                    profile: { name: "Opting Out Customer" },
                    wa_id: "15551239999",
                  },
                ],
                messages: [
                  {
                    from: "15551239999",
                    id: "wamid.REGULAR_002",
                    timestamp: "1720000000",
                    type: "text",
                    text: {
                      body: "Hi, I would like to buy",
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

    // Did not send opt-out confirmation and did not delete contact
    expect(sendSpy).not.toHaveBeenCalled();
    expect(deleteContactSpy).not.toHaveBeenCalled();

    // Routed through regular flow router
    expect(routerSpy).toHaveBeenCalled();
  });
});
