import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import {
  isValidMetaOrigin,
  parseMetaSessionMessage,
  launchWhatsAppEmbeddedSignup,
} from "@/lib/meta/embedded-signup";
import * as constants from "@/lib/meta/constants";
import * as fbSdk from "@/lib/meta/facebook-sdk";

describe("Ticket 05: In-Page WhatsApp Embedded Signup Flow with sessionInfoListener", () => {
  beforeEach(() => {
    if (!(globalThis as any).window) {
      (globalThis as any).window = globalThis;
    }
  });

  describe("Origin Validation & Payload Parsing", () => {
    it("strictly accepts only verified Meta/Facebook origins", () => {
      expect(isValidMetaOrigin("https://www.facebook.com")).toBe(true);
      expect(isValidMetaOrigin("https://web.facebook.com")).toBe(true);
      expect(isValidMetaOrigin("https://facebook.com")).toBe(false);
      expect(isValidMetaOrigin("https://evil-phishing.com")).toBe(false);
      expect(isValidMetaOrigin("https://attacker.facebook.com.ru")).toBe(false);
      expect(isValidMetaOrigin("http://www.facebook.com")).toBe(false);
    });

    it("parses valid WA_EMBEDDED_SIGNUP JSON postMessage events", () => {
      const rawStringEvent = JSON.stringify({
        type: "WA_EMBEDDED_SIGNUP",
        event: "FINISH",
        data: {
          phone_number_id: "phone-123",
          waba_id: "waba-456",
          current_step: "PROFILE",
        },
      });

      const parsed = parseMetaSessionMessage(rawStringEvent);
      expect(parsed).toBeDefined();
      expect(parsed?.type).toBe("WA_EMBEDDED_SIGNUP");
      expect(parsed?.event).toBe("FINISH");
      expect(parsed?.data.phone_number_id).toBe("phone-123");
      expect(parsed?.data.waba_id).toBe("waba-456");
    });

    it("ignores non-Meta messages and invalid payloads gracefully", () => {
      expect(parseMetaSessionMessage("invalid string")).toBeNull();
      expect(parseMetaSessionMessage({ type: "SOME_OTHER_EVENT" })).toBeNull();
      expect(parseMetaSessionMessage(null)).toBeNull();
      expect(parseMetaSessionMessage(undefined)).toBeNull();
    });
  });

  describe("launchWhatsAppEmbeddedSignup Coordination", () => {
    let mockFb: any;
    let waitForFbSpy: any;

    beforeEach(() => {
      mockFb = {
        login: (callback: any, options: any) => {},
      };
      waitForFbSpy = spyOn(fbSdk, "waitForFacebookSdk").mockResolvedValue(mockFb);
    });

    afterEach(() => {
      waitForFbSpy.mockRestore();
    });

    it("successfully coordinates FB.login code with sessionInfoListener FINISH event when postMessage arrives first", async () => {
      let capturedCallback: any = null;
      let capturedOptions: any = null;

      mockFb.login = (callback: any, options: any) => {
        capturedCallback = callback;
        capturedOptions = options;
      };

      const launchPromise = launchWhatsAppEmbeddedSignup({
        configId: "1058126053726374",
        timeoutMs: 5000,
      });

      // Allow microtask queue to process waitForFacebookSdk and attach message listener
      await new Promise((resolve) => setTimeout(resolve, 10));

      // Assert options passed to FB.login
      expect(capturedOptions.config_id).toBe("1058126053726374");
      expect(capturedOptions.response_type).toBe("code");
      expect(capturedOptions.override_default_response_type).toBe(true);
      expect(capturedOptions.extras.feature).toBe("whatsapp_embedded_signup");

      // 1. PostMessage arrives first
      const postMessageEvent = new MessageEvent("message", {
        origin: "https://www.facebook.com",
        data: JSON.stringify({
          type: "WA_EMBEDDED_SIGNUP",
          event: "FINISH",
          data: {
            phone_number_id: "phone-987",
            waba_id: "waba-654",
            current_step: "FINAL",
          },
        }),
      });
      window.dispatchEvent(postMessageEvent);

      // 2. FB.login callback fires next with auth code
      capturedCallback({
        authResponse: {
          code: "auth-code-xyz-123",
        },
        status: "connected",
      });

      const result = await launchPromise;
      expect(result.code).toBe("auth-code-xyz-123");
      expect(result.phoneNumberId).toBe("phone-987");
      expect(result.wabaId).toBe("waba-654");
    });

    it("successfully coordinates when FB.login returns code before postMessage event arrives", async () => {
      let capturedCallback: any = null;

      mockFb.login = (callback: any) => {
        capturedCallback = callback;
      };

      const launchPromise = launchWhatsAppEmbeddedSignup({
        configId: "1058126053726374",
        timeoutMs: 5000,
      });

      await new Promise((resolve) => setTimeout(resolve, 10));

      // 1. FB.login fires first
      capturedCallback({
        authResponse: {
          code: "auth-code-first-999",
        },
        status: "connected",
      });

      // 2. PostMessage arrives second
      const postMessageEvent = new MessageEvent("message", {
        origin: "https://web.facebook.com",
        data: JSON.stringify({
          type: "WA_EMBEDDED_SIGNUP",
          event: "FINISH",
          data: {
            phone_number_id: "phone-second-111",
            waba_id: "waba-second-222",
            current_step: "CONFIRM",
          },
        }),
      });
      window.dispatchEvent(postMessageEvent);

      const result = await launchPromise;
      expect(result.code).toBe("auth-code-first-999");
      expect(result.phoneNumberId).toBe("phone-second-111");
      expect(result.wabaId).toBe("waba-second-222");
    });

    it("rejects gracefully when user cancels or closes the dialog", async () => {
      let capturedCallback: any = null;

      mockFb.login = (callback: any) => {
        capturedCallback = callback;
      };

      const launchPromise = launchWhatsAppEmbeddedSignup({
        configId: "1058126053726374",
        timeoutMs: 5000,
      });

      await new Promise((resolve) => setTimeout(resolve, 10));

      // User cancels via Meta popup
      const cancelEvent = new MessageEvent("message", {
        origin: "https://www.facebook.com",
        data: JSON.stringify({
          type: "WA_EMBEDDED_SIGNUP",
          event: "CANCEL",
          data: {
            current_step: "PHONE_NUMBER",
          },
        }),
      });
      window.dispatchEvent(cancelEvent);

      expect(launchPromise).rejects.toThrow("cancelled");
    });
  });
});
