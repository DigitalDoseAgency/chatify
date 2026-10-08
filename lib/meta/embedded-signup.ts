/**
 * Client-Side WhatsApp Embedded Signup Coordinator
 * Official Meta Docs: https://developers.facebook.com/docs/whatsapp/business-messaging/embedded-signup
 */

import { getMetaConfigId } from "./constants";
import { waitForFacebookSdk } from "./facebook-sdk";
import type { FbLoginResponse, FbEmbeddedSignupExtras } from "@/types/facebook-sdk";

export interface EmbeddedSignupSessionData {
  phoneNumberId?: string;
  wabaId?: string;
  currentStep?: string;
}

export interface LaunchEmbeddedSignupOptions {
  configId?: string;
  sessionInfoVersion?: string | number;
  setup?: Record<string, unknown>;
  timeoutMs?: number;
  onStepChange?: (step: string) => void;
  onSessionFinish?: (session: EmbeddedSignupSessionData) => void;
  onCancel?: (currentStep?: string) => void;
  onError?: (error: string) => void;
}

export interface EmbeddedSignupResult {
  code: string;
  phoneNumberId?: string;
  wabaId?: string;
  currentStep?: string;
}

/**
 * Validates whether an incoming postMessage event originated from trusted Meta/Facebook origins.
 */
export function isValidMetaOrigin(origin: string): boolean {
  try {
    const url = new URL(origin);
    return (
      url.protocol === "https:" &&
      (url.hostname === "facebook.com" ||
        url.hostname.endsWith(".facebook.com"))
    );
  } catch {
    return false;
  }
}

/**
 * Parses and validates raw postMessage data from the Meta popup window.
 */
export function parseMetaSessionMessage(data: unknown): {
  type: string;
  event: string;
  data: Record<string, any>;
} | null {
  try {
    const parsed = typeof data === "string" ? JSON.parse(data) : data;
    if (parsed && typeof parsed === "object" && parsed.type === "WA_EMBEDDED_SIGNUP") {
      return {
        type: parsed.type,
        event: parsed.event || "",
        data: parsed.data || {},
      };
    }
  } catch {
    // Non-JSON message from other extensions; ignore
  }
  return null;
}

/**
 * Launch the official Meta WhatsApp Embedded Signup popup using FB.login and sessionInfoListener.
 * Coordinates the race condition between the postMessage event and FB.login authorization code.
 */
