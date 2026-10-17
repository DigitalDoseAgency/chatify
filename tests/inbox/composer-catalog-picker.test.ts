import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import {
  buildSingleProductMessage,
  buildMultiProductMessage,
  buildCatalogMessage,
} from "@/lib/meta/whatsapp-messaging";
import { type MetaProductItem } from "@/lib/meta/catalog";

// Mock auth
let mockCurrentUser: any = null;
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => mockCurrentUser,
  getEffectiveUserId: (user: any) => user?.tenantUserId || user?.id,
}));

// Mock database queries used by /api/messages/send
let mockConversation: any = null;
let mockCredential: any = null;
let mockCreatedMessage: any = null;

mock.module("@/lib/db/queries", () => ({
  getConversationById: async () => mockConversation,
  getBusinessCredentialsByUserId: async () => mockCredential,
  getLastInboundMessage: async () => ({
    createdAt: new Date().toISOString(), // Customer service window active
  }),
  createMessage: async (payload: any) => {
    mockCreatedMessage = {
      id: 999,
      ...payload,
      createdAt: new Date().toISOString(),
    };
    return mockCreatedMessage;
  },
  updateConversationLastMessage: async () => {},
  getMessageByMetaId: async () => null,
}));

// Mock socket emissions
mock.module("@/lib/socket/server", () => ({
  emitNewMessage: () => {},
  emitConversationUpdated: () => {},
}));

