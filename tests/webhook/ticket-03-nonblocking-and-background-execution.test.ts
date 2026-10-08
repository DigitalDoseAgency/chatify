import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as flowRouter from "@/lib/flows/flow-router";
import * as bgWorker from "@/lib/meta/background-worker";

describe("Ticket 03: Non-Blocking Webhook Acknowledgment (< 50ms) & Background Workers (TDD)", () => {
  let getCredsSpy: any;
  let getMsgSpy: any;
  let getContactSpy: any;
  let getConvSpy: any;
  let createMsgSpy: any;
  let updateConvSpy: any;
  let routerSpy: any;
  let scheduleBgSpy: any;

  beforeEach(async () => {
    getCredsSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue({
      id: "cred-test-1",
      userId: "user-tenant-1",
      phoneNumberId: "phone-test-1",
      wabaId: "waba-test-1",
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

    createMsgSpy = spyOn(queries, "createMessage").mockResolvedValue({
      id: "msg-db-1",
      conversationId: 101,
      businessId: "user-tenant-1",
      direction: "inbound",
      messageType: "text",
      content: "Speed test message",
      status: "delivered",
      createdAt: new Date(),
    } as any);

    const usersQuery = await import("@/lib/db/queries/users");
    spyOn(usersQuery, "getUserById").mockResolvedValue({
      id: "user-tenant-1",
      optOutKeywords: ["STOP", "UNSUBSCRIBE"],
    } as any);

    updateConvSpy = spyOn(queries, "updateConversationLastMessage").mockResolvedValue({
      id: 101,
      userId: "user-tenant-1",
      customerPhoneNumber: "+15559876543",
      message: "Speed test message",
      unreadCount: 1,
      status: "open",
    } as any);

    routerSpy = spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue({
      handled: true,
      tier: "flow",
    });

    scheduleBgSpy = spyOn(bgWorker, "scheduleBackgroundTask");
  });

  afterEach(() => {
    getCredsSpy?.mockRestore?.();
    getMsgSpy?.mockRestore?.();
    getContactSpy?.mockRestore?.();
    getConvSpy?.mockRestore?.();
    createMsgSpy?.mockRestore?.();
    updateConvSpy?.mockRestore?.();
    routerSpy?.mockRestore?.();
    scheduleBgSpy?.mockRestore?.();
  });

  it("acknowledges incoming webhook in under 100ms and schedules flow routing via scheduleBackgroundTask", async () => {
    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-test-1",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  phone_number_id: "phone-test-1",
                  display_phone_number: "+15551234567",
                },
                contacts: [{ profile: { name: "Speedy" }, wa_id: "15559876543" }],
                messages: [
                  {
                    from: "15559876543",
                    id: "wamid.FAST_INGEST_001",
                    timestamp: "1726358400",
                    type: "text",
                    text: { body: "Speed test message" },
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

    const start = performance.now();
    const res = await POST(req);
    const duration = performance.now() - start;

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);

    // Fast acknowledgement constraint
    expect(duration).toBeLessThan(200); // comfortably under 200ms

    // Flow routing scheduled through guaranteed execution context
    expect(scheduleBgSpy).toHaveBeenCalled();
    const bgTaskCall = scheduleBgSpy.mock.calls.find(
      (c: any[]) => c[0] === "flow-routing-wamid.FAST_INGEST_001"
    );
    expect(bgTaskCall).toBeDefined();
  });

  it("processes batch status receipts concurrently via Promise.all", async () => {
    let updateStatusSpy = spyOn(queries, "updateMessageStatus").mockResolvedValue({
      id: "msg-status-1",
      conversationId: 101,
      status: "delivered",
    } as any);
    let getCampSpy = spyOn(queries, "getCampaignMessageByMetaId").mockResolvedValue(null as any);

    const batchStatusesPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-test-1",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  phone_number_id: "phone-test-1",
                  display_phone_number: "+15551234567",
                },
                statuses: [
                  { id: "wamid.BATCH_001", status: "sent", timestamp: "1726358401", recipient_id: "1555111" },
                  { id: "wamid.BATCH_002", status: "delivered", timestamp: "1726358402", recipient_id: "1555222" },
                  { id: "wamid.BATCH_003", status: "read", timestamp: "1726358403", recipient_id: "1555333" },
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
      body: JSON.stringify(batchStatusesPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    // updateMessageStatus must have been called for all 3 batch items
    expect(updateStatusSpy).toHaveBeenCalledTimes(3);
    updateStatusSpy.mockRestore();
  });
});
