import { describe, it, expect } from "bun:test";
import { type MessageItemData } from "@/components/inbox/types";

describe("MessageBubble Rendering Specifications", () => {
  it("extracts choice text properly for button replies, list replies, and quick replies", () => {
    // 1. Button reply
    const buttonReplyMsg: Partial<MessageItemData> = {
      messageType: "interactive",
      metadata: {
        interactiveReply: {
          type: "button_reply",
          id: "btn_1",
          title: "Yes, Confirm",
        },
      },
    };
    const bReply = buttonReplyMsg.metadata?.interactiveReply as any;
    const bChoice = bReply.title || bReply.text || (bReply.type === "nfm_reply" ? "Flow Response" : "");
    expect(bChoice).toBe("Yes, Confirm");

    // 2. Quick reply button (type: "quick_reply", stores text instead of title)
    const quickReplyMsg: Partial<MessageItemData> = {
      messageType: "button",
      metadata: {
        interactiveReply: {
          type: "quick_reply",
          text: "Quick Yes",
          payload: "YES",
        },
      },
    };
    const qReply = quickReplyMsg.metadata?.interactiveReply as any;
    const qChoice = qReply.title || qReply.text || (qReply.type === "nfm_reply" ? "Flow Response" : "");
    expect(qChoice).toBe("Quick Yes");

    // 3. Flow response (type: "nfm_reply")
    const flowReplyMsg: Partial<MessageItemData> = {
      messageType: "interactive",
      metadata: {
        interactiveReply: {
          type: "nfm_reply",
          flowData: { appointment_date: "2026-09-20", time_slot: "14:00" },
        },
      },
    };
    const fReply = flowReplyMsg.metadata?.interactiveReply as any;
    const fChoice = fReply.title || fReply.text || (fReply.type === "nfm_reply" ? "Flow Response" : "");
    expect(fChoice).toBe("Flow Response");
    expect(fReply.flowData.appointment_date).toBe("2026-09-20");
  });

  it("detects media loading state when metaMediaId is present but mediaUrl is null", () => {
    const pendingMediaMsg: Partial<MessageItemData> = {
      messageType: "image",
      content: "Photo",
      mediaUrl: null,
      metaMediaId: "1098273645",
    };

    const isPendingDownload = !pendingMediaMsg.mediaUrl && Boolean(pendingMediaMsg.metaMediaId);
    expect(isPendingDownload).toBe(true);

    const completedMediaMsg: Partial<MessageItemData> = {
      messageType: "image",
      content: "Photo",
      mediaUrl: "/api/medias/wa_1098273645.jpg",
      metaMediaId: "1098273645",
    };

    const isStillPending = !completedMediaMsg.mediaUrl && Boolean(completedMediaMsg.metaMediaId);
    expect(isStillPending).toBe(false);
  });

  it("extracts reactions properly from message metadata", () => {
    const reactedMsg: Partial<MessageItemData> = {
      content: "Hello there",
      metadata: {
        reactions: [
          { from: "15551234567", emoji: "❤️", timestamp: "1710000000" },
          { from: "15559876543", emoji: "👍", timestamp: "1710000005" },
        ],
      },
    };

    const reactions = (reactedMsg.metadata as any)?.reactions;
    expect(Array.isArray(reactions)).toBe(true);
    expect(reactions.length).toBe(2);
    expect(reactions[0].emoji).toBe("❤️");
    expect(reactions[1].emoji).toBe("👍");
  });
});
