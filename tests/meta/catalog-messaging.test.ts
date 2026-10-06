import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

let dispatchedPayloads: any[] = [];
const mockMessagesDb: any[] = [];

// Mock auth module
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => ({
    id: "mock-user-123",
    email: "business@example.com",
    role: "business",
  }),
  getEffectiveUserId: (user?: any) =>
    user?.role === "agent" && user?.tenantUserId
      ? user.tenantUserId
      : user?.id || "mock-user-123",
  requireBusiness: async () => ({
    id: "mock-user-123",
    email: "business@example.com",
    role: "business",
  }),
}));

// Mock DB queries
mock.module("@/lib/db/queries", () => ({
  getConversationById: async (id: number, tenantUserId: string) => {
    if (id === 101) {
      return {
        id: 101,
        userId: tenantUserId,
        customerPhone: "+15551234567",
        phoneNumberId: "phone_12345",
      };
    }
    return null;
  },
  getBusinessCredentialsByUserId: async (userId: string) => ({
    id: "cred-1",
    userId,
    wabaId: "waba_12345",
    phoneNumberId: "phone_12345",
    accessToken: "meta_access_token_123",
  }),
  getEffectiveMetaAdsToken: (cred: any) => cred?.accessToken,
  createMessage: async (data: any) => {
    const msg = { ...data, id: mockMessagesDb.length + 1, createdAt: new Date() };
    mockMessagesDb.push(msg);
    return msg;
  },
  updateConversationLastMessage: async () => true,
  getLastInboundMessage: async () => null,
}));

// Mock catalog query for active catalog
mock.module("@/lib/db/queries/catalogs", () => ({
  getActiveWabaCatalog: async (userId: string) => ({
    id: "cat_active_123",
    userId,
    name: "Active Storefront",
    isLinkedToWaba: true,
  }),
  getCatalogsByUserId: async () => [],
  getCatalogById: async () => null,
  upsertCatalog: async () => ({}),
  setWabaActiveCatalog: async () => true,
}));

// Mock socket
mock.module("@/lib/socket/server", () => ({
  emitNewMessage: () => {},
  emitConversationUpdated: () => {},
}));

// Mock messaging client
mock.module("@/lib/meta/whatsapp-messaging", () => ({
  cleanPhoneNumber: (phone: string) => phone.replace(/\D/g, ""),
  sendWhatsAppInteractiveMessage: async (params: any) => {
    dispatchedPayloads.push(params);
    return {
      success: true,
      metaMessageId: "wamid.HBgLMTEyMjMzNAA=",
    };
  },
  buildSingleProductMessage: (catalogId: string, productRetailerId: string, bodyText: string, footerText?: string) => ({
    type: "product",
    body: { text: bodyText },
    ...(footerText ? { footer: { text: footerText } } : {}),
    action: {
      catalog_id: catalogId,
      product_retailer_id: productRetailerId,
    },
  }),
  buildMultiProductMessage: (
    catalogId: string,
    headerText: string,
    bodyText: string,
    sections: any[],
    footerText?: string
  ) => ({
    type: "product_list",
    header: { type: "text", text: headerText },
    body: { text: bodyText },
    ...(footerText ? { footer: { text: footerText } } : {}),
    action: {
      catalog_id: catalogId,
      sections,
    },
  }),
  buildCatalogMessage: (bodyText: string, footerText?: string, thumbnailProductRetailerId?: string) => ({
    type: "catalog_message",
    body: { text: bodyText },
    ...(footerText ? { footer: { text: footerText } } : {}),
    action: {
      name: "catalog_message",
      ...(thumbnailProductRetailerId
        ? { parameters: { thumbnail_product_retailer_id: thumbnailProductRetailerId } }
        : {}),
    },
  }),
}));

describe("Ticket 05: Interactive WhatsApp Product Messages API Seam", () => {
  beforeEach(() => {
    dispatchedPayloads.length = 0;
    mockMessagesDb.length = 0;
  });

  it("POST /api/conversations/[id]/messages/product sends Single-Product Message (SPM)", async () => {
    const { POST } = await import("@/app/api/conversations/[id]/messages/product/route");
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
    const { POST } = await import("@/app/api/conversations/[id]/messages/product/route");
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
    const { POST } = await import("@/app/api/conversations/[id]/messages/product/route");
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
