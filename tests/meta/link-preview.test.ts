import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";
import {
  sendWhatsAppTextMessage,
  sendWhatsAppTemplateMessage,
} from "@/lib/meta/whatsapp-messaging";

describe("Meta WhatsApp Cloud API - Link Previews (sendWhatsAppTextMessage)", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("should set preview_url: true by default when text contains an http/https URL", async () => {
    let capturedBody: any = null;

    globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
      capturedBody = init?.body ? JSON.parse(init.body as string) : null;
      return new Response(JSON.stringify({
        messaging_product: "whatsapp",
        contacts: [{ input: "15551234567", wa_id: "15551234567" }],
        messages: [{ id: "wamid.test1234" }],
      }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as any;

    const result = await sendWhatsAppTextMessage({
      phoneNumberId: "phone_123",
      accessToken: "token_abc",
      to: "15551234567",
      text: "Check out our site at https://digitaldose.agency/portfolio today!",
    });

    expect(result.success).toBe(true);
    expect(capturedBody).toBeDefined();
    expect(capturedBody.type).toBe("text");
    expect(capturedBody.text.preview_url).toBe(true);
    expect(capturedBody.text.body).toBe("Check out our site at https://digitaldose.agency/portfolio today!");
  });

  it("should set preview_url: false when text does NOT contain any URL", async () => {
    let capturedBody: any = null;

    globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
      capturedBody = init?.body ? JSON.parse(init.body as string) : null;
      return new Response(JSON.stringify({
        messages: [{ id: "wamid.test1234" }],
      }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as any;

    const result = await sendWhatsAppTextMessage({
      phoneNumberId: "phone_123",
      accessToken: "token_abc",
      to: "15551234567",
      text: "Hello, thank you for contacting customer support. How can I help?",
    });

    expect(result.success).toBe(true);
    expect(capturedBody.text.preview_url).toBe(false);
  });

  it("should respect explicit previewUrl: false even if text contains a URL", async () => {
    let capturedBody: any = null;

    globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
      capturedBody = init?.body ? JSON.parse(init.body as string) : null;
      return new Response(JSON.stringify({
        messages: [{ id: "wamid.test1234" }],
      }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as any;

    const result = await sendWhatsAppTextMessage({
      phoneNumberId: "phone_123",
      accessToken: "token_abc",
      to: "15551234567",
      text: "Your tracking link is https://example.com/track/12345",
      previewUrl: false,
    });

    expect(result.success).toBe(true);
    expect(capturedBody.text.preview_url).toBe(false);
  });

  it("should support contextual reply alongside preview_url: true", async () => {
    let capturedBody: any = null;

    globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
      capturedBody = init?.body ? JSON.parse(init.body as string) : null;
      return new Response(JSON.stringify({
        messages: [{ id: "wamid.test1234" }],
      }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as any;

    const result = await sendWhatsAppTextMessage({
      phoneNumberId: "phone_123",
      accessToken: "token_abc",
      to: "15551234567",
      text: "Here is the pricing: https://digitaldose.agency/pricing",
      replyToMessageId: "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA=",
    });

    expect(result.success).toBe(true);
    expect(capturedBody.text.preview_url).toBe(true);
    expect(capturedBody.context).toEqual({
      message_id: "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA=",
    });
  });

  it("should omit preview_url entirely for template messages", async () => {
    let capturedBody: any = null;

    globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
      capturedBody = init?.body ? JSON.parse(init.body as string) : null;
      return new Response(JSON.stringify({
        messages: [{ id: "wamid.template123" }],
      }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }) as any;

    const result = await sendWhatsAppTemplateMessage({
      phoneNumberId: "phone_123",
      accessToken: "token_abc",
      to: "15551234567",
      templateName: "order_confirmation",
      languageCode: "en_US",
    });

    expect(result.success).toBe(true);
    expect(capturedBody.type).toBe("template");
    expect(capturedBody.template).toBeDefined();
    expect(capturedBody.preview_url).toBeUndefined();
    expect(capturedBody.template.preview_url).toBeUndefined();
  });
});