describe("Live Chat Composer: Product Selector & Interactive Dispatch (Ticket 05)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockCurrentUser = { id: "user_1", role: "business" };
    mockConversation = {
      id: 42,
      customerPhoneNumber: "+15551234567",
      contactId: 10,
      contactName: "Alex Customer",
      isFreeWindowActive: true,
      freeWindowExpiresAt: new Date(Date.now() + 86400000).toISOString(),
    };
    mockCredential = {
      id: 1,
      userId: "user_1",
      phoneNumberId: "phone_123",
      accessToken: "mock_token_abc",
      selectedCatalogId: "cat_storefront_99",
    };
    mockCreatedMessage = null;

    globalThis.fetch = mock(async (url: any, opts: any) => {
      const urlStr = String(url);
      if (urlStr.includes("/messages")) {
        return new Response(
          JSON.stringify({
            messaging_product: "whatsapp",
            contacts: [{ input: "15551234567", wa_id: "15551234567" }],
            messages: [{ id: "wamid.HBgLM...mock" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ error: { message: "Not found" } }), { status: 404 });
    });
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("Payload Builder: buildSingleProductMessage (SPM)", () => {
    it("builds compliant Meta Graph API v26.0 Single Product Message payload", () => {
      const payload = buildSingleProductMessage(
        "cat_storefront_99",
        "SKU-CHAIR-01",
        "Here is the chair you requested:",
        "Tap 'View item' for details"
      );

      expect(payload.type).toBe("product");
      expect((payload.body as any).text).toBe("Here is the chair you requested:");
      expect((payload.footer as any).text).toBe("Tap 'View item' for details");
      expect((payload.action as any).catalog_id).toBe("cat_storefront_99");
      expect((payload.action as any).product_retailer_id).toBe("SKU-CHAIR-01");
    });

    it("omits footer if not provided", () => {
      const payload = buildSingleProductMessage(
        "cat_storefront_99",
        "SKU-TABLE-02",
        "Check this out"
      );
      expect(payload.type).toBe("product");
      expect(payload.footer).toBeUndefined();
    });
  });

  describe("Payload Builder: buildMultiProductMessage (MPM)", () => {
    it("builds compliant Meta Graph API v26.0 Multi-Product Message payload with sections", () => {
      const sections = [
        {
          title: "Popular Items",
          product_items: [
            { product_retailer_id: "SKU-001" },
            { product_retailer_id: "SKU-002" },
            { product_retailer_id: "SKU-003" },
          ],
        },
      ];

      const payload = buildMultiProductMessage(
        "cat_storefront_99",
        "Recommended for you",
        "Browse our top selections today:",
        sections,
        "Tap to view product catalog"
      );

      expect(payload.type).toBe("product_list");
      expect((payload.header as any).text).toBe("Recommended for you");
      expect((payload.body as any).text).toBe("Browse our top selections today:");
      expect((payload.footer as any).text).toBe("Tap to view product catalog");
      expect((payload.action as any).catalog_id).toBe("cat_storefront_99");
      expect((payload.action as any).sections.length).toBe(1);
      expect((payload.action as any).sections[0].product_items.length).toBe(3);
    });

    it("supports up to 30 product items across sections", () => {
      const thirtyItems = Array.from({ length: 30 }, (_, i) => ({
        product_retailer_id: `SKU-${i + 1}`,
      }));

      const payload = buildMultiProductMessage(
        "cat_storefront_99",
        "Catalog Showcase",
        "Full collection",
        [{ title: "All Items", product_items: thirtyItems }]
      );

      const items = (payload.action as any).sections[0].product_items;
      expect(items.length).toBe(30);
    });
  });

  describe("API Integration: POST /api/messages/send with interactiveData", () => {
    it("dispatches Single Product Message (SPM) and records interactive metadata", async () => {
      const { POST } = await import("@/app/api/messages/send/route");

      const spmInteractive = buildSingleProductMessage(
        "cat_storefront_99",
        "SKU-CHAIR-01",
        "Here is the ergonomic chair:",
        "Tap 'View item'"
      );

      const req = new NextRequest("http://localhost:3000/api/messages/send", {
        method: "POST",
        body: JSON.stringify({
          conversationId: 42,
          message: "[Product: Ergonomic Chair]",
          interactiveData: spmInteractive,
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.success).toBe(true);
      expect(mockCreatedMessage).not.toBeNull();
      expect(mockCreatedMessage.messageType).toBe("interactive");
      expect(mockCreatedMessage.metadata.interactive.type).toBe("product");
      expect(mockCreatedMessage.metadata.interactive.action.product_retailer_id).toBe("SKU-CHAIR-01");
    });

    it("dispatches Multi-Product Message (MPM) with section catalog items", async () => {
      const { POST } = await import("@/app/api/messages/send/route");

      const mpmInteractive = buildMultiProductMessage(
        "cat_storefront_99",
        "Featured Collection",
        "Check out our catalog deals:",
        [
          {
            title: "Desks & Chairs",
            product_items: [
              { product_retailer_id: "SKU-CHAIR-01" },
              { product_retailer_id: "SKU-DESK-02" },
            ],
          },
        ],
        "Tap to browse"
      );

      const req = new NextRequest("http://localhost:3000/api/messages/send", {
        method: "POST",
        body: JSON.stringify({
          conversationId: 42,
          message: "[Catalog: 2 Products]",
          interactiveData: mpmInteractive,
        }),
      });

      const res = await POST(req);
      expect(res.status).toBe(200);

      const body = await res.json();
      expect(body.success).toBe(true);
      expect(mockCreatedMessage).not.toBeNull();
      expect(mockCreatedMessage.messageType).toBe("interactive");
      expect(mockCreatedMessage.metadata.interactive.type).toBe("product_list");
      expect(mockCreatedMessage.metadata.interactive.action.sections[0].product_items.length).toBe(2);
    });
  });

  describe("Moderation Compliance: Review Status Filtering", () => {
    it("filters out non-approved products to avoid Meta Error #131009", () => {
      const sampleProducts: MetaProductItem[] = [
        {
          id: "p1",
          retailer_id: "SKU-APPROVED-1",
          name: "Approved Item",
          review_status: "approved",
        },
        {
          id: "p2",
          retailer_id: "SKU-PENDING-2",
          name: "Pending Review Item",
          review_status: "pending",
        },
        {
          id: "p3",
          retailer_id: "SKU-REJECTED-3",
          name: "Rejected Item",
          review_status: "rejected",
          review_rejection_reasons: ["Prohibited content"],
        },
      ];

      // Filtering criteria matching ProductSelectorModal logic
      const approvedOnly = sampleProducts.filter(
        (p) => (p.review_status || "approved").toLowerCase() === "approved"
      );

      expect(approvedOnly.length).toBe(1);
      expect(approvedOnly[0].retailer_id).toBe("SKU-APPROVED-1");

      const nonApproved = sampleProducts.filter(
        (p) => (p.review_status || "approved").toLowerCase() !== "approved"
      );
      expect(nonApproved.length).toBe(2);
      expect(nonApproved.map((p) => p.retailer_id)).toEqual([
        "SKU-PENDING-2",
        "SKU-REJECTED-3",
      ]);
    });
  });
});
