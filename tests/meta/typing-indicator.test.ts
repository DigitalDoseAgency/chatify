import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";
import {
  sendWhatsAppTypingIndicator,
  type SendTypingIndicatorParams,
} from "@/lib/meta/whatsapp-messaging";

describe("Meta WhatsApp Cloud API - sendWhatsAppTypingIndicator", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    // Reset fetch mock before each test
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("should return false if required parameters are missing", async () => {
    const res1 = await sendWhatsAppTypingIndicator({
      phoneNumberId: "",
      accessToken: "token_123",
      messageId: "wamid.123",
    });
    expect(res1).toBe(false);

    const res2 = await sendWhatsAppTypingIndicator({
      phoneNumberId: "phone_123",
      accessToken: "",
      messageId: "wamid.123",
    });
    expect(res2).toBe(false);

    const res3 = await sendWhatsAppTypingIndicator({
      phoneNumberId: "phone_123",
      accessToken: "token_123",
      messageId: "",
    });
    expect(res3).toBe(false);
  });

  it("should dispatch POST /messages with status=read and typing_indicator={type: 'text'}", async () => {
    let capturedUrl = "";
    let capturedHeaders: Record<string, string> = {};
    let capturedBody: any = null;

    globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
      capturedUrl = url.toString();
      capturedHeaders = (init?.headers as Record<string, string>) || {};
      capturedBody = init?.body ? JSON.parse(init.body as string) : null;

      return new Response(JSON.stringify({ success: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as any;

    const params: SendTypingIndicatorParams = {
      phoneNumberId: "10987654321",
      accessToken: "EAAX_test_token",
      messageId: "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA=",
    };

    const result = await sendWhatsAppTypingIndicator(params);

    expect(result).toBe(true);
    expect(capturedUrl).toContain("/10987654321/messages");
    expect(capturedHeaders["Authorization"]).toBe("Bearer EAAX_test_token");
    expect(capturedHeaders["Content-Type"]).toBe("application/json");

    expect(capturedBody).toEqual({
      messaging_product: "whatsapp",
      status: "read",
      message_id: "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA=",
      typing_indicator: {
        type: "text",
      },
    });
  });

  it("should return false when Meta returns an error response", async () => {
    globalThis.fetch = mock(async () => {
      return new Response(
        JSON.stringify({
          error: {
            message: "(#100) Param typing_indicator is invalid",
            type: "OAuthException",
            code: 100,
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }) as any;

    const result = await sendWhatsAppTypingIndicator({
      phoneNumberId: "10987654321",
      accessToken: "token_123",
      messageId: "wamid.invalid",
    });

    expect(result).toBe(false);
  });
});
