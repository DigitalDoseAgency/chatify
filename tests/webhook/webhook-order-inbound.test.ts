import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as socketServer from "@/lib/socket/server";
import * as flowRouter from "@/lib/flows/flow-router";

describe("Ticket 06: Inbound WhatsApp Order Intake & Live Chat Processing", () => {
  let getCredsSpy: any;
  let getMsgSpy: any;
  let getContactSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;
  let createOrderSpy: any;
  let emitOrderSpy: any;
  let emitMsgSpy: any;
  let routerSpy: any;

  beforeEach(() => {
    getCredsSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue({
      id: "cred-1",
      userId: "tenant-user-123",
      phoneNumberId: "phone-12345",
      wabaId: "waba-12345",
      accessToken: "meta-access-token",
    } as any);

    spyOn(queries, "getBusinessCredentialsByWabaId").mockResolvedValue({
      id: "cred-1",
      userId: "tenant-user-123",
      phoneNumberId: "phone-12345",
      wabaId: "waba-12345",
      accessToken: "meta-access-token",
    } as any);

    spyOn(queries, "getUserById").mockResolvedValue({
      id: "tenant-user-123",
      optOutKeywords: ["STOP", "UNSUBSCRIBE"],
    } as any);

    getMsgSpy = spyOn(queries, "getMessageByMetaId").mockResolvedValue(undefined as any);

    getContactSpy = spyOn(queries, "getContactByUserAndPhone").mockResolvedValue({
      id: "contact-1",
      userId: "tenant-user-123",
      name: "Jane Shopper",
      phoneNumber: "+15551234567",
    } as any);

    getConvSpy = spyOn(queries, "getOrCreateConversation").mockResolvedValue({
      id: 202,
      userId: "tenant-user-123",
      customerPhoneNumber: "+15551234567",
      status: "open",
    } as any);

    createOrderSpy = spyOn(queries, "createWhatsAppOrder").mockImplementation(async (data: any) => ({
      ...data,
      id: 501,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    createMsgSpy = spyOn(queries, "createMessage").mockImplementation(async (data: any) => ({
      ...data,
      id: "msg-order-1",
      createdAt: new Date(),
    }));

    updateConvSpy = spyOn(queries, "updateConversationLastMessage").mockResolvedValue({
      id: 202,
      userId: "tenant-user-123",
      customerPhoneNumber: "+15551234567",
      message: "Order placed",
      unreadCount: 1,
      status: "open",
    } as any);

    emitOrderSpy = spyOn(socketServer, "emitOrderReceived").mockImplementation(() => {});
    emitMsgSpy = spyOn(socketServer, "emitNewMessage").mockImplementation(() => {});

    routerSpy = spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue({
      handled: true,
      tier: "fallback",
    });
  });

  afterEach(() => {
    getCredsSpy?.mockRestore();
    getMsgSpy?.mockRestore();
    getContactSpy?.mockRestore();
    getConvSpy?.mockRestore();
    createOrderSpy?.mockRestore();
    createMsgSpy?.mockRestore();
    updateConvSpy?.mockRestore();
    emitOrderSpy?.mockRestore();
    emitMsgSpy?.mockRestore();
    routerSpy?.mockRestore();
  });

  it("parses inbound type: 'order' webhook payload, records in DB, and emits socket events", async () => {
    const orderPayload = {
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
                  display_phone_number: "+15550001111",
                  phone_number_id: "phone-12345",
                },
                contacts: [
                  {
                    profile: { name: "Jane Shopper" },
                    wa_id: "15551234567",
                  },
                ],
                messages: [
                  {
                    from: "15551234567",
                    id: "wamid.HBgLMTEyMjMzNAA=",
                    timestamp: "1710000000",
                    type: "order",
                    order: {
                      catalog_id: "cat_9999",
                      text: "Please deliver between 2pm and 5pm",
                      product_items: [
                        {
                          product_retailer_id: "SKU-BAG-001",
                          quantity: "2",
                          item_price: "49.50",
                          currency: "USD",
                        },
                        {
                          product_retailer_id: "SKU-WALLET-002",
                          quantity: "1",
                          item_price: "25.00",
                          currency: "USD",
                        },
                      ],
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
      body: JSON.stringify(orderPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    // 1. Verify order creation in DB
    expect(createOrderSpy).toHaveBeenCalledTimes(1);
    const orderArg = createOrderSpy.mock.calls[0][0];
    expect(orderArg.userId).toBe("tenant-user-123");
    expect(orderArg.conversationId).toBe(202);
    expect(orderArg.customerPhone).toBe("+15551234567");
    expect(orderArg.catalogId).toBe("cat_9999");
    expect(orderArg.itemCount).toBe(3); // 2 + 1
    expect(orderArg.totalAmount).toBe("124.00"); // (2 * 49.50) + (1 * 25.00) = 99 + 25 = 124.00
    expect(orderArg.currency).toBe("USD");
    expect(orderArg.customerNote).toBe("Please deliver between 2pm and 5pm");
    expect(orderArg.status).toBe("pending");
    expect(orderArg.items.length).toBe(2);
    expect(orderArg.items[0].product_retailer_id).toBe("SKU-BAG-001");
    expect(orderArg.items[0].quantity).toBe(2);

    // 2. Verify message insertion in conversation thread
    expect(createMsgSpy).toHaveBeenCalledTimes(1);
    const msgArg = createMsgSpy.mock.calls[0][0];
    expect(msgArg.messageType).toBe("order");
    expect(msgArg.conversationId).toBe(202);
    expect(msgArg.metadata.order.orderId).toBe(501);
    expect(msgArg.metadata.order.totalAmount).toBe("124.00");

    // 3. Verify conversation update
    expect(updateConvSpy).toHaveBeenCalledTimes(1);

    // 4. Verify socket emissions
    expect(emitOrderSpy).toHaveBeenCalledTimes(1);
    expect(emitOrderSpy.mock.calls[0][0]).toBe("tenant-user-123");
    expect(emitOrderSpy.mock.calls[0][1].id).toBe(501);

    expect(emitMsgSpy).toHaveBeenCalledTimes(1);
  });

  it("skips duplicate order creation on already ingested wamid", async () => {
    // Return existing message to simulate duplicate webhook delivery
    getMsgSpy.mockResolvedValue({
      id: "msg-existing",
      metaMessageId: "wamid.DUPLICATE",
    } as any);

    const dupPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-12345",
          changes: [
            {
              field: "messages",
              value: {
                messages: [
                  {
                    from: "15551234567",
                    id: "wamid.DUPLICATE",
                    timestamp: "1710000000",
                    type: "order",
                    order: {
                      catalog_id: "cat_9999",
                      product_items: [{ product_retailer_id: "SKU-1", quantity: 1, item_price: 10, currency: "USD" }],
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
      body: JSON.stringify(dupPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    expect(createOrderSpy).not.toHaveBeenCalled();
    expect(createMsgSpy).not.toHaveBeenCalled();
  });
});
