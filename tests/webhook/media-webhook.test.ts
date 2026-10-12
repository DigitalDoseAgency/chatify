import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";
import { downloadMetaMedia } from "@/lib/meta/whatsapp-messaging";
import { updateMessageStatus } from "@/lib/db/queries/messages";

describe("Webhook Inbound Media & Lookaside CDN Worker (downloadMetaMedia & Status State Machine)", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("Lookaside CDN Two-Step Download & User-Agent Enforcement", () => {
    it("should include Authorization and User-Agent headers when streaming from Lookaside CDN", async () => {
      let step1Url = "";
      let step2Url = "";
      let step2Headers: HeadersInit | undefined = undefined;

      globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
        const urlStr = url.toString();
        if (urlStr.includes("graph.facebook.com")) {
          step1Url = urlStr;
          return new Response(
            JSON.stringify({
              url: "https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=media_inbound_101",
              mime_type: "image/jpeg",
              sha256: "sha256_mock_hash",
              file_size: 10240,
              id: "media_inbound_101",
            }),
            { status: 200, headers: { "Content-Type": "application/json" } }
          );
        } else if (urlStr.includes("lookaside.fbsbx.com")) {
          step2Url = urlStr;
          step2Headers = init?.headers;
          return new Response(Buffer.from("mock_jpeg_binary_data"), {
            status: 200,
            headers: { "Content-Type": "image/jpeg" },
          });
        }
        return new Response("Not Found", { status: 404 });
      }) as any;

      const result = await downloadMetaMedia("media_inbound_101", "token_xyz");

      expect(result).not.toBeNull();
      expect(result?.mimeType).toBe("image/jpeg");
      expect(result?.url).toContain("/api/medias/wa_media_inbound_101_");

      expect(step1Url).toContain("/media_inbound_101");
      expect(step2Url).toContain("lookaside.fbsbx.com");

      // Verify mandatory headers for Meta CDN
      const headersObj = step2Headers as Record<string, string>;
      expect(headersObj["Authorization"]).toBe("Bearer token_xyz");
      expect(headersObj["User-Agent"]).toBeDefined();
      expect(headersObj["User-Agent"]).toContain("whatsapp-portal");
    });
  });

  describe("Monotonic Status Progression with 'played' Receipt", () => {
    it("should export updateMessageStatus as a valid function", () => {
      expect(typeof updateMessageStatus).toBe("function");
    });
  });
});
