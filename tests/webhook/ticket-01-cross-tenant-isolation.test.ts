import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as redisPubSub from "@/lib/socket/redis-pubsub";
import { db } from "@/lib/db";

describe("Ticket 01: Cross-Tenant Isolation & Zero Fallback Leakage (TDD)", () => {
  let publishSpy: any;
  let getCredsPhoneSpy: any;
  let getCredsWabaSpy: any;
  let createMsgSpy: any;
  let dbSelectSpy: any;

  beforeEach(() => {
    // Queries fail to match this incoming unmapped phone/waba
    getCredsPhoneSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue(undefined as any);
    getCredsWabaSpy = spyOn(queries, "getBusinessCredentialsByWabaId").mockResolvedValue(undefined as any);
    createMsgSpy = spyOn(queries, "createMessage").mockResolvedValue({} as any);

    // Spy on realtime pubsub
    publishSpy = spyOn(redisPubSub, "publishRealtimeEvent").mockResolvedValue(true as any);

    // Simulate that the database HAS another user's credential in businessCredentials
    dbSelectSpy = spyOn(db, "select").mockReturnValue({
      from: () => ({
        limit: () => Promise.resolve([
          {
            id: 1,
            userId: "unrelated-tenant-user-999",
            phoneNumberId: "phone-other-user",
            wabaId: "waba-other-user",
            accessToken: "secret-token",
          },
        ]),
      }),
    } as any);
  });

  afterEach(() => {
    publishSpy?.mockRestore?.();
    getCredsPhoneSpy?.mockRestore?.();
    getCredsWabaSpy?.mockRestore?.();
    createMsgSpy?.mockRestore?.();
    dbSelectSpy?.mockRestore?.();
  });

  it("strictly rejects fallback to arbitrary existing credentials when unmapped payload arrives", async () => {
    const unmappedPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-unmapped-random",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15558887777",
                  phone_number_id: "phone-unmapped-random",
                },
                contacts: [{ profile: { name: "Stranger" }, wa_id: "15551112222" }],
                messages: [
                  {
                    from: "15551112222",
                    id: "wamid.UNMAPPED_LEAK_CHECK",
                    timestamp: "1726358400",
                    type: "text",
                    text: { body: "Private confidential message" },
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
      body: JSON.stringify(unmappedPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);

    // MUST NOT create message for unrelated-tenant-user-999!
    expect(createMsgSpy).not.toHaveBeenCalled();

    // MUST publish unmapped diagnostic telemetry
    const diagnosticCall = publishSpy.mock.calls.find(
      (call: any[]) => call[0] === "account:status" && call[2]?.type === "unmapped_payload"
    );
    expect(diagnosticCall).toBeDefined();
    expect(diagnosticCall[2].phoneNumberId).toBe("phone-unmapped-random");
  });
});
