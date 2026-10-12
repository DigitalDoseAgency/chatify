import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";
import * as actualQueries from "@/lib/db/queries";

// Mock business credentials
mock.module("@/lib/db/queries/business-credentials", () => ({
  getBusinessCredentialsByUserId: async () => ({
    phoneNumberId: "phone_bot_123",
    accessToken: "token_bot_abc",
  }),
}));

// Mock flow engine & db queries preserving real exports
mock.module("@/lib/db/queries", () => ({
  ...actualQueries,
  getActiveFlowSession: async () => null,
  updateFlowSessionState: async () => {},
  createMessage: async () => ({ id: "msg_123" }),
  updateConversationLastMessage: async () => null,
}));

mock.module("@/lib/flows/trigger-matcher", () => ({
  findMatchingStartNodeFlow: async () => null,
}));

mock.module("@/lib/db/queries/business-settings", () => ({
  getBusinessSettingsByUserId: async () => null,
}));

describe("Flow Router - Auto-Read Acknowledgment", () => {
  const originalFetch = globalThis.fetch;
  let capturedFetchUrl = "";
  let capturedFetchHeaders: Record<string, string> = {};
  let capturedFetchBody: any = null;

  beforeEach(() => {
    capturedFetchUrl = "";
    capturedFetchHeaders = {};
    capturedFetchBody = null;

    globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
      capturedFetchUrl = url.toString();
      capturedFetchHeaders = (init?.headers as Record<string, string>) || {};
      capturedFetchBody = init?.body ? JSON.parse(init.body as string) : null;
      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as any;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("should trigger mark-as-read for inbound message when metaMessageId is provided", async () => {
    const { routeInboundCustomerMessage } = await import("@/lib/flows/flow-router");

    const outcome = await routeInboundCustomerMessage({
      userId: "user_tenant_1",
      conversationId: 42,
      customerPhoneNumber: "+15551234567",
      contentText: "Hello bot",
      metaMessageId: "wamid.HBgLMTU1NTAxMjM0NTYVFCE0MzIxOTk=",
    });

    expect(outcome.action).toBe("no_action");

    // Wait microtask tick for non-blocking promise
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(capturedFetchUrl).toContain("/phone_bot_123/messages");
    expect(capturedFetchHeaders["Authorization"]).toBe("Bearer token_bot_abc");
    expect(capturedFetchBody).toEqual({
      messaging_product: "whatsapp",
      status: "read",
      message_id: "wamid.HBgLMTU1NTAxMjM0NTYVFCE0MzIxOTk=",
    });
  });

  it("should skip mark-as-read when metaMessageId is omitted", async () => {
    const { routeInboundCustomerMessage } = await import("@/lib/flows/flow-router");

    await routeInboundCustomerMessage({
      userId: "user_tenant_1",
      conversationId: 42,
      customerPhoneNumber: "+15551234567",
      contentText: "Hello bot without wamid",
    });

    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(capturedFetchUrl).toBe("");
  });
});
