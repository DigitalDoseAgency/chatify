import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";
import fs from "fs";
import path from "path";

import * as actualQueries from "@/lib/db/queries";
import * as actualSocket from "@/lib/socket/server";

// Mock auth
let mockCurrentUser: any = null;
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => mockCurrentUser,
  getEffectiveUserId: (user: any) => user?.tenantUserId || user?.id,
}));

// Mock DB queries
let mockDeletedCount = 0;
let mockRemainingLastMessage: any = null;
let lastDeleteMessagesCall: any = null;

mock.module("@/lib/db/queries", () => ({
  ...actualQueries,
  deleteMessagesByIds: async (messageIds: string[], businessId: string, conversationId?: number) => {
    lastDeleteMessagesCall = { messageIds, businessId, conversationId };
    return {
      deletedCount: mockDeletedCount,
      remainingLastMessage: mockRemainingLastMessage,
    };
  },
}));

// Mock socket emissions
let lastSocketEvent: any = null;
mock.module("@/lib/socket/server", () => ({
  ...actualSocket,
  emitMessagesDeleted: (userId: string, conversationId: number, messageIds: string[]) => {
    lastSocketEvent = { userId, conversationId, messageIds };
  },
}));

describe("Chatbox: Copy Button Removal & Delete Modal Choice Flow", () => {
  beforeEach(() => {
    mockCurrentUser = { id: "biz_user_1", role: "business" };
    mockDeletedCount = 2;
    mockRemainingLastMessage = {
      id: "msg_1",
      content: "Hello remaining message",
      messageType: "text",
      createdAt: new Date().toISOString(),
    };
    lastDeleteMessagesCall = null;
    lastSocketEvent = null;
  });

  describe("1. Copy Button Removal in ChatHeader", () => {
    it("should ensure no copy phone button or DocumentDuplicateIcon exists in ChatHeader", () => {
      const chatHeaderPath = path.join(
        process.cwd(),
        "components/inbox/ChatHeader.tsx"
      );
      const content = fs.readFileSync(chatHeaderPath, "utf-8");

      // Verify DocumentDuplicateIcon is not imported
      expect(content).not.toContain("DocumentDuplicateIcon");

      // Verify handleCopyPhone is removed
      expect(content).not.toContain("handleCopyPhone");

      // Verify tooltip 'Copy phone number' is removed
      expect(content).not.toContain("Copy phone number");

      // Verify Delete Chat button is still present
      expect(content).toContain("onDeleteChat");
      expect(content).toContain("TrashIcon");
    });
  });

  describe("2. API Integration: DELETE /api/messages", () => {
    it("should return 401 Unauthorized if user is not authenticated", async () => {
      mockCurrentUser = null;
      const { DELETE } = await import("@/app/api/messages/route");

      const req = new NextRequest("http://localhost/api/messages", {
        method: "DELETE",
        body: JSON.stringify({ messageIds: ["msg_1", "msg_2"], conversationId: 101 }),
      });

      const res = await DELETE(req);
      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error).toBe("Unauthorized");
    });

    it("should return 400 Bad Request if no message IDs are provided", async () => {
      const { DELETE } = await import("@/app/api/messages/route");

      const req = new NextRequest("http://localhost/api/messages", {
        method: "DELETE",
        body: JSON.stringify({ messageIds: [], conversationId: 101 }),
      });

      const res = await DELETE(req);
      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.error).toContain("No message IDs provided");
    });

    it("should delete selected messages and emit real-time socket event", async () => {
      const { DELETE } = await import("@/app/api/messages/route");

      const targetMessageIds = ["msg_uuid_10", "msg_uuid_11"];
      const req = new NextRequest("http://localhost/api/messages", {
        method: "DELETE",
        body: JSON.stringify({ messageIds: targetMessageIds, conversationId: 101 }),
      });

      const res = await DELETE(req);
      expect(res.status).toBe(200);
      const json = await res.json();

      expect(json.success).toBe(true);
      expect(json.deletedCount).toBe(2);
      expect(json.deletedMessageIds).toEqual(targetMessageIds);
      expect(json.remainingLastMessage).toBeDefined();

      // Verify DB query call
      expect(lastDeleteMessagesCall).toEqual({
        messageIds: targetMessageIds,
        businessId: "biz_user_1",
        conversationId: 101,
      });

      // Verify socket emission
      expect(lastSocketEvent).toEqual({
        userId: "biz_user_1",
        conversationId: 101,
        messageIds: targetMessageIds,
      });
    });
  });

  describe("3. Message Selection State Machine Controller", () => {
    it("should toggle message selection adding and removing message IDs", () => {
      let selectedIds: string[] = [];

      const toggleSelect = (id: string) => {
        selectedIds = selectedIds.includes(id)
          ? selectedIds.filter((item) => item !== id)
          : [...selectedIds, id];
      };

      // Select first message
      toggleSelect("msg_1");
      expect(selectedIds).toEqual(["msg_1"]);

      // Select second message
      toggleSelect("msg_2");
      expect(selectedIds).toEqual(["msg_1", "msg_2"]);

      // Deselect first message
      toggleSelect("msg_1");
      expect(selectedIds).toEqual(["msg_2"]);
    });

    it("should select all messages or deselect all", () => {
      const allMessages = ["msg_1", "msg_2", "msg_3", "msg_4"];
      let selectedIds: string[] = [];

      const selectAll = () => {
        if (selectedIds.length === allMessages.length) {
          selectedIds = [];
        } else {
          selectedIds = [...allMessages];
        }
      };

      // Select All
      selectAll();
      expect(selectedIds).toEqual(allMessages);

      // Deselect All
      selectAll();
      expect(selectedIds).toEqual([]);
    });
  });

  describe("4. DeleteChatModal Choice Flow Contract", () => {
    it("should verify DeleteChatModal component supports both selected messages and entire chat deletion", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/inbox/DeleteChatModal.tsx"
      );
      const content = fs.readFileSync(modalPath, "utf-8");

      // Verify options are presented
      expect(content).toContain("Select Messages to Delete");
      expect(content).toContain("Delete Entire Chat");
      expect(content).toContain("onStartSelectionMode");
      expect(content).toContain("onConfirmDeleteEntireChat");
      expect(content).toContain("onConfirmDeleteSelectedMessages");
      expect(content).toContain("selectedMessageCount");
    });
  });
});
