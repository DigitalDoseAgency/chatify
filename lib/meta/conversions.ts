import crypto from "crypto";
import { META_API_VERSION, cleanPhoneNumber } from "./constants";
import { metaAdsFetch } from "./ads-logger";

export interface WhatsAppConversionEventParams {
  datasetId: string;
  accessToken: string;
  eventName: "Lead" | "Purchase" | "Schedule" | "Contact" | string;
  phoneE164: string;
  ctwaClid?: string | null;
  value?: number | null;
  currency?: string | null;
  orderId?: string | null;
  eventTime?: number;
  customData?: Record<string, unknown>;
}

export interface CAPIResponse {
  success: boolean;
  eventsReceived?: number;
  fbtraceId?: string;
  error?: string;
  code?: number;
  errorSubcode?: number;
}

/**
 * Normalizes phone number to clean digits and computes SHA-256 hash per Meta specification
 */
export function hashPhoneNumber(rawPhone: string): string {
  const digitsOnly = cleanPhoneNumber(rawPhone);
  return crypto.createHash("sha256").update(digitsOnly).digest("hex");
}

/**
 * Send server-to-server conversion event to Meta Conversions API (CAPI) for Business Messaging
 * Enables closed-loop ad attribution and trains Meta's ad algorithm on high-value customers.
 */
export async function sendWhatsAppConversionEvent({
  datasetId,
  accessToken,
  eventName,
  phoneE164,
  ctwaClid,
  value,
  currency = "USD",
  orderId,
  eventTime,
  customData = {},
}: WhatsAppConversionEventParams): Promise<CAPIResponse> {
  const cleanId = datasetId.trim();
  const token = accessToken.trim();

  if (!cleanId) {
    return {
      success: false,
      error: "Missing Meta Dataset / Pixel ID.",
    };
  }

  if (!token) {
    return {
      success: false,
      error: "Missing Meta API Access Token.",
    };
  }

  const hashedPhone = hashPhoneNumber(phoneE164);
  const timestamp = eventTime || Math.floor(Date.now() / 1000);

  // Construct custom data object
  const mergedCustomData: Record<string, unknown> = { ...customData };
  if (typeof value === "number" && !isNaN(value)) {
    mergedCustomData.value = value;
    mergedCustomData.currency = (currency || "USD").toUpperCase();
  }
  if (orderId) {
    mergedCustomData.order_id = orderId;
  }

  const userPayload: Record<string, unknown> = {
    ph: [hashedPhone],
  };

  if (ctwaClid && ctwaClid.trim()) {
    userPayload.ctwa_clid = ctwaClid.trim();
  }

  const payload = {
    data: [
      {
        event_name: eventName,
        event_time: timestamp,
        action_source: "business_messaging",
        messaging_channel: "whatsapp",
        user_data: userPayload,
        ...(Object.keys(mergedCustomData).length > 0
          ? { custom_data: mergedCustomData }
          : {}),
      },
    ],
  };

  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${cleanId}/events`;
    const res = await metaAdsFetch<{
      events_received?: number;
      fbtrace_id?: string;
      error?: {
        message?: string;
        code?: number;
        error_subcode?: number;
        fbtrace_id?: string;
      };
    }>({
      url,
      method: "POST",
      accessToken: token,
      body: payload,
      description: `Meta CAPI Event: ${eventName}`,
    });

    const data = res.data || {};

    if (!res.ok || data.error) {
      const err = data.error || {};
      let userFriendlyError = err.message || "Failed to dispatch CAPI conversion event.";

      // Common gotcha: Dataset not linked to WABA in Events Manager
      if (err.code === 100 || err.code === 400) {
        if (err.message && err.message.toLowerCase().includes("business_messaging")) {
          userFriendlyError =
            "Meta Dataset is not linked to your WhatsApp Business Account. Please open Meta Events Manager, go to Dataset Settings, and link your WABA under Connected Assets.";
        }
      }

      return {
        success: false,
        error: userFriendlyError,
        code: err.code,
        errorSubcode: err.error_subcode,
        fbtraceId: err.fbtrace_id,
      };
    }

    return {
      success: true,
      eventsReceived: data.events_received ?? 1,
      fbtraceId: data.fbtrace_id,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Network error during CAPI dispatch.",
    };
  }
}
