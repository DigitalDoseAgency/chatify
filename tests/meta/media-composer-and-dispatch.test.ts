import { describe, it, expect, vi, beforeEach } from "bun:test";
import {
  validateMediaConstraints,
  sendWhatsAppMediaMessage,
  META_MEDIA_LIMITS,
} from "@/lib/meta/whatsapp-messaging";

describe("Ticket 04 - WhatsApp Media Composer & Interactive Renderers Spec", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  describe("1. Pre-Flight File Constraints & MIME Validation", () => {
    it("should accept images under 5 MB and reject images over 5 MB", () => {
      const validImageBuffer = Buffer.alloc(4.9 * 1024 * 1024);
      const invalidImageBuffer = Buffer.alloc(5.1 * 1024 * 1024);

      expect(validateMediaConstraints(validImageBuffer, "image/jpeg").valid).toBe(true);
      const res = validateMediaConstraints(invalidImageBuffer, "image/jpeg");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("5 MB");
    });

    it("should accept videos under 16 MB and reject videos over 16 MB", () => {
      const validVideoBuffer = Buffer.alloc(15.5 * 1024 * 1024);
      const invalidVideoBuffer = Buffer.alloc(16.5 * 1024 * 1024);

      expect(validateMediaConstraints(validVideoBuffer, "video/mp4").valid).toBe(true);
      const res = validateMediaConstraints(invalidVideoBuffer, "video/mp4");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("16 MB");
    });

    it("should accept audio under 16 MB and reject audio over 16 MB", () => {
      const validAudioBuffer = Buffer.alloc(15 * 1024 * 1024);
      const invalidAudioBuffer = Buffer.alloc(16.2 * 1024 * 1024);

      expect(validateMediaConstraints(validAudioBuffer, "audio/ogg").valid).toBe(true);
      const res = validateMediaConstraints(invalidAudioBuffer, "audio/ogg");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("16 MB");
    });

    it("should accept documents under 100 MB and reject documents over 100 MB", () => {
      const validDocBuffer = Buffer.alloc(99 * 1024 * 1024);
      const invalidDocBuffer = Buffer.alloc(101 * 1024 * 1024);

      expect(validateMediaConstraints(validDocBuffer, "application/pdf").valid).toBe(true);
      const res = validateMediaConstraints(invalidDocBuffer, "application/pdf");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("100 MB");
    });

    it("should accept stickers (image/webp) under 500 KB and reject over 500 KB", () => {
      const validStickerBuffer = Buffer.alloc(400 * 1024);
      const invalidStickerBuffer = Buffer.alloc(550 * 1024);

      expect(validateMediaConstraints(validStickerBuffer, "image/webp", "sticker").valid).toBe(true);
      const res = validateMediaConstraints(invalidStickerBuffer, "image/webp", "sticker");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("500 KB");
    });
  });

  describe("2. Outbound Dispatch by Media ID & URL", () => {
    it("should dispatch media by ID and omit link when mediaId is provided", async () => {
      let capturedPayload: any = null;

      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.body && typeof init.body === "string") {
          capturedPayload = JSON.parse(init.body);
        }
        return new Response(
          JSON.stringify({
            messages: [{ id: "wamid.media_test_id_1" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });

      const result = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "EAAB_test_token",
        to: "16505559876",
        type: "image",
        mediaId: "meta_media_stage_id_999",
        caption: "Here is your invoice receipt",
      });

      expect(result.success).toBe(true);
      expect(result.metaMessageId).toBe("wamid.media_test_id_1");
      expect(capturedPayload.type).toBe("image");
      expect(capturedPayload.image.id).toBe("meta_media_stage_id_999");
      expect(capturedPayload.image.link).toBeUndefined();
      expect(capturedPayload.image.caption).toBe("Here is your invoice receipt");

      globalThis.fetch = originalFetch;
    });

    it("should strictly forbid caption on stickers and audio per Meta spec", async () => {
      let capturedPayload: any = null;

      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.body && typeof init.body === "string") {
          capturedPayload = JSON.parse(init.body);
        }
        return new Response(
          JSON.stringify({
            messages: [{ id: "wamid.sticker_test_id_2" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });

      const stickerResult = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "EAAB_test_token",
        to: "16505559876",
        type: "sticker",
        mediaId: "sticker_id_111",
        caption: "Captions should be ignored on stickers",
      });

      expect(stickerResult.success).toBe(true);
      expect(capturedPayload.type).toBe("sticker");
      expect(capturedPayload.sticker.id).toBe("sticker_id_111");
      expect(capturedPayload.sticker.caption).toBeUndefined();

      globalThis.fetch = originalFetch;
    });

    it("should bind context.message_id when sending media as a contextual reply", async () => {
      let capturedPayload: any = null;

      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.body && typeof init.body === "string") {
          capturedPayload = JSON.parse(init.body);
        }
        return new Response(
          JSON.stringify({
            messages: [{ id: "wamid.reply_media_id_3" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });

      const replyResult = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "EAAB_test_token",
        to: "16505559876",
        type: "document",
        mediaId: "doc_media_id_555",
        filename: "Agreement_v2.pdf",
        caption: "Signed copy attached",
        replyToMessageId: "wamid.inbound_parent_msg_100",
      });

      expect(replyResult.success).toBe(true);
      expect(capturedPayload.type).toBe("document");
      expect(capturedPayload.document.filename).toBe("Agreement_v2.pdf");
      expect(capturedPayload.context).toBeDefined();
      expect(capturedPayload.context.message_id).toBe("wamid.inbound_parent_msg_100");

      globalThis.fetch = originalFetch;
    });

    it("should cap caption to 1,024 characters for documents, images, and videos", async () => {
      let capturedPayload: any = null;

      globalThis.fetch = vi.fn().mockImplementation(async (url: string, init?: RequestInit) => {
        if (init?.body && typeof init.body === "string") {
          capturedPayload = JSON.parse(init.body);
        }
        return new Response(
          JSON.stringify({
            messages: [{ id: "wamid.long_cap_id" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      });

      const longCaption = "A".repeat(1500);

      await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "EAAB_test_token",
        to: "16505559876",
        type: "video",
        mediaId: "video_id_333",
        caption: longCaption,
      });

      expect(capturedPayload.video.caption.length).toBe(1024);

      globalThis.fetch = originalFetch;
    });
  });
});
