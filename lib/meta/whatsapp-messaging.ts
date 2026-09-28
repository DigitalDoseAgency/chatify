import crypto from "crypto";
import { saveMediaFile } from "@/lib/media-storage";
import { META_API_VERSION, cleanPhoneNumber, getAppUrl } from "./constants";
export { cleanPhoneNumber };

export interface SendTextMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  text: string;
  replyToMessageId?: string;
}

export interface SendTemplateMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  templateName: string;
  languageCode?: string;
  components?: Array<Record<string, unknown>>;
}

export interface MetaSendResult {
  success: boolean;
  metaMessageId?: string;
  error?: string;
  errorCode?: number;
  errorSubcode?: number;
}

/**
 * Calculate WhatsApp 24-hour Customer Service Window status
 * Once a customer sends an inbound message, businesses have 24 hours to respond with free-form text.
 * Outside this window, only approved templates can be dispatched.
 */
export function isCustomerServiceWindowActive(
  lastInboundAt?: Date | string | null
): { isActive: boolean; hoursRemaining: number } {
  if (!lastInboundAt) {
    return { isActive: false, hoursRemaining: 0 };
  }

  const inboundTime =
    typeof lastInboundAt === "string"
      ? new Date(lastInboundAt).getTime()
      : lastInboundAt.getTime();

  const now = Date.now();
  const windowDurationMs = 24 * 60 * 60 * 1000; // 24 hours
  const elapsedMs = now - inboundTime;

  if (elapsedMs < 0 || elapsedMs > windowDurationMs) {
    return { isActive: false, hoursRemaining: 0 };
  }

  const msRemaining = windowDurationMs - elapsedMs;
  const hoursRemaining = Math.max(0, Math.round((msRemaining / (1000 * 60 * 60)) * 10) / 10);

  return { isActive: true, hoursRemaining };
}

/**
 * Cryptographically verify Meta Webhook signature (X-Hub-Signature-256)
 */
