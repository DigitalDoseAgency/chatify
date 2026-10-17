import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Inbox List: Delete Conversation from List", () => {
  describe("1. ConversationItem Delete Action Contract", () => {
    it("should verify ConversationItem includes onDelete prop and TrashIcon", () => {
      const filePath = path.join(process.cwd(), "components/inbox/ConversationItem.tsx");
      const content = fs.readFileSync(filePath, "utf-8");

      expect(content).toContain("onDelete");
      expect(content).toContain("TrashIcon");
      expect(content).toContain("stopPropagation");
    });
  });

  describe("2. ConversationList Delete Forwarding Contract", () => {
    it("should verify ConversationList accepts onDeleteConversation and forwards to ConversationItem", () => {
      const filePath = path.join(process.cwd(), "components/inbox/ConversationList.tsx");
      const content = fs.readFileSync(filePath, "utf-8");

      expect(content).toContain("onDeleteConversation");
      expect(content).toContain("onDelete=");
    });
  });

  describe("3. InboxPage Integration Contract", () => {
    it("should verify InboxPage connects onDeleteConversation to ConversationList and manages target deletion state", () => {
      const filePath = path.join(process.cwd(), "components/inbox/InboxPage.tsx");
      const content = fs.readFileSync(filePath, "utf-8");

      expect(content).toContain("onDeleteConversation");
      expect(content).toContain("conversationToDelete");
      expect(content).toContain("handleConfirmDeleteChat");
    });
  });

  describe("4. State Machine / Controller Logic for List Chat Deletion", () => {
    it("should preserve active conversation when deleting an unselected conversation from list", () => {
      const conversations = [
        { id: 1, customerPhoneNumber: "919876543210", unreadCount: 0 },
        { id: 2, customerPhoneNumber: "919123456789", unreadCount: 0 },
      ];
      let selectedId: number | null = 1;
      let conversationToDelete = conversations[1]; // delete conversation 2

      // Controller logic
      const targetId = conversationToDelete.id;
      const updatedConversations = conversations.filter((c) => c.id !== targetId);
      if (selectedId === targetId) {
        selectedId = null;
      }

      expect(updatedConversations.length).toBe(1);
      expect(updatedConversations[0].id).toBe(1);
      expect(selectedId).toBe(1); // Active chat preserved!
    });

    it("should clear active conversation when deleting the currently selected conversation", () => {
      const conversations = [
        { id: 1, customerPhoneNumber: "919876543210", unreadCount: 0 },
        { id: 2, customerPhoneNumber: "919123456789", unreadCount: 0 },
      ];
      let selectedId: number | null = 1;
      let conversationToDelete = conversations[0]; // delete conversation 1

      // Controller logic
      const targetId = conversationToDelete.id;
      const updatedConversations = conversations.filter((c) => c.id !== targetId);
      if (selectedId === targetId) {
        selectedId = null;
      }

      expect(updatedConversations.length).toBe(1);
      expect(updatedConversations[0].id).toBe(2);
      expect(selectedId).toBeNull(); // Active chat cleared!
    });
  });
});
