import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import {
  isOptOutKeyword,
  handleInboundOptOut,
  DEFAULT_OPT_OUT_KEYWORDS,
  DEFAULT_OPT_OUT_MESSAGE,
} from "@/lib/opt-out/opt-out-service";
import * as userQueries from "@/lib/db/queries/users";
import * as contactQueries from "@/lib/db/queries/contacts";
import * as conversationQueries from "@/lib/db/queries/conversations";
import * as messageQueries from "@/lib/db/queries/messages";
import * as whatsappMessaging from "@/lib/meta/whatsapp-messaging";
import * as socketServer from "@/lib/socket/server";

describe("Opt-Out Keywords Service", () => {
  describe("isOptOutKeyword", () => {
    it("matches default opt-out keywords case-insensitively and with trimmed whitespace", () => {
      expect(isOptOutKeyword("STOP", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("stop", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("  Stop  ", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("UNSUBSCRIBE", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("unsubscribe", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("Cancel", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("OPT OUT", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("opt out", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("opt-out", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("QUIT", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
    });

    it("strips trailing punctuation like ! or . when matching keywords", () => {
      expect(isOptOutKeyword("STOP!", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("stop.", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
      expect(isOptOutKeyword("unsubscribe!", DEFAULT_OPT_OUT_KEYWORDS)).toBe(true);
    });

    it("matches custom user opt-out keywords", () => {
      const customKeywords = ["PAUSE", "LEAVE", "HALT"];
      expect(isOptOutKeyword("pause", customKeywords)).toBe(true);
      expect(isOptOutKeyword("Leave", customKeywords)).toBe(true);
      expect(isOptOutKeyword("HALT!", customKeywords)).toBe(true);
      expect(isOptOutKeyword("STOP", customKeywords)).toBe(false);
    });

    it("does not match regular customer conversations", () => {
      expect(isOptOutKeyword("Hello, I need help with my order", DEFAULT_OPT_OUT_KEYWORDS)).toBe(false);
      expect(isOptOutKeyword("Please do not stop my shipment", DEFAULT_OPT_OUT_KEYWORDS)).toBe(false);
      expect(isOptOutKeyword("I will stop by tomorrow", DEFAULT_OPT_OUT_KEYWORDS)).toBe(false);
      expect(isOptOutKeyword("What is the price?", DEFAULT_OPT_OUT_KEYWORDS)).toBe(false);
      expect(isOptOutKeyword("", DEFAULT_OPT_OUT_KEYWORDS)).toBe(false);
    });
  });

  describe("handleInboundOptOut", () => {
    const mockUserId = "user-uuid-123";
    const mockCustomerPhone = "15551234567";

    let getUserSpy: any;
    let sendMsgSpy: any;
    let getContactSpy: any;
    let deleteContactSpy: any;
    let emitDeletedSpy: any;
    let emitNewMsgSpy: any;
    let emitConvUpdatedSpy: any;
    let createMsgSpy: any;
    let updateConvSpy: any;

    beforeEach(() => {
      getUserSpy = spyOn(userQueries, "getUserById").mockResolvedValue({
        id: mockUserId,
        username: "testbiz",
        email: "biz@test.com",
        optOutKeywords: ["STOP", "UNSUBSCRIBE"],
        optOutMessage: DEFAULT_OPT_OUT_MESSAGE,
      } as any);

      sendMsgSpy = spyOn(whatsappMessaging, "sendWhatsAppTextMessage").mockResolvedValue({
        success: true,
        metaMessageId: "wamid.CONFIRM_OPT_OUT",
      } as any);

      getContactSpy = spyOn(contactQueries, "getContactByUserAndPhone").mockResolvedValue({
        id: "contact-uuid-456",
        userId: mockUserId,
        name: "Test Customer",
        phoneNumber: `+${mockCustomerPhone}`,
      } as any);

      deleteContactSpy = spyOn(contactQueries, "deleteContact").mockResolvedValue(true);
      emitDeletedSpy = spyOn(socketServer, "emitContactDeleted").mockImplementation(() => {});
      emitNewMsgSpy = spyOn(socketServer, "emitNewMessage").mockImplementation(() => {});
      emitConvUpdatedSpy = spyOn(socketServer, "emitConversationUpdated").mockImplementation(() => {});

      createMsgSpy = spyOn(messageQueries, "createMessage").mockResolvedValue({
        id: "msg-out-optout",
        conversationId: 42,
        direction: "outbound",
        content: DEFAULT_OPT_OUT_MESSAGE,
      } as any);

      updateConvSpy = spyOn(conversationQueries, "updateConversationLastMessage").mockResolvedValue({
        id: 42,
        message: DEFAULT_OPT_OUT_MESSAGE,
      } as any);
    });

    afterEach(() => {
      getUserSpy?.mockRestore?.();
      sendMsgSpy?.mockRestore?.();
      getContactSpy?.mockRestore?.();
      deleteContactSpy?.mockRestore?.();
      emitDeletedSpy?.mockRestore?.();
      emitNewMsgSpy?.mockRestore?.();
      emitConvUpdatedSpy?.mockRestore?.();
      createMsgSpy?.mockRestore?.();
      updateConvSpy?.mockRestore?.();
    });

    it("returns isOptOut: false when inbound text does not match opt-out keywords", async () => {
      const result = await handleInboundOptOut({
        userId: mockUserId,
        customerPhoneNumber: mockCustomerPhone,
        contentText: "Hello there!",
        conversationId: 42,
        credential: {
          phoneNumberId: "phone-id-1",
          accessToken: "token-123",
        } as any,
      });

      expect(result.isOptOut).toBe(false);
      expect(result.confirmationSent).toBe(false);
      expect(result.contactDeleted).toBe(false);
    });

    it("sends professional confirmation message and deletes contact when opt-out keyword is received", async () => {
      const sendSpy = spyOn(whatsappMessaging, "sendWhatsAppTextMessage");
      const deleteSpy = spyOn(contactQueries, "deleteContact");
      const emitSpy = spyOn(socketServer, "emitContactDeleted");

      const result = await handleInboundOptOut({
        userId: mockUserId,
        customerPhoneNumber: mockCustomerPhone,
        contentText: "STOP",
        conversationId: 42,
        credential: {
          phoneNumberId: "phone-id-1",
          accessToken: "token-123",
        } as any,
      });

      expect(result.isOptOut).toBe(true);
      expect(result.confirmationSent).toBe(true);
      expect(result.contactDeleted).toBe(true);

      // Verified outbound message was sent via Meta API
      expect(sendSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          phoneNumberId: "phone-id-1",
          accessToken: "token-123",
          to: mockCustomerPhone,
          text: expect.stringContaining("successfully unsubscribed"),
        })
      );

      // Verified contact was deleted from the database
      expect(deleteSpy).toHaveBeenCalledWith(mockUserId, "contact-uuid-456");
      expect(emitSpy).toHaveBeenCalledWith(mockUserId, "contact-uuid-456");
    });
  });
});
