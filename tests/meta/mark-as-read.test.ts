import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";
import {
  markWhatsAppMessageAsRead,
  type MarkMessageReadParams,
  type MarkMessageReadResult,
} from "@/lib/meta/whatsapp-messaging";
import { META_API_VERSION } from "@/lib/meta/constants";

describe("Meta WhatsApp Cloud API v26.0 - markWhatsAppMessageAsRead", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    // Reset fetch before each test
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("should return failure result if required parameters are missing", async () => {
    const res1 = await markWhatsAppMessageAsRead({
      phoneNumberId: "",
      accessToken: "valid_token",
      messageId: "wamid.123",
    });
    expect(res1.success).toBe(false);
    expect(res1.errorMessage).toBeDefined();

    const res2 = await markWhatsAppMessageAsRead({
      phoneNumberId: "phone_123",
      accessToken: "",
      messageId: "wamid.123",
    });
    expect(res2.success).toBe(false);

    const res3 = await markWhatsAppMessageAsRead({
      phoneNumberId: "phone_123",
      accessToken: "valid_token",
      messageId: "",
    });
    expect(res3.success).toBe(false);
  });

  it("should dispatch POST /messages with status=read and messaging_product=whatsapp targeting Meta Graph API v26.0", async () => {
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

    const params: MarkMessageReadParams = {
      phoneNumberId: "phone_99887766",
      accessToken: "EAAB_test_access_token_v26",
      messageId: "wamid.HBgLMTU1NTAxMjM0NTYVFCE0MzIxOTk=",
    };

    const result: MarkMessageReadResult = await markWhatsAppMessageAsRead(params);

    expect(result.success).toBe(true);
    expect(result.errorCode).toBeUndefined();
    expect(capturedUrl).toContain(`/${META_API_VERSION}/phone_99887766/messages`);
    expect(capturedHeaders["Authorization"]).toBe("Bearer EAAB_test_access_token_v26");
    expect(capturedHeaders["Content-Type"]).toBe("application/json");

    expect(capturedBody).toEqual({
      messaging_product: "whatsapp",
      status: "read",
      message_id: "wamid.HBgLMTU1NTAxMjM0NTYVFCE0MzIxOTk=",
    });
  });

  it("should capture and parse Meta error code 131009 when message ID is invalid or older than 30 days", async () => {
    globalThis.fetch = mock(async () => {
      return new Response(
        JSON.stringify({
          error: {
            message: "(#131009) Parameter value is not valid",
            type: "OAuthException",
            code: 131009,
            error_data: {
              messaging_product: "whatsapp",
              details: "Message ID is not valid or message is older than 30 days.",
            },
          },
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }) as any;

    const result = await markWhatsAppMessageAsRead({
      phoneNumberId: "phone_123",
      accessToken: "token_123",
      messageId: "wamid.expired_or_invalid",
    });

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe(131009);
    expect(result.errorMessage).toContain("Parameter value is not valid");
  });

  it("should capture and parse Meta error code 190 on expired or invalid access token", async () => {
    globalThis.fetch = mock(async () => {
      return new Response(
        JSON.stringify({
          error: {
            message: "Error validating access token: Session has expired.",
            type: "OAuthException",
            code: 190,
          },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }) as any;

    const result = await markWhatsAppMessageAsRead({
      phoneNumberId: "phone_123",
      accessToken: "token_expired",
      messageId: "wamid.valid_msg",
    });

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe(190);
    expect(result.errorMessage).toContain("Error validating access token");
  });

  it("should capture and parse Meta error code 130429 on rate limiting", async () => {
    globalThis.fetch = mock(async () => {
      return new Response(
        JSON.stringify({
          error: {
            message: "(#130429) Rate limit hit",
            type: "OAuthException",
            code: 130429,
          },
        }),
        { status: 429, headers: { "Content-Type": "application/json" } }
      );
    }) as any;

    const result = await markWhatsAppMessageAsRead({
      phoneNumberId: "phone_123",
      accessToken: "token_123",
      messageId: "wamid.valid_msg",
    });

    expect(result.success).toBe(false);
    expect(result.errorCode).toBe(130429);
  });

  it("should handle network exceptions gracefully and return failure result", async () => {
    globalThis.fetch = mock(async () => {
      throw new Error("DNS resolution failed or connection reset");
    }) as any;

    const result = await markWhatsAppMessageAsRead({
      phoneNumberId: "phone_123",
      accessToken: "token_123",
      messageId: "wamid.valid_msg",
    });

    expect(result.success).toBe(false);
    expect(result.errorMessage).toContain("DNS resolution failed");
  });
});
