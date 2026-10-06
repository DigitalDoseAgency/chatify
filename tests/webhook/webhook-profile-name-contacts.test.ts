import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as flowRouter from "@/lib/flows/flow-router";
import * as redisPubSub from "@/lib/socket/redis-pubsub";
import * as socketServer from "@/lib/socket/server";

describe("Webhook Sender Profile Name vs Saved Contacts Suite", () => {
  let getCredsPhoneSpy: any;
  let getCredsWabaSpy: any;
  let getMsgSpy: any;
  let getContactSpy: any;
  let createContactSpy: any;
  let updateContactSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;
  let routerSpy: any;
  let publishSpy: any;
  let emitNewMsgSpy: any;
  let emitConvUpdatedSpy: any;

  const mockCred = {
    id: "cred-profile-test-1",
    userId: "tenant-owner-200",
    phoneNumberId: "phone-meta-99999",
    wabaId: "waba-meta-88888",
    accessToken: "test-meta-token",
    businessName: "Test Store",
    displayPhoneNumber: "+15551234567",
  };

  beforeEach(() => {
    getCredsPhoneSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue(mockCred as any);
    getCredsWabaSpy = spyOn(queries, "getBusinessCredentialsByWabaId").mockResolvedValue(mockCred as any);
    getMsgSpy = spyOn(queries, "getMessageByMetaId").mockResolvedValue(undefined as any);

    getContactSpy = spyOn(queries, "getContactByUserAndPhone").mockResolvedValue(undefined as any);
    createContactSpy = spyOn(queries, "createContact").mockImplementation(async (data: any) => ({
      id: "contact-generated-uuid",
      ...data,
    } as any));
    updateContactSpy = spyOn(queries, "updateContact").mockResolvedValue({} as any);

    getConvSpy = spyOn(queries, "getOrCreateConversation").mockResolvedValue({
      id: 701,
      userId: "tenant-owner-200",
      customerPhoneNumber: "+15559876543",
      status: "open",
      unreadCount: 0,
    } as any);

    createMsgSpy = spyOn(queries, "createMessage").mockResolvedValue({
      id: "msg-db-701",
      conversationId: 701,
      businessId: "tenant-owner-200",
      direction: "inbound",
      messageType: "text",
      content: "Hello from user",
      status: "delivered",
      metaMessageId: "wamid.TEST_MSG_001",
      createdAt: new Date(),
    } as any);

    updateConvSpy = spyOn(queries, "updateConversationLastMessage").mockResolvedValue({
      id: 701,
      userId: "tenant-owner-200",
      customerPhoneNumber: "+15559876543",
      lastMessage: "Hello from user",
    } as any);

    routerSpy = spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue({
      action: "ai_fallback",
    } as any);

    publishSpy = spyOn(redisPubSub, "publishRealtimeEvent").mockResolvedValue(true as any);
    emitNewMsgSpy = spyOn(socketServer, "emitNewMessage").mockImplementation(() => {});
    emitConvUpdatedSpy = spyOn(socketServer, "emitConversationUpdated").mockImplementation(() => {});
  });

  afterEach(() => {
    getCredsPhoneSpy?.mockRestore?.();
    getCredsWabaSpy?.mockRestore?.();
    getMsgSpy?.mockRestore?.();
    getContactSpy?.mockRestore?.();
    createContactSpy?.mockRestore?.();
    updateContactSpy?.mockRestore?.();
    getConvSpy?.mockRestore?.();
    createMsgSpy?.mockRestore?.();
    updateConvSpy?.mockRestore?.();
    routerSpy?.mockRestore?.();
    publishSpy?.mockRestore?.();
    emitNewMsgSpy?.mockRestore?.();
    emitConvUpdatedSpy?.mockRestore?.();
  });

  it("incoming message from unknown number with profile name parses it and displays sender profile name", async () => {
    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-88888",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551234567",
                  phone_number_id: "phone-meta-99999",
                },
                contacts: [
                  {
                    profile: { name: "Bob Martin" },
                    wa_id: "15559876543",
                  },
                ],
                messages: [
                  {
                    from: "15559876543",
                    id: "wamid.TEST_MSG_001",
                    timestamp: "1726358400",
                    type: "text",
                    text: { body: "Hello from unknown number" },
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

    // Verified contact created with parsed profile name
    expect(createContactSpy).toHaveBeenCalled();
    const contactArg = createContactSpy.mock.calls[0][0];
    expect(contactArg.name).toBe("Bob Martin");
    expect(contactArg.phoneNumber).toBe("+15559876543");

    // Realtime events emit parsed profile name
    expect(emitNewMsgSpy).toHaveBeenCalled();
    const newMsgArg = emitNewMsgSpy.mock.calls[0][2];
    expect(newMsgArg.contactName).toBe("Bob Martin");

    expect(emitConvUpdatedSpy).toHaveBeenCalled();
    const convArg = emitConvUpdatedSpy.mock.calls[0][1];
    expect(convArg.contactName).toBe("Bob Martin");
  });

  it("incoming message from unknown number WITHOUT profile name provides NO fallback name (name is null)", async () => {
    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-88888",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551234567",
                  phone_number_id: "phone-meta-99999",
                },
                // No contacts array provided by Meta
                messages: [
                  {
                    from: "15559876543",
                    id: "wamid.TEST_MSG_002",
                    timestamp: "1726358400",
                    type: "text",
                    text: { body: "Hey without profile name" },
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

    // Verified contact created with name = null, NO fallback string like 'WhatsApp User'
    expect(createContactSpy).toHaveBeenCalled();
    const contactArg = createContactSpy.mock.calls[0][0];
    expect(contactArg.name).toBeNull();
    expect(contactArg.name).not.toBe("WhatsApp User");
    expect(contactArg.name).not.toBe("Unknown");

    // Realtime events emit null contactName, allowing UI to format raw phone without phantom fallback
    expect(emitNewMsgSpy).toHaveBeenCalled();
    const newMsgArg = emitNewMsgSpy.mock.calls[0][2];
    expect(newMsgArg.contactName).toBeNull();

    expect(emitConvUpdatedSpy).toHaveBeenCalled();
    const convArg = emitConvUpdatedSpy.mock.calls[0][1];
    expect(convArg.contactName).toBeNull();
  });

  it("incoming message from someone in contacts preserves and displays their saved contact name", async () => {
    // Contact already exists in DB with user-configured name
    getContactSpy.mockResolvedValue({
      id: "contact-existing-42",
      userId: "tenant-owner-200",
      name: "Dr. Evelyn Reed (VIP Client)",
      phoneNumber: "+15559876543",
      category: "VIP",
    });

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-88888",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551234567",
                  phone_number_id: "phone-meta-99999",
                },
                contacts: [
                  {
                    // Profile name differs from the saved contact name
                    profile: { name: "Evelyn R" },
                    wa_id: "15559876543",
                  },
                ],
                messages: [
                  {
                    from: "15559876543",
                    id: "wamid.TEST_MSG_003",
                    timestamp: "1726358400",
                    type: "text",
                    text: { body: "Confirming our appointment" },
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

    // Should NOT create new contact
    expect(createContactSpy).not.toHaveBeenCalled();

    // Should NOT overwrite saved contact name with profile name
    expect(updateContactSpy).not.toHaveBeenCalled();

    // Realtime events emit the saved contact name from DB
    expect(emitNewMsgSpy).toHaveBeenCalled();
    const newMsgArg = emitNewMsgSpy.mock.calls[0][2];
    expect(newMsgArg.contactName).toBe("Dr. Evelyn Reed (VIP Client)");

    expect(emitConvUpdatedSpy).toHaveBeenCalled();
    const convArg = emitConvUpdatedSpy.mock.calls[0][1];
    expect(convArg.contactName).toBe("Dr. Evelyn Reed (VIP Client)");
  });

  it("clears legacy 'WhatsApp User' fallback name when message arrives with no profile name", async () => {
    // Contact has legacy "WhatsApp User" fallback name in DB
    getContactSpy.mockResolvedValue({
      id: "contact-legacy-fallback",
      userId: "tenant-owner-200",
      name: "WhatsApp User",
      phoneNumber: "+15559876543",
    });

    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-meta-88888",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15551234567",
                  phone_number_id: "phone-meta-99999",
                },
                // Contacts array omitted
                messages: [
                  {
                    from: "15559876543",
                    id: "wamid.TEST_MSG_004",
                    timestamp: "1726358400",
                    type: "text",
                    text: { body: "Clean fallback" },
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

    // Legacy fallback name cleared to null
    expect(updateContactSpy).toHaveBeenCalledWith("tenant-owner-200", "contact-legacy-fallback", {
      name: null,
    });
    expect(emitNewMsgSpy).toHaveBeenCalled();
    const newMsgArg = emitNewMsgSpy.mock.calls[0][2];
    expect(newMsgArg.contactName).toBeNull();
  });
});