export function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string
): boolean {
  const cleanSecret = (appSecret || "").trim().replace(/^["']|["']$/g, "");

  if (!signatureHeader || !cleanSecret) {
    // If no secret configured in dev, pass with warning
    if (process.env.NODE_ENV !== "production" && !cleanSecret) {
      console.warn("[Meta Signature]: META_APP_SECRET is not configured. Skipping HMAC verification.");
      return true;
    }
    return false;
  }

  const cleanSignature = signatureHeader.trim();
  const parts = cleanSignature.split("sha256=");
  if (parts.length !== 2) return false;

  const expectedSignature = parts[1].trim();
  const hmac = crypto.createHmac("sha256", cleanSecret);
  const digest = hmac.update(rawBody).digest("hex");

  try {
    const digestBuf = Buffer.from(digest, "utf8");
    const expectedBuf = Buffer.from(expectedSignature, "utf8");
    if (digestBuf.length !== expectedBuf.length) return false;
    return crypto.timingSafeEqual(digestBuf, expectedBuf);
  } catch {
    return false;
  }
}

/**
 * Send an outbound free-form text message via Meta WhatsApp Cloud API
 */
export async function sendWhatsAppTextMessage(
  params: SendTextMessageParams
): Promise<MetaSendResult> {
  const { phoneNumberId, accessToken, to, text, replyToMessageId } = params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error: "WhatsApp business credentials missing (Phone Number ID or Access Token).",
    };
  }

  const cleanPhone = cleanPhoneNumber(to);
  if (!cleanPhone || cleanPhone.length < 7) {
    return {
      success: false,
      error: `Invalid destination phone number: "${to}".`,
    };
  }

  if (!text || !text.trim()) {
    return {
      success: false,
      error: "Message text cannot be empty.",
    };
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;
  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type: "text",
    text: {
      preview_url: false,
      body: text.trim(),
    },
    ...(replyToMessageId ? { context: { message_id: replyToMessageId } } : {}),
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const err = data.error || {};
      const code = err.code || response.status;
      const subcode = err.error_subcode;
      const message = err.message || `Meta API request failed with status ${response.status}`;

      console.error(`[Meta WhatsApp Send Error ${code}]:`, message);

      return {
        success: false,
        error: message,
        errorCode: code,
        errorSubcode: subcode,
      };
    }

    const metaMessageId =
      Array.isArray(data.messages) && data.messages[0]?.id
        ? (data.messages[0].id as string)
        : undefined;

    return {
      success: true,
      metaMessageId,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Network error contacting Meta Cloud API.";
    console.error("[Meta WhatsApp Network Error]:", errorMsg);
    return {
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * Send an approved WhatsApp template message via Meta WhatsApp Cloud API
 */
export async function sendWhatsAppTemplateMessage(
  params: SendTemplateMessageParams
): Promise<MetaSendResult> {
  const { phoneNumberId, accessToken, to, templateName, languageCode = "en_US", components } = params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error: "WhatsApp business credentials missing (Phone Number ID or Access Token).",
    };
  }

  const cleanPhone = cleanPhoneNumber(to);
  if (!cleanPhone || cleanPhone.length < 7) {
    return {
      success: false,
      error: `Invalid destination phone number: "${to}".`,
    };
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;

  // Normalize any relative media links (e.g., /api/medias/...) in components to absolute public URLs
  const appUrl = getAppUrl();
  const normalizedComponents = components?.map((comp) => {
    const rawComp = comp as Record<string, unknown>;
    if (rawComp.parameters && Array.isArray(rawComp.parameters)) {
      return {
        ...rawComp,
        parameters: rawComp.parameters.map((param: Record<string, unknown>) => {
          const p = { ...param };
          const img = p.image as { link?: string } | undefined;
          if (img?.link && typeof img.link === "string" && img.link.startsWith("/")) {
            p.image = { ...img, link: `${appUrl.replace(/\/$/, "")}${img.link}` };
          }
          const vid = p.video as { link?: string } | undefined;
          if (vid?.link && typeof vid.link === "string" && vid.link.startsWith("/")) {
            p.video = { ...vid, link: `${appUrl.replace(/\/$/, "")}${vid.link}` };
          }
          const doc = p.document as { link?: string } | undefined;
          if (doc?.link && typeof doc.link === "string" && doc.link.startsWith("/")) {
            p.document = { ...doc, link: `${appUrl.replace(/\/$/, "")}${doc.link}` };
          }
          return p;
        }),
      };
    }
    return comp;
  });

  const payload = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      ...(normalizedComponents && normalizedComponents.length > 0 ? { components: normalizedComponents } : {}),
    },
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const err = data.error || {};
      const code = err.code || response.status;
      const subcode = err.error_subcode;
      const message = err.message || `Meta API template dispatch failed (${response.status})`;

      console.error(`[Meta Template Error ${code}]:`, message);

      return {
        success: false,
        error: message,
        errorCode: code,
        errorSubcode: subcode,
      };
    }

    const metaMessageId =
      Array.isArray(data.messages) && data.messages[0]?.id
        ? (data.messages[0].id as string)
        : undefined;

    return {
      success: true,
      metaMessageId,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Network error contacting Meta Cloud API.";
    console.error("[Meta WhatsApp Network Error]:", errorMsg);
    return {
      success: false,
      error: errorMsg,
    };
  }
}

const EXTENSION_MAP: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "audio/ogg": "ogg",
  "audio/ogg; codecs=opus": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "aac",
  "audio/amr": "amr",
  "video/mp4": "mp4",
  "video/3gpp": "3gp",
  "application/pdf": "pdf",
  "text/plain": "txt",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "docx",
};

export interface SendMediaMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  type: "image" | "video" | "audio" | "document";
  mediaUrl?: string;
  mediaId?: string;
  caption?: string;
  filename?: string;
  voice?: boolean; // When true and type is 'audio', flags message as WhatsApp voice note (PTT)
  replyToMessageId?: string;
}

