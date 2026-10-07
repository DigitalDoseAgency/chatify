import { describe, it, expect, beforeEach, afterEach, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import * as auth from "@/lib/auth";
import * as convQueries from "@/lib/db/queries/conversations";
import * as credQueries from "@/lib/db/queries/business-credentials";
import * as msgQueries from "@/lib/db/queries/messages";
import * as catQueries from "@/lib/db/queries/catalogs";
import * as socketServer from "@/lib/socket/server";
import * as waMessaging from "@/lib/meta/whatsapp-messaging";
import { POST } from "@/app/api/conversations/[id]/messages/product/route";

let dispatchedPayloads: any[] = [];
const mockMessagesDb: any[] = [];

describe("Ticket 05: Interactive WhatsApp Product Messages API Seam", () => {
  let spies: any[] = [];

  beforeEach(() => {
    dispatchedPayloads.length = 0;
    mockMessagesDb.length = 0;
    spies = [];

    spies.push(
      spyOn(auth, "getCurrentUser").mockResolvedValue({
        id: "mock-user-123",
        email: "business@example.com",
        role: "business",
      } as any)
    );

    spies.push(spyOn(auth, "getEffectiveUserId").mockReturnValue("mock-user-123"));

    spies.push(
      spyOn(convQueries, "getConversationById").mockImplementation(async (id: number) => {
        if (id === 101) {
          return {
            id: 101,
            userId: "mock-user-123",
            customerPhone: "+15551234567",
            phoneNumberId: "phone_12345",
          } as any;
        }
        return null;
      })
    );

    spies.push(spyOn(convQueries, "updateConversationLastMessage").mockResolvedValue(true as any));

    spies.push(
      spyOn(credQueries, "getBusinessCredentialsByUserId").mockResolvedValue({
        id: "cred-1",
        userId: "mock-user-123",
        wabaId: "waba_12345",
        phoneNumberId: "phone_12345",
        accessToken: "meta_access_token_123",
      } as any)
    );

    spies.push(
      spyOn(msgQueries, "createMessage").mockImplementation(async (data: any) => {
        const msg = { ...data, id: mockMessagesDb.length + 1, createdAt: new Date() };
        mockMessagesDb.push(msg);
        return msg as any;
      })
    );

    spies.push(
      spyOn(catQueries, "getActiveWabaCatalog").mockResolvedValue({
        id: "cat_active_123",
        userId: "mock-user-123",
        name: "Active Storefront",
        isLinkedToWaba: true,
      } as any)
    );

    spies.push(spyOn(socketServer, "emitNewMessage").mockImplementation(() => {}));
    spies.push(spyOn(socketServer, "emitConversationUpdated").mockImplementation(() => {}));

    spies.push(
      spyOn(waMessaging, "sendWhatsAppInteractiveMessage").mockImplementation(async (params: any) => {
        dispatchedPayloads.push(params);
        return {
          success: true,
          metaMessageId: "wamid.HBgLMTEyMjMzNAA=",
        };
      })
    );
  });

  afterEach(() => {
    spies.forEach((s) => s?.mockRestore());
  });

  it("POST /api/conversations/[id]/messages/product sends Single-Product Message (SPM)", async () => {
    const req = new NextRequest("http://localhost:3000/api/conversations/101/messages/product", {
      method: "POST",
      body: JSON.stringify({
        type: "product",
        productRetailerId: "SKU-HEADPHONES-001",
        bodyText: "Here is the audio headset you asked about:",
        footerText: "Limited stock available",
      }),
    });
    const res = await POST(req, { params: Promise.resolve({ id: "101" }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(dispatchedPayloads.length).toBe(1);
    expect(dispatchedPayloads[0].interactive.type).toBe("product");
    expect(dispatchedPayloads[0].interactive.action.catalog_id).toBe("cat_active_123");
    expect(dispatchedPayloads[0].interactive.action.product_retailer_id).toBe("SKU-HEADPHONES-001");
    expect(mockMessagesDb.length).toBe(1);
    expect(mockMessagesDb[0].messageType).toBe("interactive");
  });

  it("POST /api/conversations/[id]/messages/product sends Multi-Product Message (MPM)", async () => {
    const req = new NextRequest("http://localhost:3000/api/conversations/101/messages/product", {
      method: "POST",
      body: JSON.stringify({
        type: "product_list",
        headerText: "Recommended Products",
        bodyText: "Explore our bestselling electronics:",
        sections: [
          {
            title: "Audio Gear",
            product_items: [{ product_retailer_id: "SKU-HEADPHONES-001" }],
          },
          {
            title: "Smart Devices",
            product_items: [{ product_retailer_id: "SKU-WATCH-002" }],
          },
        ],
      }),
    });
    const res = await POST(req, { params: Promise.resolve({ id: "101" }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(dispatchedPayloads.length).toBe(1);
    expect(dispatchedPayloads[0].interactive.type).toBe("product_list");
    expect(dispatchedPayloads[0].interactive.action.sections.length).toBe(2);
  });

  it("POST /api/conversations/[id]/messages/product sends Catalog Message (Storefront)", async () => {
    const req = new NextRequest("http://localhost:3000/api/conversations/101/messages/product", {
      method: "POST",
      body: JSON.stringify({
        type: "catalog_message",
        bodyText: "View our full catalog online inside WhatsApp:",
        thumbnailProductRetailerId: "SKU-HEADPHONES-001",
      }),
    });
    const res = await POST(req, { params: Promise.resolve({ id: "101" }) });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(dispatchedPayloads.length).toBe(1);
    expect(dispatchedPayloads[0].interactive.type).toBe("catalog_message");
    expect(dispatchedPayloads[0].interactive.action.name).toBe("catalog_message");
    expect(
      dispatchedPayloads[0].interactive.action.parameters.thumbnail_product_retailer_id
    ).toBe("SKU-HEADPHONES-001");
  });
});
