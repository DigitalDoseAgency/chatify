import { describe, it, expect, mock, afterEach } from "bun:test";
import {
  createWabaTemplate,
  getTemplatePreviewBodyText,
  type CreateTemplatePayload,
  type MetaTemplate,
} from "@/lib/meta/templates";

describe("Meta WhatsApp Cloud API v26.0 - Authentication & OTP Templates", () => {
  const originalFetch = globalThis.fetch;

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  describe("getTemplatePreviewBodyText helper", () => {
    it("should synthesize verification code copy for AUTHENTICATION template without security recommendation", () => {
      const template: MetaTemplate = {
        id: "tpl_123",
        name: "auth_otp_code",
        status: "APPROVED",
        category: "AUTHENTICATION",
        language: "en_US",
        components: [
          {
            type: "BODY",
            add_security_recommendation: false,
          },
          {
            type: "BUTTONS",
            buttons: [
              {
                type: "OTP",
                otp_type: "COPY_CODE",
                text: "Copy Code",
              },
            ],
          },
        ],
      };

      const preview = getTemplatePreviewBodyText(template);
      expect(preview).toBe("{{1}} is your verification code.");
    });

    it("should synthesize verification code copy with security recommendation and expiration note", () => {
      const template: MetaTemplate = {
        id: "tpl_456",
        name: "auth_otp_secure",
        status: "APPROVED",
        category: "AUTHENTICATION",
        language: "en_US",
        components: [
          {
            type: "BODY",
            add_security_recommendation: true,
          },
          {
            type: "FOOTER",
            code_expiration_minutes: 10,
          },
          {
            type: "BUTTONS",
            buttons: [
              {
                type: "OTP",
                otp_type: "COPY_CODE",
                text: "Copy Code",
              },
            ],
          },
        ],
      };

      const preview = getTemplatePreviewBodyText(template);
      expect(preview).toBe(
        "{{1}} is your verification code.\n\nFor your security, do not share this code.\n\nThis code expires in 10 minutes."
      );
    });

    it("should return component body text for standard MARKETING / UTILITY templates", () => {
      const template: MetaTemplate = {
        id: "tpl_789",
        name: "order_confirmation",
        status: "APPROVED",
        category: "UTILITY",
        language: "en_US",
        components: [
          {
            type: "BODY",
            text: "Hello {{1}}, your order #{{2}} is confirmed!",
          },
        ],
      };

      const preview = getTemplatePreviewBodyText(template);
      expect(preview).toBe("Hello {{1}}, your order #{{2}} is confirmed!");
    });
  });

  describe("createWabaTemplate - COPY_CODE OTP Type", () => {
    it("should normalize and submit compliant COPY_CODE OTP payload to Meta Graph API v26.0", async () => {
      let capturedUrl = "";
      let capturedBody: any = null;

      globalThis.fetch = mock(async (url: string | URL | Request, init?: RequestInit) => {
        capturedUrl = url.toString();
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({
            id: "meta_tpl_copy_101",
            status: "PENDING",
            category: "AUTHENTICATION",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const payload: CreateTemplatePayload = {
        name: "user_login_copy_code",
        language: "en_US",
        category: "AUTHENTICATION",
        message_send_ttl_seconds: 300,
        components: [
          {
            type: "BODY",
            add_security_recommendation: true,
          },
          {
            type: "FOOTER",
            code_expiration_minutes: 5,
          },
          {
            type: "BUTTONS",
            buttons: [
              {
                type: "OTP",
                otp_type: "COPY_CODE",
                text: "Copy Code",
              },
            ],
          },
        ],
      };

      const result = await createWabaTemplate(
        "waba_test_999",
        "EAAB_test_token",
        payload
      );

      expect(result.id).toBe("meta_tpl_copy_101");
      expect(result.status).toBe("PENDING");
      expect(capturedUrl).toContain("https://graph.facebook.com/v26.0/waba_test_999/message_templates");

      // Verify Meta constraints on sent payload
      expect(capturedBody.name).toBe("user_login_copy_code");
      expect(capturedBody.category).toBe("AUTHENTICATION");
      expect(capturedBody.language).toBe("en_US");
      expect(capturedBody.message_send_ttl_seconds).toBe(300);

      // Meta strictly forbids header in AUTHENTICATION
      const hasHeader = capturedBody.components.some((c: any) => c.type === "HEADER");
      expect(hasHeader).toBe(false);

      // Body must only contain add_security_recommendation, no text property
      const bodyComp = capturedBody.components.find((c: any) => c.type === "BODY");
      expect(bodyComp).toBeDefined();
      expect(bodyComp.add_security_recommendation).toBe(true);
      expect(bodyComp.text).toBeUndefined();

      // Footer must only contain code_expiration_minutes
      const footerComp = capturedBody.components.find((c: any) => c.type === "FOOTER");
      expect(footerComp).toBeDefined();
      expect(footerComp.code_expiration_minutes).toBe(5);
      expect(footerComp.text).toBeUndefined();

      // Exactly 1 OTP button
      const buttonsComp = capturedBody.components.find((c: any) => c.type === "BUTTONS");
      expect(buttonsComp).toBeDefined();
      expect(buttonsComp.buttons.length).toBe(1);
      expect(buttonsComp.buttons[0].type).toBe("OTP");
      expect(buttonsComp.buttons[0].otp_type).toBe("COPY_CODE");
      expect(buttonsComp.buttons[0].text).toBe("Copy Code");
    });
  });

  describe("createWabaTemplate - ONE_TAP OTP Type", () => {
    it("should accept valid package_name and signature_hash and configure ONE_TAP button", async () => {
      let capturedBody: any = null;

      globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({
            id: "meta_tpl_onetap_202",
            status: "APPROVED",
            category: "AUTHENTICATION",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const payload: CreateTemplatePayload = {
        name: "user_login_one_tap",
        language: "en_US",
        category: "AUTHENTICATION",
        components: [
          {
            type: "BODY",
            add_security_recommendation: false,
          },
          {
            type: "BUTTONS",
            buttons: [
              {
                type: "OTP",
                otp_type: "ONE_TAP",
                text: "Copy Code",
                autofill_text: "Autofill",
                package_name: "com.digitaldose.app",
                signature_hash: "k7X9p2M1q0z",
              },
            ],
          },
        ],
      };

      const result = await createWabaTemplate(
        "waba_test_999",
        "EAAB_test_token",
        payload
      );

      expect(result.id).toBe("meta_tpl_onetap_202");
      const btn = capturedBody.components.find((c: any) => c.type === "BUTTONS").buttons[0];
      expect(btn.type).toBe("OTP");
      expect(btn.otp_type).toBe("ONE_TAP");
      expect(btn.text).toBe("Copy Code");
      expect(btn.autofill_text).toBe("Autofill");
      expect(btn.package_name).toBe("com.digitaldose.app");
      expect(btn.signature_hash).toBe("k7X9p2M1q0z");
    });

    it("should throw error if ONE_TAP button is missing package_name", async () => {
      const payload: CreateTemplatePayload = {
        name: "invalid_one_tap",
        language: "en_US",
        category: "AUTHENTICATION",
        components: [
          {
            type: "BODY",
            add_security_recommendation: false,
          },
          {
            type: "BUTTONS",
            buttons: [
              {
                type: "OTP",
                otp_type: "ONE_TAP",
                text: "Copy Code",
                signature_hash: "k7X9p2M1q0z",
              },
            ],
          },
        ],
      };

      await expect(
        createWabaTemplate("waba_test_999", "EAAB_test_token", payload)
      ).rejects.toThrow("ONE_TAP OTP templates require an Android package_name and signature_hash.");
    });
  });

  describe("createWabaTemplate - ZERO_TAP OTP Type", () => {
    it("should validate and configure ZERO_TAP button with zero_tap_terms_accepted and supported_apps", async () => {
      let capturedBody: any = null;

      globalThis.fetch = mock(async (_url: string | URL | Request, init?: RequestInit) => {
        capturedBody = init?.body ? JSON.parse(init.body as string) : null;
        return new Response(
          JSON.stringify({
            id: "meta_tpl_zerotap_303",
            status: "APPROVED",
            category: "AUTHENTICATION",
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }) as any;

      const payload: CreateTemplatePayload = {
        name: "user_login_zero_tap",
        language: "en_US",
        category: "AUTHENTICATION",
        components: [
          {
            type: "BODY",
            add_security_recommendation: true,
          },
          {
            type: "BUTTONS",
            buttons: [
              {
                type: "OTP",
                otp_type: "ZERO_TAP",
                text: "Copy Code",
                autofill_text: "Autofill",
                package_name: "com.digitaldose.app",
                signature_hash: "k7X9p2M1q0z",
                zero_tap_terms_accepted: true,
              },
            ],
          },
        ],
      };

      const result = await createWabaTemplate(
        "waba_test_999",
        "EAAB_test_token",
        payload
      );

      expect(result.id).toBe("meta_tpl_zerotap_303");
      const btn = capturedBody.components.find((c: any) => c.type === "BUTTONS").buttons[0];
      expect(btn.type).toBe("OTP");
      expect(btn.otp_type).toBe("ZERO_TAP");
      expect(btn.zero_tap_terms_accepted).toBe(true);
      expect(btn.supported_apps).toBeDefined();
      expect(btn.supported_apps[0].package_name).toBe("com.digitaldose.app");
      expect(btn.supported_apps[0].signature_hash).toBe("k7X9p2M1q0z");
    });

    it("should throw error if ZERO_TAP button does not have zero_tap_terms_accepted: true", async () => {
      const payload: CreateTemplatePayload = {
        name: "invalid_zero_tap",
        language: "en_US",
        category: "AUTHENTICATION",
        components: [
          {
            type: "BODY",
            add_security_recommendation: false,
          },
          {
            type: "BUTTONS",
            buttons: [
              {
                type: "OTP",
                otp_type: "ZERO_TAP",
                text: "Copy Code",
                package_name: "com.digitaldose.app",
                signature_hash: "k7X9p2M1q0z",
                zero_tap_terms_accepted: false,
              },
            ],
          },
        ],
      };

      await expect(
        createWabaTemplate("waba_test_999", "EAAB_test_token", payload)
      ).rejects.toThrow("zero_tap_terms_accepted: true");
    });
  });

  describe("createWabaTemplate - Meta Graph API Authentication Rejections", () => {
    it("should strictly reject AUTHENTICATION templates that include a HEADER", async () => {
      const payload: CreateTemplatePayload = {
        name: "invalid_auth_with_header",
        language: "en_US",
        category: "AUTHENTICATION",
        components: [
          {
            type: "HEADER",
            format: "TEXT",
            text: "Security Verification",
          },
          {
            type: "BODY",
            add_security_recommendation: false,
          },
          {
            type: "BUTTONS",
            buttons: [
              {
                type: "OTP",
                otp_type: "COPY_CODE",
                text: "Copy Code",
              },
            ],
          },
        ],
      };

      await expect(
        createWabaTemplate("waba_test_999", "EAAB_test_token", payload)
      ).rejects.toThrow("Header component is strictly prohibited");
    });

    it("should reject AUTHENTICATION templates with multiple buttons or non-OTP buttons", async () => {
      const payload: CreateTemplatePayload = {
        name: "invalid_auth_two_buttons",
        language: "en_US",
        category: "AUTHENTICATION",
        components: [
          {
            type: "BODY",
            add_security_recommendation: false,
          },
          {
            type: "BUTTONS",
            buttons: [
              {
                type: "OTP",
                otp_type: "COPY_CODE",
                text: "Copy Code",
              },
              {
                type: "QUICK_REPLY",
                text: "Cancel",
              },
            ],
          },
        ],
      };

      await expect(
        createWabaTemplate("waba_test_999", "EAAB_test_token", payload)
      ).rejects.toThrow("maximum of 1 OTP button");
    });

    it("should reject code_expiration_minutes greater than 90", async () => {
      const payload: CreateTemplatePayload = {
        name: "invalid_auth_expiration",
        language: "en_US",
        category: "AUTHENTICATION",
        components: [
          {
            type: "BODY",
            add_security_recommendation: false,
          },
          {
            type: "FOOTER",
            code_expiration_minutes: 120, // Meta max is 90
          },
          {
            type: "BUTTONS",
            buttons: [
              {
                type: "OTP",
                otp_type: "COPY_CODE",
                text: "Copy Code",
              },
            ],
          },
        ],
      };

      await expect(
        createWabaTemplate("waba_test_999", "EAAB_test_token", payload)
      ).rejects.toThrow("between 1 and 90 minutes");
    });
  });
});
