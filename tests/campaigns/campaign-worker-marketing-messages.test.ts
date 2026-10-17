import { describe, it, expect, mock, afterEach, beforeEach } from "bun:test";

// Mock database query dependencies before importing the worker
let mockCampaign: any = { id: "camp_123", status: "active" };
let mockMessageRecord: any = { id: "camp_msg_1", status: "pending", metaMessageId: null };
let mockCredentials: any = { phoneNumberId: "phone_corp_999", accessToken: "token_xyz" };

mock.module("@/lib/db/queries/campaigns", () => ({
  getCampaignById: mock(async () => mockCampaign),
  updateCampaignStatus: mock(async () => {}),
}));

mock.module("@/lib/db/queries/campaign-messages", () => ({
  getCampaignMessageById: mock(async () => mockMessageRecord),
  markCampaignMessageProcessing: mock(async () => {}),
  markCampaignMessageSent: mock(async (_id: string, _metaId: string) => {}),
  markCampaignMessageRetrying: mock(async () => {}),
  markCampaignMessageFailed: mock(async () => {}),
  getCampaignMessageStats: mock(async () => ({ total: 1, sent: 1, failed: 0, pending: 0 })),
  resetProcessingCampaignMessagesToPending: mock(async () => {}),
}));

mock.module("@/lib/db/queries/business-credentials", () => ({
  getBusinessCredentialsByUserId: mock(async () => mockCredentials),
}));

// Import worker processor
import { processSingleCampaignMessage } from "@/bullmq/worker";

describe("Ticket 02: Campaign Worker Marketing Messages API & Bidding Integration", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    mockCampaign = { id: "camp_123", status: "active" };
    mockMessageRecord = { id: "camp_msg_1", status: "pending", metaMessageId: null };
    mockCredentials = { phoneNumberId: "phone_corp_999", accessToken: "token_xyz" };
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("should process marketing campaign message and dispatch to /marketing_messages", async () => {
    let capturedUrl = "";
    let capturedBody: any = null;

    globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = url.toString();
      capturedBody = init?.body ? JSON.parse(init.body as string) : null;
      return new Response(
        JSON.stringify({
          messages: [{ id: "wamid.workerMktg123", message_status: "accepted" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as any;

    const result = await processSingleCampaignMessage({
      campaignId: "camp_123",
      userId: "user_tenant_1",
      campaignMessageId: "camp_msg_1",
      customerPhoneNumber: "15559876543",
      recipientName: "Morgan",
      category: "MARKETING",
      templateData: {
        templateName: "flash_autumn_deal",
        category: "MARKETING",
      },
    });

    expect(result.success).toBe(true);
    expect(result.metaMessageId).toBe("wamid.workerMktg123");
    expect(capturedUrl).toContain("/phone_corp_999/marketing_messages");
    expect(capturedBody.messaging_product).toBe("whatsapp");
    expect(capturedBody.template.name).toBe("flash_autumn_deal");
  });

  it("should forward optimization_spec (bid cap) to Marketing Messages API", async () => {
    let capturedBody: any = null;

    globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
      capturedBody = init?.body ? JSON.parse(init.body as string) : null;
      return new Response(
        JSON.stringify({
          messages: [{ id: "wamid.workerBid456" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as any;

    const result = await processSingleCampaignMessage({
      campaignId: "camp_123",
      userId: "user_tenant_1",
      campaignMessageId: "camp_msg_1",
      customerPhoneNumber: "15559876543",
      category: "MARKETING",
      optimizationSpec: {
        bidStrategy: "LOWEST_COST_WITH_BID_CAP",
        bidAmount: 14.75,
      },
      templateData: {
        templateName: "exclusive_member_promo",
        category: "MARKETING",
      },
    });

    expect(result.success).toBe(true);
    expect(capturedBody.optimization_spec).toBeDefined();
    expect(capturedBody.optimization_spec.bid_strategy).toBe("LOWEST_COST_WITH_BID_CAP");
    expect(capturedBody.optimization_spec.bid_amount).toBe(14.75);
  });

  it("should dispatch utility campaign message to standard /messages endpoint", async () => {
    let capturedUrl = "";

    globalThis.fetch = mock(async (url: string | URL | Request) => {
      capturedUrl = url.toString();
      return new Response(
        JSON.stringify({
          messages: [{ id: "wamid.workerUtil789" }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      );
    }) as any;

    const result = await processSingleCampaignMessage({
      campaignId: "camp_123",
      userId: "user_tenant_1",
      campaignMessageId: "camp_msg_1",
      customerPhoneNumber: "15559876543",
      category: "UTILITY",
      templateData: {
        templateName: "shipping_update_notice",
        category: "UTILITY",
      },
    });

    expect(result.success).toBe(true);
    expect(capturedUrl).toContain("/phone_corp_999/messages");
    expect(capturedUrl).not.toContain("/marketing_messages");
  });
});
