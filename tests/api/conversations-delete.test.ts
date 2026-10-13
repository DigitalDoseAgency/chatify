import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";

// Mock auth
let mockCurrentUser: any = null;
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => mockCurrentUser,
  getEffectiveUserId: (user: any) => user?.tenantUserId || user?.id,
}));

// Mock db queries
import * as actualQueries from "@/lib/db/queries";

let mockConversation: any = null;
let mockDeleteConversationResult = true;

mock.module("@/lib/db/queries", () => ({
  ...actualQueries,
  getConversationById: async () => mockConversation,
  deleteConversation: async () => mockDeleteConversationResult,
}));

// Mock socket server
import * as actualSocket from "@/lib/socket/server";
let capturedDeletedEvent: any = null;

mock.module("@/lib/socket/server", () => ({
  ...actualSocket,
  emitConversationDeleted: (userId: string, conversationId: number) => {
    capturedDeletedEvent = { userId, conversationId };
  },
}));

describe("DELETE /api/conversations/[id]", () => {
  beforeEach(() => {
    mockCurrentUser = { id: "user_tenant_1", tenantUserId: "user_tenant_1" };
    mockConversation = { id: 101, userId: "user_tenant_1", customerPhoneNumber: "+1234567890" };
    mockDeleteConversationResult = true;
    capturedDeletedEvent = null;
  });

  it("should return 401 if user is unauthenticated", async () => {
    mockCurrentUser = null;
    const { DELETE } = await import("@/app/api/conversations/[id]/route");
    const req = new NextRequest("http://localhost/api/conversations/101", { method: "DELETE" });
    const res = await DELETE(req, { params: Promise.resolve({ id: "101" }) });

    expect(res.status).toBe(401);
  });

  it("should return 400 for invalid conversation ID", async () => {
    const { DELETE } = await import("@/app/api/conversations/[id]/route");
    const req = new NextRequest("http://localhost/api/conversations/invalid-id", { method: "DELETE" });
    const res = await DELETE(req, { params: Promise.resolve({ id: "invalid-id" }) });

    expect(res.status).toBe(400);
  });

  it("should return 404 if conversation is not found or unauthorized", async () => {
    mockConversation = null;
    const { DELETE } = await import("@/app/api/conversations/[id]/route");
    const req = new NextRequest("http://localhost/api/conversations/999", { method: "DELETE" });
    const res = await DELETE(req, { params: Promise.resolve({ id: "999" }) });

    expect(res.status).toBe(404);
  });

  it("should successfully delete conversation and messages from DB and broadcast socket event", async () => {
    const { DELETE } = await import("@/app/api/conversations/[id]/route");
    const req = new NextRequest("http://localhost/api/conversations/101", { method: "DELETE" });
    const res = await DELETE(req, { params: Promise.resolve({ id: "101" }) });

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.message).toContain("deleted successfully");

    // Verify socket emission
    expect(capturedDeletedEvent).toEqual({
      userId: "user_tenant_1",
      conversationId: 101,
    });
  });

  it("should return 500 if database deletion fails", async () => {
    mockDeleteConversationResult = false;
    const { DELETE } = await import("@/app/api/conversations/[id]/route");
    const req = new NextRequest("http://localhost/api/conversations/101", { method: "DELETE" });
    const res = await DELETE(req, { params: Promise.resolve({ id: "101" }) });

    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.success).toBe(false);
  });
});
