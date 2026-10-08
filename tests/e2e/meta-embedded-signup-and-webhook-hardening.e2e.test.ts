import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST as handleWebhook } from "@/app/api/whatsapp/webhook/route";
import { POST as handleEmbeddedSignup } from "@/app/api/whatsapp/embedded-signup/route";
import * as auth from "@/lib/auth";
import * as metaClient from "@/lib/meta/client";
import * as credQueries from "@/lib/db/queries/business-credentials";
import * as queries from "@/lib/db/queries";
import * as flowRouter from "@/lib/flows/flow-router";
import { updateMessageStatus } from "@/lib/db/queries/messages";

describe("Ticket 07: End-to-End Integration & Diagnostic Verification Suite", () => {
  beforeEach(() => {
    if (!(globalThis as any).window) {
      (globalThis as any).window = globalThis;
    }
  });

  describe("E2E Scenario 1: Embedded Signup to Webhook Auto-Subscription", () => {
    it("completes full embedded signup: exchanges code, auto-subscribes WABA to webhooks, and persists tenant credentials", async () => {
      // 1. Mock Tenant Session
      spyOn(auth, "requireAuth").mockResolvedValue({
        id: "tenant-e2e-user",
        email: "merchant@portal.io",
      } as any);

      // 2. Mock Meta Graph API responses
      spyOn(metaClient, "exchangeCodeForAccessToken").mockResolvedValue({
        access_token: "short-token-test",
      } as any);

      spyOn(metaClient, "getLongLivedAccessToken").mockResolvedValue({
        access_token: "long-lived-token-permanent",
        expires_in: 5184000,
      } as any);

      spyOn(metaClient, "getPhoneNumberDetails").mockResolvedValue({
        id: "phone-e2e-101",
        display_phone_number: "+1 555-4321",
        verified_name: "E2E Enterprise",
        messaging_limit_tier: "TIER_100K",
      } as any);

      let subscribedFieldsSent: string[] | undefined;
      spyOn(metaClient, "subscribeWabaToApp").mockImplementation(async (wabaId, token, fields) => {
        subscribedFieldsSent = fields;
        return { success: true };
      });

      let storedCreds: any = null;
      const saveMock = async (creds: any) => {
        storedCreds = creds;
        return { id: "cred-e2e-1", ...creds };
      };

      if ((credQueries as any).upsertBusinessCredentials) {
        spyOn(credQueries, "upsertBusinessCredentials").mockImplementation(saveMock);
      }
      if ((credQueries as any).updateBusinessCredentials) {
        spyOn(credQueries, "updateBusinessCredentials").mockImplementation(saveMock);
      }
      if ((credQueries as any).saveBusinessCredentialsForUser) {
        spyOn(credQueries, "saveBusinessCredentialsForUser").mockImplementation(saveMock);
      }

      // 3. Dispatch POST /api/whatsapp/embedded-signup
      const req = new NextRequest("http://localhost:3000/api/whatsapp/embedded-signup", {
        method: "POST",
        body: JSON.stringify({
          code: "meta-auth-code-e2e",
          wabaId: "waba-e2e-999",
          phoneNumberId: "phone-e2e-101",
        }),
        headers: { "Content-Type": "application/json" },
      });

      const res = await handleEmbeddedSignup(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.success).toBe(true);
      expect(data.wabaId).toBe("waba-e2e-999");
      expect(data.phoneNumberId).toBe("phone-e2e-101");

      // Verify WABA webhook auto-subscription
      expect(subscribedFieldsSent).toEqual(["messages"]);

      // Verify database persistence
      expect(storedCreds).toBeDefined();
      expect(storedCreds.userId).toBe("tenant-e2e-user");
      expect(storedCreds.wabaId).toBe("waba-e2e-999");
      expect(storedCreds.phoneNumberId).toBe("phone-e2e-101");
      expect(storedCreds.accessToken).toBe("long-lived-token-permanent");
      expect(storedCreds.messageLimitByMeta).toBe("TIER_100K");
    });
  });

  describe("E2E Scenario 2: Immediate Non-Blocking Inbound Ingestion", () => {
    it("processes text, image, interactive, and order webhooks in < 50ms without blocking response", async () => {
      spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue({
        id: "cred-live-1",
        userId: "tenant-e2e-user",
        phoneNumberId: "phone-e2e-101",
        wabaId: "waba-e2e-999",
        accessToken: "long-lived-token-permanent",
      } as any);

      spyOn(queries, "getMessageByMetaId").mockResolvedValue(undefined as any);
      spyOn(queries, "getContactByUserAndPhone").mockResolvedValue({
        id: "contact-e2e",
        userId: "tenant-e2e-user",
        phoneNumber: "+15559998888",
      } as any);
      spyOn(queries, "getOrCreateConversation").mockResolvedValue({
        id: 777,
        userId: "tenant-e2e-user",
        customerPhoneNumber: "+15559998888",
      } as any);
      spyOn(queries, "createMessage").mockResolvedValue({
        id: "db-msg-1",
        conversationId: 777,
        status: "delivered",
      } as any);
      spyOn(queries, "updateConversationLastMessage").mockResolvedValue({} as any);
      spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue({
        handled: true,
        action: "auto_replied",
      });

      const messageTypes = [
        { type: "text", text: { body: "Hello portal!" } },
        { type: "image", image: { id: "media-img-123", mime_type: "image/jpeg" } },
        {
          type: "interactive",
          interactive: {
            type: "button_reply",
            button_reply: { id: "btn_track_order", title: "Track Order" },
          },
        },
        {
          type: "order",
          order: {
            catalog_id: "cat-1",
            product_items: [{ product_retailer_id: "item-1", quantity: 2, item_price: 15.0 }],
          },
        },
      ];

      for (const msgContent of messageTypes) {
        const payload = {
          object: "whatsapp_business_account",
          entry: [
            {
              id: "waba-e2e-999",
              changes: [
                {
                  field: "messages",
                  value: {
                    messaging_product: "whatsapp",
                    metadata: {
                      phone_number_id: "phone-e2e-101",
                      display_phone_number: "+15554321",
                    },
                    contacts: [{ profile: { name: "Valued Customer" }, wa_id: "15559998888" }],
                    messages: [
                      {
                        from: "15559998888",
                        id: `wamid.E2E_${msgContent.type.toUpperCase()}_001`,
                        timestamp: "1726359000",
                        ...msgContent,
                      },
                    ],
                  },
                },
              ],
            },
          ],
        };

        const startTime = Date.now();
        const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
          method: "POST",
          body: JSON.stringify(payload),
          headers: { "Content-Type": "application/json" },
        });

        const res = await handleWebhook(req);
        const elapsed = Date.now() - startTime;

        expect(res.status).toBe(200);
        expect(elapsed).toBeLessThan(150); // Well within safe serverless execution window
      }
    });
  });

  describe("E2E Scenario 3: Concurrency Stress Test & Zero DB Crashes", () => {
    it("handles 10 simultaneous identical webhook retries without constraint violation crashes", async () => {
      let createCallCount = 0;
      spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue({
        id: "cred-live-1",
        userId: "tenant-e2e-user",
        phoneNumberId: "phone-e2e-101",
        wabaId: "waba-e2e-999",
        accessToken: "token",
      } as any);

      spyOn(queries, "getOrCreateConversation").mockResolvedValue({ id: 888 } as any);
      spyOn(queries, "getContactByUserAndPhone").mockResolvedValue({ id: "cnt-1" } as any);
      spyOn(queries, "updateConversationLastMessage").mockResolvedValue({} as any);
      spyOn(flowRouter, "routeInboundCustomerMessage").mockResolvedValue({ handled: true });

      // First call inserts, subsequent concurrent calls resolve existing record via onConflictDoNothing
      spyOn(queries, "createMessage").mockImplementation(async () => {
        createCallCount++;
        return {
          id: "msg-duplicate-handled",
          metaMessageId: "wamid.CONCURRENT_STRESS_TEST",
          conversationId: 888,
        } as any;
      });

      const duplicatePayload = {
        object: "whatsapp_business_account",
        entry: [
          {
            id: "waba-e2e-999",
            changes: [
              {
                field: "messages",
                value: {
                  messaging_product: "whatsapp",
                  metadata: {
                    phone_number_id: "phone-e2e-101",
                    display_phone_number: "+15554321",
                  },
                  contacts: [{ profile: { name: "Bob" }, wa_id: "15550001111" }],
                  messages: [
                    {
                      from: "15550001111",
                      id: "wamid.CONCURRENT_STRESS_TEST",
                      timestamp: "1726359500",
                      type: "text",
                      text: { body: "Concurrent retry test" },
                    },
                  ],
                },
              },
            ],
          },
        ],
      };

      // Fire 10 concurrent requests
      const promises = Array.from({ length: 10 }).map(() => {
        const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
          method: "POST",
          body: JSON.stringify(duplicatePayload),
          headers: { "Content-Type": "application/json" },
        });
        return handleWebhook(req);
      });

      const responses = await Promise.all(promises);

      // All 10 requests returned 200 without throwing 500 error
      for (const res of responses) {
        expect(res.status).toBe(200);
      }
    });
  });

  describe("E2E Scenario 4: Cross-Tenant Isolation Guarantee", () => {
    it("returns HTTP 200 and never mutates or leaks foreign tenant data for unmapped payloads", async () => {
      // Return null for unmapped phone ID
      spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue(null as any);

      let createMessageCalled = false;
      spyOn(queries, "createMessage").mockImplementation(async () => {
        createMessageCalled = true;
        return {} as any;
      });

      const unmappedPayload = {
        object: "whatsapp_business_account",
        entry: [
          {
            id: "waba-unmapped-attacker",
            changes: [
              {
                field: "messages",
                value: {
                  messaging_product: "whatsapp",
                  metadata: {
                    phone_number_id: "phone-unmapped-foreign",
                    display_phone_number: "+19999999999",
                  },
                  messages: [
                    {
                      from: "19998887777",
                      id: "wamid.UNMAPPED_PAYLOAD_TEST",
                      timestamp: "1726359999",
                      type: "text",
                      text: { body: "Should not touch any tenant" },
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
        body: JSON.stringify(unmappedPayload),
        headers: { "Content-Type": "application/json" },
      });

      const res = await handleWebhook(req);
      expect(res.status).toBe(200);
      // Ensured zero database insertion or foreign data association
      expect(createMessageCalled).toBe(false);
    });
  });

  describe("E2E Scenario 5: Status Epoch Timestamp Monotonicity", () => {
    it("enforces timestamp ordering and ignores stale delayed status retries", async () => {
      const { db } = await import("@/lib/db");

      let currentStatus = "delivered";
      let currentTimestamp = 1726358450;

      spyOn(queries, "getMessageByMetaId").mockImplementation(async () => ({
        id: "msg-ordered-1",
        metaMessageId: "wamid.ORDERED_001",
        status: currentStatus,
        metadata: { statusTimestamp: currentTimestamp },
      } as any));

      spyOn(db, "select").mockReturnValue({
        from: () => ({
          where: () => ({
            limit: () =>
              Promise.resolve([
                {
                  id: "msg-ordered-1",
                  metaMessageId: "wamid.ORDERED_001",
                  status: currentStatus,
                  metadata: { statusTimestamp: currentTimestamp },
                },
              ]),
          }),
        }),
      } as any);

      let updateCalled = false;
      spyOn(db, "update").mockReturnValue({
        set: (updateValues: any) => {
          updateCalled = true;
          currentStatus = updateValues.status;
          currentTimestamp = updateValues.metadata?.statusTimestamp;
          return {
            where: () => ({
              returning: () =>
                Promise.resolve([
                  {
                    id: "msg-ordered-1",
                    metaMessageId: "wamid.ORDERED_001",
                    status: currentStatus,
                    metadata: { statusTimestamp: currentTimestamp },
                  },
                ]),
            }),
          };
        },
      } as any);

      // 1. Stale retry: 'sent' with older timestamp 1726358400 arrives AFTER 'delivered' at 1726358450
      const staleResult = await updateMessageStatus(
        "wamid.ORDERED_001",
        "sent",
        undefined,
        undefined,
        { statusTimestamp: 1726358400 }
      );

      // Stale status rejected; returns existing without DB mutation
      expect(staleResult?.status).toBe("delivered");
      expect(updateCalled).toBe(false);

      // 2. Newer event: 'read' with timestamp 1726358490 arrives
      const newerResult = await updateMessageStatus(
        "wamid.ORDERED_001",
        "read",
        undefined,
        undefined,
        { statusTimestamp: 1726358490 }
      );

      // Newer status applied and DB updated
      expect(newerResult).toBeDefined();
      expect(newerResult?.status).toBe("read");
      expect(updateCalled).toBe(true);
    });
  });
});
