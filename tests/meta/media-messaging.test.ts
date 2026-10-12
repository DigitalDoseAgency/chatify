import { describe, it, expect, mock, afterEach } from "bun:test";
import {
  sendWhatsAppMediaMessage,
  uploadMediaToMeta,
  validateMediaConstraints,
} from "@/lib/meta/whatsapp-messaging";

describe("Meta WhatsApp Cloud API - Media Messaging (sendWhatsAppMediaMessage & uploadMediaToMeta)", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("Outbound Media Dispatch (sendWhatsAppMediaMessage)", () => {
    it("should dispatch an outbound image message by mediaId with caption", async () => {
      let capturedBody: any = null;
      let capturedUrl = "";

      globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
        capturedUrl = url.toString();
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({
            messaging_product: "whatsapp",
            contacts: [{ input: "15551234567", wa_id: "15551234567" }],
            messages: [{ id: "wamid.mediaImage123" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "token_abc",
        to: "15551234567",
        type: "image",
        mediaId: "meta_img_999",
        caption: "Spring collection portfolio item",
      });

      expect(result.success).toBe(true);
      expect(result.metaMessageId).toBe("wamid.mediaImage123");
      expect(capturedUrl).toContain("/phone_123/messages");
      expect(capturedBody.messaging_product).toBe("whatsapp");
      expect(capturedBody.type).toBe("image");
      expect(capturedBody.image).toBeDefined();
      expect(capturedBody.image.id).toBe("meta_img_999");
      expect(capturedBody.image.caption).toBe("Spring collection portfolio item");
    });

    it("should dispatch an outbound document with custom filename, caption and contextual reply", async () => {
      let capturedBody: any = null;

      globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({
            messages: [{ id: "wamid.docReply456" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "token_abc",
        to: "15551234567",
        type: "document",
        mediaId: "meta_doc_888",
        filename: "Quarterly_Statement_2026.pdf",
        caption: "Please review page 3 for financial breakdowns.",
        replyToMessageId: "wamid.customerInquiry001",
      });

      expect(result.success).toBe(true);
      expect(capturedBody.type).toBe("document");
      expect(capturedBody.document.id).toBe("meta_doc_888");
      expect(capturedBody.document.filename).toBe("Quarterly_Statement_2026.pdf");
      expect(capturedBody.document.caption).toBe("Please review page 3 for financial breakdowns.");
      expect(capturedBody.context?.message_id).toBe("wamid.customerInquiry001");
    });

    it("should truncate caption if it exceeds Meta's 1024 character threshold", async () => {
      let capturedBody: any = null;

      globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({
            messages: [{ id: "wamid.docReplyLong" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const longCaption = "A".repeat(1200);

      const result = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "token_abc",
        to: "15551234567",
        type: "image",
        mediaId: "meta_img_long",
        caption: longCaption,
      });

      expect(result.success).toBe(true);
      expect(capturedBody.image.caption.length).toBe(1024);
    });

    it("should return error if neither mediaId nor mediaUrl is provided", async () => {
      const result = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "token_abc",
        to: "15551234567",
        type: "image",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("Either mediaUrl or mediaId must be provided");
    });

    it("should handle Meta Cloud API media dispatch error response", async () => {
      globalThis.fetch = mock(async () => {
        return new Response(
          JSON.stringify({
            error: {
              message: "Media download error: Cannot download file from URL",
              type: "OAuthException",
              code: 131052,
              error_subcode: 2494010,
              error_data: { details: "Target URL returned 404" },
            },
          }),
          { status: 400, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "token_abc",
        to: "15551234567",
        type: "image",
        mediaUrl: "https://example.com/missing-image.jpg",
      });

      expect(result.success).toBe(false);
      expect(result.errorCode).toBe(131052);
      expect(result.error).toContain("Media download error");
    });
  });

  describe("Pre-flight Media Constraints Validation (validateMediaConstraints)", () => {
    it("should validate and allow compliant image size", () => {
      const smallBuffer = Buffer.alloc(2 * 1024 * 1024); // 2 MB
      const result = validateMediaConstraints(smallBuffer, "image/jpeg", "image");
      expect(result.valid).toBe(true);
    });

    it("should reject image exceeding Meta 5 MB limit", () => {
      const largeBuffer = Buffer.alloc(6 * 1024 * 1024); // 6 MB
      const result = validateMediaConstraints(largeBuffer, "image/jpeg", "image");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("5 MB");
    });

    it("should reject video exceeding Meta 16 MB limit", () => {
      const largeVideo = Buffer.alloc(20 * 1024 * 1024); // 20 MB
      const result = validateMediaConstraints(largeVideo, "video/mp4", "video");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("16 MB");
    });

    it("should reject document exceeding Meta 100 MB limit", () => {
      const hugeDoc = Buffer.alloc(105 * 1024 * 1024); // 105 MB
      const result = validateMediaConstraints(hugeDoc, "application/pdf", "document");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("100 MB");
    });

    it("should reject static sticker exceeding Meta 500 KB limit", () => {
      const largeSticker = Buffer.alloc(600 * 1024); // 600 KB
      const result = validateMediaConstraints(largeSticker, "image/webp", "sticker");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("500 KB");
    });
  });

  describe("Media Upload to Meta (uploadMediaToMeta)", () => {
    it("should normalize audio/ogg; codecs=opus to audio/ogg on upload", async () => {
      let capturedFormData: any = null;

      globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedFormData = init?.body;
        return new Response(
          JSON.stringify({ id: "meta_uploaded_audio_123" }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const buffer = Buffer.alloc(1024);
      const result = await uploadMediaToMeta({
        phoneNumberId: "phone_123",
        accessToken: "token_abc",
        fileBuffer: buffer,
        mimeType: "audio/ogg; codecs=opus",
        filename: "recording.ogg",
      });

      expect(result.success).toBe(true);
      expect(result.mediaId).toBe("meta_uploaded_audio_123");
      expect(capturedFormData).toBeDefined();
    });

    it("should reject oversized files synchronously before making network calls", async () => {
      const fetchCalled = mock(() => {});
      globalThis.fetch = fetchCalled as any;

      const oversizedBuffer = Buffer.alloc(7 * 1024 * 1024); // 7MB image (limit is 5MB)
      const result = await uploadMediaToMeta({
        phoneNumberId: "phone_123",
        accessToken: "token_abc",
        fileBuffer: oversizedBuffer,
        mimeType: "image/jpeg",
        filename: "big_photo.jpg",
      });

      expect(result.success).toBe(false);
      expect(result.error).toContain("5 MB");
      expect(fetchCalled).not.toHaveBeenCalled();
    });
  });
});