export interface SendInteractiveMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  interactive: Record<string, unknown>;
  replyToMessageId?: string;
}

export interface MarkMessageReadParams {
  phoneNumberId: string;
  accessToken: string;
  messageId: string;
}

export interface UploadMediaParams {
  phoneNumberId: string;
  accessToken: string;
  fileBuffer: Buffer;
  mimeType: string;
  filename: string;
}

/**
 * Upload Media directly to Meta WhatsApp Cloud API
 */
export async function uploadMediaToMeta(
  params: UploadMediaParams
): Promise<{ success: boolean; mediaId?: string; error?: string }> {
  const { phoneNumberId, accessToken, fileBuffer, mimeType, filename } = params;

  if (!phoneNumberId || !accessToken) {
    return { success: false, error: "Missing phoneNumberId or accessToken" };
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/media`;

  // Normalize mime type for Meta media upload
  const normalizedMimeType = mimeType.startsWith("audio/ogg")
    ? "audio/ogg"
    : mimeType;

  const formData = new FormData();
  formData.append(
    "file",
    new Blob([new Uint8Array(fileBuffer)], { type: normalizedMimeType }),
    filename
  );
  formData.append("type", normalizedMimeType);
  formData.append("messaging_product", "whatsapp");

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      const err = data.error || {};
      const msg = err.message || `Meta media upload failed (${res.status})`;
      console.error(`[Meta Media Upload Error ${err.code || res.status}]:`, msg);
      return { success: false, error: msg };
    }

    return {
      success: true,
      mediaId: data.id,
    };
  } catch (err) {
    const errorMsg = err instanceof Error ? err.message : "Network error uploading media to Meta.";
    console.error("[uploadMediaToMeta Network Error]:", errorMsg);
    return { success: false, error: errorMsg };
  }
}

/**
 * Two-Step Download of Inbound Media from Meta Graph API & CDN
 */
export async function downloadMetaMedia(
  mediaId: string,
  accessToken: string
): Promise<{ filename: string; mimeType: string; url: string } | null> {
  try {
    // Step 1: Query Meta Graph API for temporary CDN URL and mime_type
    const metaUrl = `https://graph.facebook.com/${META_API_VERSION}/${mediaId}`;
    const metaRes = await fetch(metaUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!metaRes.ok) {
      console.warn(`[downloadMetaMedia] Failed to get media URL for ${mediaId} (${metaRes.status})`);
      return null;
    }

    const metaData = await metaRes.json();
    const cdnUrl = metaData.url;
    const mimeType = metaData.mime_type || "application/octet-stream";

    if (!cdnUrl) {
      console.warn(`[downloadMetaMedia] No CDN url in Meta response for ${mediaId}`);
      return null;
    }

    // Step 2: Stream binary content from Meta CDN using Bearer auth
    const fileRes = await fetch(cdnUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!fileRes.ok) {
      console.warn(`[downloadMetaMedia] Failed to fetch binary from CDN (${fileRes.status})`);
      return null;
    }

    const arrayBuffer = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Determine extension
    const baseMime = mimeType.split(";")[0].trim().toLowerCase();
    const ext = EXTENSION_MAP[baseMime] || EXTENSION_MAP[mimeType.toLowerCase()] || "bin";
    const filename = `wa_${mediaId}_${Date.now()}.${ext}`;

    await saveMediaFile(buffer, filename);

    return {
      filename,
      mimeType,
      url: `/api/medias/${filename}`,
    };
  } catch (err) {
    console.error("[downloadMetaMedia Error]:", err);
    return null;
  }
}

/**
 * Send an outbound media message via Meta WhatsApp Cloud API
 */
