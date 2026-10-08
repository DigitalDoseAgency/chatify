import { describe, it, expect } from "bun:test";
import {
  formatConversationHistoryForAi,
  DEFAULT_AI_SYSTEM_PROMPT,
} from "@/lib/ai/chat-assistant";
import { type Message } from "@/lib/db/schema";

describe("AI Chat Assistant Service", () => {
  describe("formatConversationHistoryForAi", () => {
    it("formats empty history into system prompt and incoming message", () => {
      const messages = formatConversationHistoryForAi([], "Hello, what are your hours?");
      expect(messages).toHaveLength(2);
      expect(messages[0].role).toBe("system");
      expect(messages[0].content).toContain("WhatsApp");
      expect(messages[1].role).toBe("user");
      expect(messages[1].content).toBe("Hello, what are your hours?");
    });

    it("maps inbound messages to user role and outbound messages to assistant role", () => {
      const mockHistory: Partial<Message>[] = [
        {
          id: "msg_1",
          direction: "inbound",
          content: "Hi there",
          createdAt: new Date("2026-09-12T10:00:00Z"),
        },
        {
          id: "msg_2",
          direction: "outbound",
          content: "Hello! How can I help you today?",
          createdAt: new Date("2026-09-12T10:00:05Z"),
        },
      ];

      const messages = formatConversationHistoryForAi(
        mockHistory as Message[],
        "Do you deliver to downtown?"
      );

      expect(messages).toHaveLength(4);
      expect(messages[0].role).toBe("system");
      expect(messages[1].role).toBe("user");
      expect(messages[1].content).toBe("Hi there");
      expect(messages[2].role).toBe("assistant");
      expect(messages[2].content).toBe("Hello! How can I help you today?");
      expect(messages[3].role).toBe("user");
      expect(messages[3].content).toBe("Do you deliver to downtown?");
    });

    it("allows overriding the default system prompt", () => {
      const customPrompt = "You are an automotive repair specialist.";
      const messages = formatConversationHistoryForAi(
        [],
        "Can you change my oil?",
        customPrompt
      );

      expect(messages[0].role).toBe("system");
      expect(messages[0].content).toBe(customPrompt);
    });

    it("filters out messages with empty content", () => {
      const mockHistory: Partial<Message>[] = [
        {
          id: "msg_1",
          direction: "inbound",
          content: "",
          createdAt: new Date("2026-09-12T10:00:00Z"),
        },
        {
          id: "msg_2",
          direction: "outbound",
          content: "Valid reply",
          createdAt: new Date("2026-09-12T10:00:05Z"),
        },
      ];

      const messages = formatConversationHistoryForAi(
        mockHistory as Message[],
        "Next question"
      );

      expect(messages).toHaveLength(3); // system, msg_2, new question
      expect(messages[1].content).toBe("Valid reply");
    });
  });
});
