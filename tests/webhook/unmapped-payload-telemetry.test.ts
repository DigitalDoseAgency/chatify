import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { POST } from "@/app/api/whatsapp/webhook/route";
import * as queries from "@/lib/db/queries";
import * as redisPubSub from "@/lib/socket/redis-pubsub";

describe("Unmapped Inbound Payload Telemetry (Ticket 02)", () => {
  let publishSpy: any;
  let getCredsPhoneSpy: any;
  let getCredsWabaSpy: any;
  let createMsgSpy: any;

  beforeEach(() => {
    // Spies on credentials queries: return undefined simulating unconfigured/mismatched number
    getCredsPhoneSpy = spyOn(queries, "getBusinessCredentialsByPhoneNumberId").mockResolvedValue(undefined as any);
    getCredsWabaSpy = spyOn(queries, "getBusinessCredentialsByWabaId").mockResolvedValue(undefined as any);
    createMsgSpy = spyOn(queries, "createMessage").mockResolvedValue({} as any);

    // Spy on realtime pubsub
    publishSpy = spyOn(redisPubSub, "publishRealtimeEvent").mockResolvedValue(true as any);
  });

  afterEach(() => {
    publishSpy?.mockRestore?.();
    getCredsPhoneSpy?.mockRestore?.();
    getCredsWabaSpy?.mockRestore?.();
    createMsgSpy?.mockRestore?.();
  });

  it("handles unmapped phone_number_id by emitting unmapped_payload diagnostic event and returning HTTP 200", async () => {
    const unmappedPayload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-unmapped-999",
          changes: [
            {
              field: "messages",
              value: {
                messaging_product: "whatsapp",
                metadata: {
                  display_phone_number: "+15550009999",
                  phone_number_id: "phone-unmapped-999",
                },
                contacts: [
                  {
                    profile: { name: "Mystery Sender" },
                    wa_id: "15559870000",
                  },
                ],
                messages: [
                  {
                    from: "15559870000",
                    id: "wamid.UNMAPPED_TEST_001",
                    timestamp: "1726358400",
                    type: "text",
                    text: { body: "Hello to unmapped number" },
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
      headers: {
        "content-type": "application/json",
      },
      body: JSON.stringify(unmappedPayload),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.received).toBe(true);

    // Assert message was NOT created in DB (no orphan data)
    expect(createMsgSpy).not.toHaveBeenCalled();

    // Assert diagnostic telemetry was published to help user/admin diagnose
    expect(publishSpy).toHaveBeenCalled();
    const calls = publishSpy.mock.calls;
    const diagnosticCall = calls.find(
      (call: any[]) => call[0] === "account:status" && call[2]?.type === "unmapped_payload"
    );

    expect(diagnosticCall).toBeDefined();
    expect(diagnosticCall[2].phoneNumberId).toBe("phone-unmapped-999");
    expect(diagnosticCall[2].wabaId).toBe("waba-unmapped-999");
    expect(diagnosticCall[2].displayPhoneNumber).toBe("+15550009999");
    expect(diagnosticCall[2].messageCount).toBe(1);
    expect(diagnosticCall[2].hint).toContain("unregistered Phone Number ID");
  });
});