export async function sendWhatsAppMediaMessage(
  params: SendMediaMessageParams
): Promise<MetaSendResult> {
  const { phoneNumberId, accessToken, to, type, mediaUrl, mediaId, caption, filename, voice, replyToMessageId } = params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error: "WhatsApp business credentials missing (Phone Number ID or Access Token).",
    };
  }

  const cleanPhone = cleanPhoneNumber(to);
  if (!cleanPhone || cleanPhone.length < 7) {
    return {
      success: false,
      error: `Invalid destination phone number: "${to}".`,
    };
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;

  const mediaPayload: Record<string, unknown> = {};

  if (mediaId) {
    mediaPayload.id = mediaId;
  } else if (mediaUrl) {
    let fullMediaUrl = mediaUrl;
    if (mediaUrl.startsWith("/")) {
      fullMediaUrl = `${getAppUrl()}${mediaUrl}`;
    }
    mediaPayload.link = fullMediaUrl;
  } else {
    return {
      success: false,
      error: "Either mediaUrl or mediaId must be provided.",
    };
  }

  if (caption && (type === "image" || type === "video" || type === "document")) {
    mediaPayload.caption = caption.trim();
  }
  if (filename && type === "document") {
    mediaPayload.filename = filename.trim();
  }
  // Meta Cloud API: voice messages use type 'audio' with voice: true
  if (type === "audio" && voice) {
    mediaPayload.voice = true;
  }

  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type,
    [type]: mediaPayload,
    ...(replyToMessageId ? { context: { message_id: replyToMessageId } } : {}),
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const err = data.error || {};
      const code = err.code || response.status;
      const subcode = err.error_subcode;
      const message = err.message || `Meta API media dispatch failed (${response.status})`;

      console.error(`[Meta WhatsApp Media Send Error ${code}]:`, message);

      return {
        success: false,
        error: message,
        errorCode: code,
        errorSubcode: subcode,
      };
    }

    const metaMessageId =
      Array.isArray(data.messages) && data.messages[0]?.id
        ? (data.messages[0].id as string)
        : undefined;

    return {
      success: true,
      metaMessageId,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Network error contacting Meta Cloud API.";
    console.error("[Meta WhatsApp Media Network Error]:", errorMsg);
    return {
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * Send an interactive message (Buttons or List) via Meta WhatsApp Cloud API
 */
export async function sendWhatsAppInteractiveMessage(
  params: SendInteractiveMessageParams
): Promise<MetaSendResult> {
  const { phoneNumberId, accessToken, to, interactive, replyToMessageId } = params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error: "WhatsApp business credentials missing (Phone Number ID or Access Token).",
    };
  }

  const cleanPhone = cleanPhoneNumber(to);
  if (!cleanPhone || cleanPhone.length < 7) {
    return {
      success: false,
      error: `Invalid destination phone number: "${to}".`,
    };
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;
  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type: "interactive",
    interactive,
    ...(replyToMessageId ? { context: { message_id: replyToMessageId } } : {}),
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const err = data.error || {};
      const code = err.code || response.status;
      const subcode = err.error_subcode;
      const message = err.message || `Meta API interactive dispatch failed (${response.status})`;

      console.error(`[Meta Interactive Send Error ${code}]:`, message);

      return {
        success: false,
        error: message,
        errorCode: code,
        errorSubcode: subcode,
      };
    }

    const metaMessageId =
      Array.isArray(data.messages) && data.messages[0]?.id
        ? (data.messages[0].id as string)
        : undefined;

    return {
      success: true,
      metaMessageId,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Network error contacting Meta Cloud API.";
    console.error("[Meta WhatsApp Interactive Network Error]:", errorMsg);
    return {
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * Send a Mark-as-Read receipt to Meta WhatsApp Cloud API
 */
export async function markWhatsAppMessageAsRead(
  params: MarkMessageReadParams
): Promise<boolean> {
  const { phoneNumberId, accessToken, messageId } = params;

  if (!phoneNumberId || !accessToken || !messageId) {
    return false;
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;
  const payload = {
    messaging_product: "whatsapp",
    status: "read",
    message_id: messageId,
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    return response.ok && Boolean(data.success);
  } catch (err) {
    console.warn("[markWhatsAppMessageAsRead Warning]:", err);
    return false;
  }
}

