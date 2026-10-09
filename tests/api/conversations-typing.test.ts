import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

// Mock auth
let mockCurrentUser: any = null;
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => mockCurrentUser,
  getEffectiveUserId: (user: any) => user?.tenantUserId || user?.id,
}));

// Mock db queries
let mockConversation: any = null;
let mockLastInbound: any = null;
let mockCredentials: any = null;

mock.module("@/lib/db/queries", () => ({
  getConversationById: async () => mockConversation,
  getLastInboundMessage: async () => mockLastInbound,
  getBusinessCredentialsByUserId: async () => mockCredentials,
}));

// Mock socket server
let capturedSocketEvent: any = null;
mock.module("@/lib/socket/server", () => ({
  emitAgentTyping: (userId: string, conversationId: number, agentName: string) => {
    capturedSocketEvent = { userId, conversationId, agentName };
  },
}));

// Mock whatsapp messaging
let capturedTypingParams: any = null;
let typingIndicatorSuccess = true;

mock.module("@/lib/meta/whatsapp-messaging", () => ({
  sendWhatsAppTypingIndicator: async (params: any) => {
    capturedTypingParams = params;
    return typingIndicatorSuccess;
  },
  isCustomerServiceWindowActive: (lastInboundAt?: any) => {
    if (!lastInboundAt) return { isActive: false, hoursRemaining: 0 };
    const inboundTime = new Date(lastInboundAt).getTime();
    const elapsed = Date.now() - inboundTime;
    const isActive = elapsed < 24 * 60 * 60 * 1000;
    return { isActive, hoursRemaining: isActive ? 20 : 0 };
  },
}));

describe("POST /api/conversations/[id]/typing", () => {
  beforeEach(() => {
    mockCurrentUser = { id: "user_123", username: "Agent Alice" };
    mockConversation = {
      id: 42,
      userId: "user_123",
      customerPhoneNumber: "16505551234",
    };
    mockLastInbound = {
      id: "msg_1",
      conversationId: 42,
      direction: "inbound",
      metaMessageId: "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA=",
      createdAt: new Date(),
    };
    mockCredentials = {
      phoneNumberId: "phone_123",
      accessToken: "token_abc",
    };
    capturedSocketEvent = null;
    capturedTypingParams = null;
    typingIndicatorSuccess = true;
  });

  it("should return 401 if unauthenticated", async () => {
    mockCurrentUser = null;
    const { POST } = await import("@/app/api/conversations/[id]/typing/route");
    const req = new NextRequest("http://localhost/api/conversations/42/typing", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "42" }) });

    expect(res.status).toBe(401);
  });

  it("should return 400 for invalid conversation ID", async () => {
    const { POST } = await import("@/app/api/conversations/[id]/typing/route");
    const req = new NextRequest("http://localhost/api/conversations/invalid/typing", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "not-a-number" }) });

    expect(res.status).toBe(400);
  });

  it("should return 404 if conversation is not found or unauthorized", async () => {
    mockConversation = null;
    const { POST } = await import("@/app/api/conversations/[id]/typing/route");
    const req = new NextRequest("http://localhost/api/conversations/999/typing", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "999" }) });

    expect(res.status).toBe(404);
  });

  it("should return 400 if 24-hour service window has expired", async () => {
    // 25 hours ago
    mockLastInbound.createdAt = new Date(Date.now() - 25 * 60 * 60 * 1000);
    const { POST } = await import("@/app/api/conversations/[id]/typing/route");
    const req = new NextRequest("http://localhost/api/conversations/42/typing", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "42" }) });

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain("Customer service window expired");
  });

  it("should return 400 if no inbound message with metaMessageId exists", async () => {
    mockLastInbound = null;
    const { POST } = await import("@/app/api/conversations/[id]/typing/route");
    const req = new NextRequest("http://localhost/api/conversations/42/typing", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "42" }) });

    expect(res.status).toBe(400);
    const json = await res.json();
    expect(json.error).toContain("No incoming message found");
  });

  it("should dispatch typing indicator to Meta and broadcast to socket room on success", async () => {
    const { POST } = await import("@/app/api/conversations/[id]/typing/route");
    const req = new NextRequest("http://localhost/api/conversations/42/typing", { method: "POST" });
    const res = await POST(req, { params: Promise.resolve({ id: "42" }) });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);

    // Verify Meta dispatch parameters
    expect(capturedTypingParams).toEqual({
      phoneNumberId: "phone_123",
      accessToken: "token_abc",
      messageId: "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA=",
    });

    // Verify socket emission
    expect(capturedSocketEvent).toEqual({
      userId: "user_123",
      conversationId: 42,
      agentName: "Agent Alice",
    });
  });
});
