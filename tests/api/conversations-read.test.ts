import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";

// Mock auth
let mockCurrentUser: any = null;
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => mockCurrentUser,
  getEffectiveUserId: (user: any) => user?.tenantUserId || user?.id,
}));

// Mock db queries
import * as actualQueries from "@/lib/db/queries";

let mockResetUnreadResult = true;
let mockConversation: any = null;
let mockLastInbound: any = null;
let mockCredentials: any = null;
let mockCascadeCount = 0;

mock.module("@/lib/db/queries", () => ({
  ...actualQueries,
  resetConversationUnread: async () => mockResetUnreadResult,
  getConversationById: async () => mockConversation,
  getLastInboundMessage: async () => mockLastInbound,
  getBusinessCredentialsByUserId: async () => mockCredentials,
  markInboundMessagesAsRead: async () => mockCascadeCount,
}));

// Mock socket server
import * as actualSocket from "@/lib/socket/server";
let capturedReadEvent: any = null;
let capturedUpdatedEvent: any = null;
mock.module("@/lib/socket/server", () => ({
  ...actualSocket,
  emitConversationRead: (userId: string, conversationId: number) => {
    capturedReadEvent = { userId, conversationId };
  },
  emitConversationUpdated: (userId: string, conversation: any) => {
    capturedUpdatedEvent = { userId, conversation };
  },
}));

describe("POST /api/conversations/[id]/read", () => {
  const originalFetch = globalThis.fetch;
  let capturedFetchUrl = "";
  let capturedFetchHeaders: Record<string, string> = {};
  let capturedFetchBody: any = null;

  beforeEach(() => {
    mockCurrentUser = { id: "user_tenant_1", tenantUserId: "user_tenant_1" };
    mockResetUnreadResult = true;
    mockConversation = { id: 101, userId: "user_tenant_1", unreadCount: 0 };
    mockLastInbound = {
      id: "msg_inbound_1",
      conversationId: 101,
      direction: "inbound",
      metaMessageId: "wamid.HBgLMTU1NTAxMjM0NTYVFCE0MzIxOTk=",
      createdAt: new Date(),
    };
    mockCredentials = {
      phoneNumberId: "phone_12345",
      accessToken: "token_abc123",
    };
    mockCascadeCount = 3;
    capturedReadEvent = null;
    capturedUpdatedEvent = null;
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

  it("should return 401 if user is unauthenticated", async () => {
    mockCurrentUser = null;
    const { POST } = await import("@/app/api/conversations/[id]/read/route");
    const req = new NextRequest("http://localhost/api/conversations/101/read", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "101" }) });

    expect(res.status).toBe(401);
  });

  it("should return 400 for invalid conversation ID", async () => {
    const { POST } = await import("@/app/api/conversations/[id]/read/route");
    const req = new NextRequest("http://localhost/api/conversations/xyz/read", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "xyz" }) });

    expect(res.status).toBe(400);
  });

  it("should return 404 if conversation is not found or unauthorized", async () => {
    mockResetUnreadResult = false;
    const { POST } = await import("@/app/api/conversations/[id]/read/route");
    const req = new NextRequest("http://localhost/api/conversations/999/read", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "999" }) });

    expect(res.status).toBe(404);
  });

  it("should successfully mark recent conversation as read, cascade DB status, and dispatch Meta API v26.0", async () => {
    const { POST } = await import("@/app/api/conversations/[id]/read/route");
    const req = new NextRequest("http://localhost/api/conversations/101/read", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "101" }) });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);

    // Give fire-and-forget promise a tick to execute
    await new Promise((r) => setTimeout(r, 10));

    // Verify Meta dispatch occurred for recent message
    expect(capturedFetchUrl).toContain("/phone_12345/messages");
    expect(capturedFetchHeaders["Authorization"]).toBe("Bearer token_abc123");
    expect(capturedFetchBody).toEqual({
      messaging_product: "whatsapp",
      status: "read",
      message_id: "wamid.HBgLMTU1NTAxMjM0NTYVFCE0MzIxOTk=",
    });

    // Verify real-time broadcast
    expect(capturedReadEvent).toEqual({
      userId: "user_tenant_1",
      conversationId: 101,
    });
    expect(capturedUpdatedEvent).toBeDefined();
  });

  it("should bypass Meta API call if latest message is older than 30 days to prevent error 131009", async () => {
    // Message created 35 days ago
    mockLastInbound.createdAt = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000);

    const { POST } = await import("@/app/api/conversations/[id]/read/route");
    const req = new NextRequest("http://localhost/api/conversations/101/read", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "101" }) });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);

    // Give fire-and-forget promise a tick
    await new Promise((r) => setTimeout(r, 10));

    // Meta API call must be bypassed!
    expect(capturedFetchUrl).toBe("");

    // Local real-time event must still fire
    expect(capturedReadEvent).toEqual({
      userId: "user_tenant_1",
      conversationId: 101,
    });
  });

  it("should safely mark conversation as read when no inbound messages exist", async () => {
    mockLastInbound = null;

    const { POST } = await import("@/app/api/conversations/[id]/read/route");
    const req = new NextRequest("http://localhost/api/conversations/101/read", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "101" }) });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);

    await new Promise((r) => setTimeout(r, 10));

    expect(capturedFetchUrl).toBe("");
    expect(capturedReadEvent).toEqual({
      userId: "user_tenant_1",
      conversationId: 101,
    });
  });
});
