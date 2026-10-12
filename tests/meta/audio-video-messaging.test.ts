import { describe, it, expect, mock, afterEach } from "bun:test";
import {
  sendWhatsAppMediaMessage,
  uploadMediaToMeta,
  validateMediaConstraints,
} from "@/lib/meta/whatsapp-messaging";

describe("Meta WhatsApp Cloud API - Voice Notes (PTT) & Video Messaging", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("Native Voice Note (PTT) Dispatch", () => {
    it("should set voice: true in audio payload when dispatching voice notes", async () => {
      let capturedBody: any = null;

      globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({
            messages: [{ id: "wamid.voiceNoteTest123" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "token_abc",
        to: "15551234567",
        type: "audio",
        mediaId: "meta_audio_ptt_001",
        voice: true,
      });

      expect(result.success).toBe(true);
      expect(capturedBody.type).toBe("audio");
      expect(capturedBody.audio).toBeDefined();
      expect(capturedBody.audio.id).toBe("meta_audio_ptt_001");
      expect(capturedBody.audio.voice).toBe(true);
    });

    it("should not set voice: true for standard non-voice audio attachments", async () => {
      let capturedBody: any = null;

      globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({
            messages: [{ id: "wamid.audioFileTest123" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "token_abc",
        to: "15551234567",
        type: "audio",
        mediaId: "meta_audio_file_002",
        voice: false,
      });

      expect(result.success).toBe(true);
      expect(capturedBody.audio.id).toBe("meta_audio_file_002");
      expect(capturedBody.audio.voice).toBeUndefined();
    });
  });

  describe("Video Message Dispatch", () => {
    it("should dispatch video message with caption", async () => {
      let capturedBody: any = null;

      globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({
            messages: [{ id: "wamid.videoMsg123" }],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const result = await sendWhatsAppMediaMessage({
        phoneNumberId: "phone_123",
        accessToken: "token_abc",
        to: "15551234567",
        type: "video",
        mediaId: "meta_video_001",
        caption: "Welcome to DigitalDose Portal walkthrough",
      });

      expect(result.success).toBe(true);
      expect(capturedBody.type).toBe("video");
      expect(capturedBody.video.id).toBe("meta_video_001");
      expect(capturedBody.video.caption).toBe("Welcome to DigitalDose Portal walkthrough");
    });
  });

  describe("Pre-flight Audio and Video Size Guards", () => {
    it("should reject audio files greater than 16 MB", () => {
      const oversizedAudio = Buffer.alloc(17 * 1024 * 1024);
      const res = validateMediaConstraints(oversizedAudio, "audio/ogg", "audio");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("16 MB");
    });

    it("should reject video files greater than 16 MB", () => {
      const oversizedVideo = Buffer.alloc(18 * 1024 * 1024);
      const res = validateMediaConstraints(oversizedVideo, "video/mp4", "video");
      expect(res.valid).toBe(false);
      expect(res.error).toContain("16 MB");
    });

    it("should accept valid 10 MB video files", () => {
      const validVideo = Buffer.alloc(10 * 1024 * 1024);
      const res = validateMediaConstraints(validVideo, "video/mp4", "video");
      expect(res.valid).toBe(true);
    });
  });
});