export async function launchWhatsAppEmbeddedSignup(
  options: LaunchEmbeddedSignupOptions = {}
): Promise<EmbeddedSignupResult> {
  const configId = options.configId || getMetaConfigId();
  const sessionInfoVersion = options.sessionInfoVersion || "3";
  const timeoutMs = options.timeoutMs || 300000; // 5 minute max dialog timeout

  // Ensure Facebook SDK is ready before triggering popup
  const fb = await waitForFacebookSdk();

  return new Promise((resolve, reject) => {
    let resolvedCode: string | null = null;
    let resolvedSession: EmbeddedSignupSessionData | null = null;
    let isSettled = false;

    let cleanupTimer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (cleanupTimer) clearTimeout(cleanupTimer);
      if (typeof window !== "undefined") {
        window.removeEventListener("message", sessionInfoListener);
      }
    };

    const tryFinalize = () => {
      if (isSettled) return;

      // Both the auth code from FB.login and the session metadata from postMessage have arrived
      if (resolvedCode && resolvedSession) {
        isSettled = true;
        cleanup();
        resolve({
          code: resolvedCode,
          phoneNumberId: resolvedSession.phoneNumberId,
          wabaId: resolvedSession.wabaId,
          currentStep: resolvedSession.currentStep,
        });
        return;
      }

      // Fallback: If FB.login completed with code but postMessage didn't supply session data
      // (e.g. older browser or popup closed without postMessage trigger), resolve with code
      if (resolvedCode && !resolvedSession) {
        // Small 1.5s grace period for trailing postMessage arrival
        setTimeout(() => {
          if (!isSettled && resolvedCode) {
            isSettled = true;
            cleanup();
            resolve({
              code: resolvedCode,
              phoneNumberId: resolvedSession?.phoneNumberId,
              wabaId: resolvedSession?.wabaId,
              currentStep: resolvedSession?.currentStep,
            });
          }
        }, 1500);
      }
    };

    // 1. Install sessionInfoListener to capture cross-origin window events
    const sessionInfoListener = (event: MessageEvent) => {
      if (!isValidMetaOrigin(event.origin)) {
        return;
      }

      const payload = parseMetaSessionMessage(event.data);
      if (!payload) return;

      const eventName = String(payload.event || "").toUpperCase();

      if (eventName === "FINISH" || eventName.startsWith("FINISH")) {
        const phoneId =
          payload.data.phone_number_id ||
          payload.data.phoneNumberId ||
          payload.data.phone_id ||
          payload.data.phoneId;

        const wabaId =
          payload.data.waba_id ||
          payload.data.wabaId ||
          payload.data.business_account_id ||
          payload.data.businessAccountId ||
          payload.data.whatsapp_business_account_id;

        const step = payload.data.current_step || payload.data.currentStep;

        resolvedSession = {
          phoneNumberId: phoneId ? String(phoneId).trim() : undefined,
          wabaId: wabaId ? String(wabaId).trim() : undefined,
          currentStep: step,
        };

        options.onSessionFinish?.(resolvedSession);
        tryFinalize();
      } else if (eventName === "CANCEL" || eventName.startsWith("CANCEL")) {
        const step = payload.data.current_step || payload.data.currentStep;
        options.onCancel?.(step);
        if (!isSettled && !resolvedCode) {
          isSettled = true;
          cleanup();
          reject(new Error("WhatsApp Embedded Signup was cancelled by user."));
        }
      } else if (eventName === "ERROR" || eventName.startsWith("ERROR")) {
        const errorMsg =
          payload.data.error_message ||
          payload.data.error ||
          "Meta Embedded Signup encountered an unexpected error.";
        options.onError?.(errorMsg);
        if (!isSettled) {
          isSettled = true;
          cleanup();
          reject(new Error(errorMsg));
        }
      } else if (payload.data.current_step) {
        options.onStepChange?.(payload.data.current_step);
      }
    };

    if (typeof window !== "undefined") {
      window.addEventListener("message", sessionInfoListener);
    }

    // Set timeout to prevent infinite hanging if user abandons popup
    cleanupTimer = setTimeout(() => {
      if (!isSettled) {
        isSettled = true;
        cleanup();
        reject(
          new Error(
            "[Embedded Signup]: Flow timed out waiting for user completion."
          )
        );
      }
    }, timeoutMs);

    // 2. Launch FB.login with WhatsApp Embedded Signup parameters
    const loginExtras: FbEmbeddedSignupExtras = {
      feature: "whatsapp_embedded_signup",
      sessionInfoVersion,
    };
    if (options.setup) {
      loginExtras.setup = options.setup;
    }

    const loginParams: Record<string, any> = configId
      ? {
          config_id: configId,
          response_type: "code",
          override_default_response_type: true,
          extras: loginExtras,
        }
      : {
          scope: "whatsapp_business_management,whatsapp_business_messaging,business_management,public_profile",
          response_type: "code",
          override_default_response_type: true,
        };

    fb.login(
      (response: FbLoginResponse) => {
        if (response.authResponse?.code) {
          resolvedCode = response.authResponse.code;
          tryFinalize();
        } else {
          // User closed the popup without authorizing or cancelled
          if (!isSettled && !resolvedSession) {
            isSettled = true;
            cleanup();
            reject(
              new Error("User closed the dialog or declined authorization.")
            );
          }
        }
      },
      loginParams
    );
  });
}

/**
 * Submit resolved Embedded Signup credentials to the backend endpoint
 */
export async function submitEmbeddedSignupCredentials(payload: {
  code: string;
  wabaId?: string;
  phoneNumberId?: string;
}): Promise<{
  success: boolean;
  error?: string;
  wabaId?: string;
  phoneNumberId?: string;
}> {
  try {
    const res = await fetch("/api/whatsapp/embedded-signup", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      return {
        success: false,
        error: data.error || `Server returned error (${res.status})`,
      };
    }

    return {
      success: true,
      wabaId: data.wabaId,
      phoneNumberId: data.phoneNumberId,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to connect WhatsApp account";
    return {
      success: false,
      error: message,
    };
  }
}
