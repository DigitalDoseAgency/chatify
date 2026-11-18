import crypto from "crypto";
import { saveMediaFile } from "@/lib/media-storage";
import {
  META_API_VERSION,
  cleanPhoneNumber,
  getAppUrl,
  resolveMetaMessagingEndpoint,
} from "./constants";
export { cleanPhoneNumber };

export interface SendTextMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  text: string;
  replyToMessageId?: string;
  previewUrl?: boolean;
}

export interface SendTemplateMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  templateName: string;
  languageCode?: string;
  components?: Array<Record<string, unknown>>;
  category?: "MARKETING" | "UTILITY" | "AUTHENTICATION" | string;
  optimizationSpec?: {
    bidStrategy?: "LOWEST_COST_WITH_BID_CAP";
    bidAmount?: number;
  };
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
  lastInboundAt?: Date | string | null,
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
  const hoursRemaining = Math.max(
    0,
    Math.round((msRemaining / (1000 * 60 * 60)) * 10) / 10,
  );

  return { isActive: true, hoursRemaining };
}

/**
 * Cryptographically verify Meta Webhook signature (X-Hub-Signature-256)
 */
export function verifyMetaWebhookSignature(
  rawBody: string,
  signatureHeader: string | null,
  appSecret: string,
): boolean {
  const cleanSecret = (appSecret || "").trim().replace(/^["']|["']$/g, "");

  if (!signatureHeader || !cleanSecret) {
    // If no secret configured in dev, pass with warning
    if (process.env.NODE_ENV !== "production" && !cleanSecret) {
      console.warn(
        "[Meta Signature]: META_APP_SECRET is not configured. Skipping HMAC verification.",
      );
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

export interface ParsedAccountSettingsUpdate {
  phoneNumberId?: string;
  callPermissionMode?: "OPT_IN" | "OPT_OUT" | "NOT_SET" | string;
  event?: string;
  timestamp?: number;
  rawSettings?: Record<string, unknown>;
}

/**
 * Safely parses and normalizes Meta Graph API v27.0 account_settings_update webhook payloads
 * (e.g. business-initiated calling call_permission_mode updates).
 */
export function parseAccountSettingsUpdateEvent(
  value: unknown
): ParsedAccountSettingsUpdate {
  if (!value || typeof value !== "object") {
    return {};
  }

  const v = value as Record<string, unknown>;
  const settingsObj =
    v.settings && typeof v.settings === "object"
      ? (v.settings as Record<string, unknown>)
      : undefined;

  const rawMode =
    v.call_permission_mode ||
    v.call_permission ||
    settingsObj?.call_permission_mode ||
    settingsObj?.call_permission;

  const callPermissionMode =
    typeof rawMode === "string" ? rawMode.trim().toUpperCase() : undefined;

  const rawPhoneId =
    v.phone_number_id ||
    (v.metadata as any)?.phone_number_id ||
    settingsObj?.phone_number_id;

  const phoneNumberId =
    rawPhoneId !== undefined && rawPhoneId !== null
      ? String(rawPhoneId).trim()
      : undefined;

  const event = typeof v.event === "string" ? v.event : undefined;

  const rawTimestamp = v.timestamp || (v.metadata as any)?.timestamp;
  const timestamp =
    typeof rawTimestamp === "number"
      ? rawTimestamp
      : typeof rawTimestamp === "string"
      ? parseInt(rawTimestamp, 10) || undefined
      : undefined;

  return {
    phoneNumberId,
    callPermissionMode,
    event,
    timestamp,
    rawSettings: settingsObj || v,
  };
}

/**
 * Format Meta Cloud API error responses into actionable diagnostic messages
 */
export function formatMetaErrorMessage(err: {
  message?: string;
  code?: number;
  error_subcode?: number;
  error_data?: { details?: string };
}): string {
  const rawMsg = err.message || "";
  const details = err.error_data?.details;
  const baseMsg = details ? `${rawMsg}: ${details}` : rawMsg;

  // Error Code 100: "Unsupported post request. Object with ID '...' does not exist..."
  if (
    err.code === 100 &&
    (baseMsg.toLowerCase().includes("unsupported post request") ||
      baseMsg.toLowerCase().includes("does not support this operation"))
  ) {
    const idMatch = baseMsg.match(/Object with ID '(\d+)'/);
    const id = idMatch ? idMatch[1] : "provided ID";
    return (
      `Meta API Error (Code 100): Object with ID '${id}' does not support this operation or cannot be accessed due to missing permissions. ` +
      `This error commonly happens when a WhatsApp Business Account ID (WABA ID) was mistakenly entered as the 'Phone Number ID' in settings. ` +
      `Please ensure you are using the 'Phone number ID' (found under Meta App Dashboard > WhatsApp > API Setup), and that your Access Token has permissions for this phone number.`
    );
  }

  return baseMsg || "Meta API request failed.";
}

/**
 * Send an outbound free-form text message via Meta WhatsApp Cloud API
 */
export async function sendWhatsAppTextMessage(
  params: SendTextMessageParams,
): Promise<MetaSendResult> {
  const { phoneNumberId, accessToken, to, text, replyToMessageId, previewUrl } =
    params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error:
        "WhatsApp business credentials missing (Phone Number ID or Access Token).",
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

  const containsUrl = /(https?:\/\/[^\s]+)/i.test(text);
  const shouldPreviewUrl =
    typeof previewUrl === "boolean" ? previewUrl : containsUrl;

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;
  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type: "text",
    text: {
      preview_url: shouldPreviewUrl,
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
      const message = formatMetaErrorMessage(err);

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
    const errorMsg =
      err instanceof Error
        ? err.message
        : "Network error contacting Meta Cloud API.";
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
  params: SendTemplateMessageParams,
): Promise<MetaSendResult> {
  const {
    phoneNumberId,
    accessToken,
    to,
    templateName,
    languageCode = "en_US",
    components,
    category,
    optimizationSpec,
  } = params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error:
        "WhatsApp business credentials missing (Phone Number ID or Access Token).",
    };
  }

  const cleanPhone = cleanPhoneNumber(to);
  if (!cleanPhone || cleanPhone.length < 7) {
    return {
      success: false,
      error: `Invalid destination phone number: "${to}".`,
    };
  }

  const url = resolveMetaMessagingEndpoint(
    phoneNumberId,
    category,
    true,
    META_API_VERSION,
  );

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
          if (
            img?.link &&
            typeof img.link === "string" &&
            img.link.startsWith("/")
          ) {
            p.image = {
              ...img,
              link: `${appUrl.replace(/\/$/, "")}${img.link}`,
            };
          }
          const vid = p.video as { link?: string } | undefined;
          if (
            vid?.link &&
            typeof vid.link === "string" &&
            vid.link.startsWith("/")
          ) {
            p.video = {
              ...vid,
              link: `${appUrl.replace(/\/$/, "")}${vid.link}`,
            };
          }
          const doc = p.document as { link?: string } | undefined;
          if (
            doc?.link &&
            typeof doc.link === "string" &&
            doc.link.startsWith("/")
          ) {
            p.document = {
              ...doc,
              link: `${appUrl.replace(/\/$/, "")}${doc.link}`,
            };
          }
          return p;
        }),
      };
    }
    return comp;
  });

  const isMarketing =
    typeof category === "string" &&
    category.trim().toUpperCase() === "MARKETING";

  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type: "template",
    template: {
      name: templateName,
      language: { code: languageCode },
      ...(normalizedComponents && normalizedComponents.length > 0
        ? { components: normalizedComponents }
        : {}),
    },
  };

  if (
    isMarketing &&
    optimizationSpec &&
    typeof optimizationSpec.bidAmount === "number"
  ) {
    payload.optimization_spec = {
      bid_strategy: optimizationSpec.bidStrategy || "LOWEST_COST_WITH_BID_CAP",
      bid_amount: optimizationSpec.bidAmount,
    };
  }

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
      const message = formatMetaErrorMessage(err);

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
    const errorMsg =
      err instanceof Error
        ? err.message
        : "Network error contacting Meta Cloud API.";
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
  "audio/mp3": "mp3",
  "audio/mpeg3": "mp3",
  "audio/x-mpeg-3": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/aac": "aac",
  "audio/x-aac": "aac",
  "audio/amr": "amr",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/webm": "webm",
  "video/mp4": "mp4",
  "video/3gpp": "3gp",
  "video/3gp": "3gp",
  "video/quicktime": "mov",
  "video/webm": "webm",
  "application/pdf": "pdf",
  "text/plain": "txt",
  "application/msword": "doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
    "docx",
  "application/vnd.ms-excel": "xls",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": "xlsx",
  "application/vnd.ms-powerpoint": "ppt",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation":
    "pptx",
};

/**
 * Normalizes browser or uploaded MIME types to official Meta WhatsApp Cloud API supported MIME types
 */
export function normalizeMetaMimeType(
  rawMimeType?: string,
  filename?: string,
  mediaType?: "image" | "video" | "audio" | "document" | "sticker" | string,
): string {
  const cleanMime = (rawMimeType || "").split(";")[0].trim().toLowerCase();
  const ext = filename
    ? filename.split("?")[0].split(".").pop()?.toLowerCase() || ""
    : "";

  // 1. Audio normalizations (Meta accepts: audio/aac, audio/mp4, audio/mpeg, audio/amr, audio/ogg)
  if (
    mediaType === "audio" ||
    cleanMime.startsWith("audio/") ||
    ["mp3", "m4a", "aac", "amr", "ogg", "opus", "wav"].includes(ext)
  ) {
    if (
      ext === "mp3" ||
      cleanMime === "audio/mp3" ||
      cleanMime === "audio/mpeg3" ||
      cleanMime === "audio/x-mpeg-3" ||
      cleanMime === "audio/mpeg"
    ) {
      return "audio/mpeg";
    }
    if (
      ext === "m4a" ||
      cleanMime === "audio/m4a" ||
      cleanMime === "audio/x-m4a" ||
      (ext === "mp4" && mediaType === "audio")
    ) {
      return "audio/mp4";
    }
    if (
      ext === "aac" ||
      cleanMime === "audio/aac" ||
      cleanMime === "audio/x-aac"
    ) {
      return "audio/aac";
    }
    if (ext === "amr" || cleanMime === "audio/amr") {
      return "audio/amr";
    }
    if (
      ext === "ogg" ||
      ext === "opus" ||
      cleanMime === "audio/ogg" ||
      cleanMime === "audio/opus"
    ) {
      return "audio/ogg";
    }
    if (cleanMime === "audio/mp4") {
      return "audio/mp4";
    }
    // Generic fallback for audio
    if (mediaType === "audio") {
      if (ext === "mp3") return "audio/mpeg";
      if (ext === "m4a") return "audio/mp4";
      if (ext === "aac") return "audio/aac";
      if (ext === "amr") return "audio/amr";
      if (ext === "ogg" || ext === "opus") return "audio/ogg";
      return cleanMime.startsWith("audio/") ? cleanMime : "audio/mpeg";
    }
  }

  // 2. Video normalizations (Meta accepts: video/mp4, video/3gpp)
  if (
    mediaType === "video" ||
    cleanMime.startsWith("video/") ||
    ["mp4", "3gp", "3gpp"].includes(ext)
  ) {
    if (
      ext === "3gp" ||
      ext === "3gpp" ||
      cleanMime === "video/3gpp" ||
      cleanMime === "video/3gp"
    ) {
      return "video/3gpp";
    }
    if (ext === "mp4" || cleanMime === "video/mp4" || mediaType === "video") {
      return "video/mp4";
    }
  }

  // 3. Image normalizations (Meta accepts: image/jpeg, image/png)
  if (
    mediaType === "image" ||
    cleanMime.startsWith("image/") ||
    ["jpg", "jpeg", "png"].includes(ext)
  ) {
    if (ext === "png" || cleanMime === "image/png") return "image/png";
    if (
      ext === "jpg" ||
      ext === "jpeg" ||
      cleanMime === "image/jpeg" ||
      cleanMime === "image/jpg"
    )
      return "image/jpeg";
  }

  // 4. Sticker normalizations (Meta accepts: image/webp)
  if (mediaType === "sticker" || ext === "webp" || cleanMime === "image/webp") {
    return "image/webp";
  }

  // 5. Document normalizations
  if (ext === "pdf" || cleanMime === "application/pdf")
    return "application/pdf";
  if (ext === "txt" || cleanMime === "text/plain") return "text/plain";
  if (ext === "doc" || cleanMime === "application/msword")
    return "application/msword";
  if (
    ext === "docx" ||
    cleanMime ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    return "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  }
  if (ext === "xls" || cleanMime === "application/vnd.ms-excel")
    return "application/vnd.ms-excel";
  if (
    ext === "xlsx" ||
    cleanMime ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  ) {
    return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  }
  if (ext === "ppt" || cleanMime === "application/vnd.ms-powerpoint")
    return "application/vnd.ms-powerpoint";
  if (
    ext === "pptx" ||
    cleanMime ===
      "application/vnd.openxmlformats-officedocument.presentationml.presentation"
  ) {
    return "application/vnd.openxmlformats-officedocument.presentationml.presentation";
  }

  return cleanMime || "application/octet-stream";
}

export interface SendMediaMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  type: "image" | "video" | "audio" | "document" | "sticker";
  mediaUrl?: string;
  mediaId?: string;
  caption?: string;
  filename?: string;
  voice?: boolean; // When true and type is 'audio', flags message as WhatsApp voice note (PTT)
  replyToMessageId?: string;
}

export interface SendLocationMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  latitude: number;
  longitude: number;
  name?: string;
  address?: string;
  replyToMessageId?: string;
}

export interface WhatsAppContactName {
  formatted_name: string;
  first_name?: string;
  last_name?: string;
  middle_name?: string;
  suffix?: string;
  prefix?: string;
}

export interface WhatsAppContactPhone {
  phone: string;
  type?: string;
  wa_id?: string;
}

export interface WhatsAppContactEmail {
  email: string;
  type?: string;
}

export interface WhatsAppContactAddress {
  street?: string;
  city?: string;
  state?: string;
  zip?: string;
  country?: string;
  country_code?: string;
  type?: string;
}

export interface WhatsAppContactOrg {
  company?: string;
  department?: string;
  title?: string;
}

export interface WhatsAppContactUrl {
  url: string;
  type?: string;
}

export interface WhatsAppContact {
  name: WhatsAppContactName;
  phones?: WhatsAppContactPhone[];
  emails?: WhatsAppContactEmail[];
  addresses?: WhatsAppContactAddress[];
  org?: WhatsAppContactOrg;
  urls?: WhatsAppContactUrl[];
  birthday?: string;
}

export interface SendContactsMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  contacts: WhatsAppContact[];
  replyToMessageId?: string;
}

export interface SendReactionMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  messageId: string;
  emoji: string;
}

export interface SendInteractiveMessageParams {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  interactive: Record<string, unknown>;
  replyToMessageId?: string;
}

export interface SendTypingIndicatorParams {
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
  mediaType?: "image" | "video" | "audio" | "document" | "sticker";
}

/**
 * Meta Cloud API v26.0 File Size Limits
 */
export const META_MEDIA_LIMITS = {
  IMAGE_MAX_BYTES: 5 * 1024 * 1024, // 5 MB
  AUDIO_MAX_BYTES: 16 * 1024 * 1024, // 16 MB
  VIDEO_MAX_BYTES: 16 * 1024 * 1024, // 16 MB
  DOCUMENT_MAX_BYTES: 100 * 1024 * 1024, // 100 MB
  STICKER_MAX_BYTES: 500 * 1024, // 500 KB (max for animated, static is 100 KB)
};

/**
 * Validate media file buffer against Meta Cloud API limits
 */
export function validateMediaConstraints(
  fileBuffer: Buffer | Uint8Array,
  mimeType: string,
  mediaType?: string,
): { valid: boolean; error?: string } {
  const size = fileBuffer.byteLength || (fileBuffer as Buffer).length;
  const cleanMime = normalizeMetaMimeType(mimeType, undefined, mediaType);

  const isImage =
    mediaType === "image" ||
    (cleanMime.startsWith("image/") && cleanMime !== "image/webp");
  const isAudio = mediaType === "audio" || cleanMime.startsWith("audio/");
  const isVideo = mediaType === "video" || cleanMime.startsWith("video/");
  const isSticker = mediaType === "sticker" || cleanMime === "image/webp";
  const isDoc =
    mediaType === "document" ||
    (!isImage && !isAudio && !isVideo && !isSticker);

  if (isImage && size > META_MEDIA_LIMITS.IMAGE_MAX_BYTES) {
    return {
      valid: false,
      error: `Image file exceeds Meta limit of 5 MB (${(size / (1024 * 1024)).toFixed(1)} MB provided).`,
    };
  }

  if (isVideo && size > META_MEDIA_LIMITS.VIDEO_MAX_BYTES) {
    return {
      valid: false,
      error: `Video file exceeds Meta limit of 16 MB (${(size / (1024 * 1024)).toFixed(1)} MB provided).`,
    };
  }

  if (isAudio && size > META_MEDIA_LIMITS.AUDIO_MAX_BYTES) {
    return {
      valid: false,
      error: `Audio file exceeds Meta limit of 16 MB (${(size / (1024 * 1024)).toFixed(1)} MB provided).`,
    };
  }

  if (isSticker && size > META_MEDIA_LIMITS.STICKER_MAX_BYTES) {
    return {
      valid: false,
      error: `Sticker file exceeds Meta limit of 500 KB (${Math.round(size / 1024)} KB provided).`,
    };
  }

  if (isDoc && size > META_MEDIA_LIMITS.DOCUMENT_MAX_BYTES) {
    return {
      valid: false,
      error: `Document file exceeds Meta limit of 100 MB (${(size / (1024 * 1024)).toFixed(1)} MB provided).`,
    };
  }

  return { valid: true };
}

/**
 * Upload Media directly to Meta WhatsApp Cloud API
 */
export async function uploadMediaToMeta(
  params: UploadMediaParams,
): Promise<{
  success: boolean;
  mediaId?: string;
  error?: string;
  errorCode?: number;
}> {
  const {
    phoneNumberId,
    accessToken,
    fileBuffer,
    mimeType,
    filename,
    mediaType,
  } = params;

  if (!phoneNumberId || !accessToken) {
    return { success: false, error: "Missing phoneNumberId or accessToken" };
  }

  // Normalize mime type for Meta media upload
  const normalizedMimeType = normalizeMetaMimeType(
    mimeType,
    filename,
    mediaType,
  );

  // Pre-flight validation against Meta constraints
  const validation = validateMediaConstraints(
    fileBuffer,
    normalizedMimeType,
    mediaType,
  );
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/media`;

  const formData = new FormData();
  formData.append(
    "file",
    new Blob([new Uint8Array(fileBuffer)], { type: normalizedMimeType }),
    filename,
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
      const code = err.code || res.status;
      const msg = formatMetaErrorMessage(err);

      console.error(`[Meta Media Upload Error ${code}]:`, msg);
      return { success: false, error: msg, errorCode: code };
    }

    return {
      success: true,
      mediaId: data.id,
    };
  } catch (err) {
    const errorMsg =
      err instanceof Error
        ? err.message
        : "Network error uploading media to Meta.";
    console.error("[uploadMediaToMeta Network Error]:", errorMsg);
    return { success: false, error: errorMsg };
  }
}

/**
 * Two-Step Download of Inbound Media from Meta Graph API & CDN
 */
export async function downloadMetaMedia(
  mediaId: string,
  accessToken: string,
): Promise<{ filename: string; mimeType: string; url: string } | null> {
  try {
    // Step 1: Query Meta Graph API for temporary CDN URL and mime_type
    const metaUrl = `https://graph.facebook.com/${META_API_VERSION}/${mediaId}`;
    const metaRes = await fetch(metaUrl, {
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (!metaRes.ok) {
      console.warn(
        `[downloadMetaMedia] Failed to get media URL for ${mediaId} (${metaRes.status})`,
      );
      return null;
    }

    const metaData = await metaRes.json();
    const cdnUrl = metaData.url;
    const mimeType = metaData.mime_type || "application/octet-stream";

    if (!cdnUrl) {
      console.warn(
        `[downloadMetaMedia] No CDN url in Meta response for ${mediaId}`,
      );
      return null;
    }

    // Step 2: Stream binary content from Meta CDN using Bearer auth and explicit User-Agent
    const fileRes = await fetch(cdnUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "whatsapp-portal/1.0 (DigitalDose)",
      },
    });

    if (!fileRes.ok) {
      console.warn(
        `[downloadMetaMedia] Failed to fetch binary from CDN (${fileRes.status})`,
      );
      return null;
    }

    const arrayBuffer = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Determine extension
    const baseMime = mimeType.split(";")[0].trim().toLowerCase();
    const ext =
      EXTENSION_MAP[baseMime] || EXTENSION_MAP[mimeType.toLowerCase()] || "bin";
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
  params: SendMediaMessageParams,
): Promise<MetaSendResult> {
  const {
    phoneNumberId,
    accessToken,
    to,
    type,
    mediaUrl,
    mediaId,
    caption,
    filename,
    voice,
    replyToMessageId,
  } = params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error:
        "WhatsApp business credentials missing (Phone Number ID or Access Token).",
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

  if (
    caption &&
    (type === "image" || type === "video" || type === "document")
  ) {
    mediaPayload.caption = caption.trim().slice(0, 1024);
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
      const message = formatMetaErrorMessage(err);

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
    const errorMsg =
      err instanceof Error
        ? err.message
        : "Network error contacting Meta Cloud API.";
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
  params: SendInteractiveMessageParams,
): Promise<MetaSendResult> {
  const { phoneNumberId, accessToken, to, interactive, replyToMessageId } =
    params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error:
        "WhatsApp business credentials missing (Phone Number ID or Access Token).",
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
      const message =
        err.message ||
        `Meta API interactive dispatch failed (${response.status})`;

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
    const errorMsg =
      err instanceof Error
        ? err.message
        : "Network error contacting Meta Cloud API.";
    console.error("[Meta WhatsApp Interactive Network Error]:", errorMsg);
    return {
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * Send a Typing Indicator to Meta WhatsApp Cloud API.
 * This marks the incoming message as 'read' and shows 'typing...' to the user for up to 25s.
 */
export async function sendWhatsAppTypingIndicator(
  params: SendTypingIndicatorParams,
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
    typing_indicator: {
      type: "text",
    },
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
    console.warn("[sendWhatsAppTypingIndicator Warning]:", err);
    return false;
  }
}

/**
 * Helper for AI Agents & Flow Engine:
 * Triggers a WhatsApp typing indicator on the customer's phone before long-running tasks.
 */
export async function triggerAITypingIndicator(
  params: SendTypingIndicatorParams,
): Promise<boolean> {
  return sendWhatsAppTypingIndicator(params);
}

export {
  buildSingleProductMessage,
  buildMultiProductMessage,
  buildCatalogMessage,
} from "./interactive-messages";

/**
 * Universal dispatcher helper for Meta messages API
 */
async function executeMetaMessagePost(
  url: string,
  accessToken: string,
  payload: Record<string, unknown>,
  typeLabel: string,
): Promise<MetaSendResult> {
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
      const message =
        err.message ||
        `Meta API ${typeLabel} dispatch failed (${response.status})`;

      console.error(
        `[Meta WhatsApp ${typeLabel} Send Error ${code}]:`,
        message,
      );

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
    const errorMsg =
      err instanceof Error
        ? err.message
        : `Network error contacting Meta Cloud API for ${typeLabel}.`;
    console.error(`[Meta WhatsApp ${typeLabel} Network Error]:`, errorMsg);
    return {
      success: false,
      error: errorMsg,
    };
  }
}

/**
 * Send an outbound Location message via Meta WhatsApp Cloud API (Graph API v26.0)
 */
export async function sendWhatsAppLocationMessage(
  params: SendLocationMessageParams,
): Promise<MetaSendResult> {
  const {
    phoneNumberId,
    accessToken,
    to,
    latitude,
    longitude,
    name,
    address,
    replyToMessageId,
  } = params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error:
        "WhatsApp business credentials missing (Phone Number ID or Access Token).",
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
  const locationPayload: Record<string, unknown> = {
    latitude: Number(latitude),
    longitude: Number(longitude),
  };
  if (name?.trim()) locationPayload.name = name.trim();
  if (address?.trim()) locationPayload.address = address.trim();

  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type: "location",
    location: locationPayload,
    ...(replyToMessageId ? { context: { message_id: replyToMessageId } } : {}),
  };

  return executeMetaMessagePost(url, accessToken, payload, "location");
}

/**
 * Send an outbound Contacts message via Meta WhatsApp Cloud API (Graph API v26.0)
 */
export async function sendWhatsAppContactsMessage(
  params: SendContactsMessageParams,
): Promise<MetaSendResult> {
  const { phoneNumberId, accessToken, to, contacts, replyToMessageId } = params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error:
        "WhatsApp business credentials missing (Phone Number ID or Access Token).",
    };
  }

  const cleanPhone = cleanPhoneNumber(to);
  if (!cleanPhone || cleanPhone.length < 7) {
    return {
      success: false,
      error: `Invalid destination phone number: "${to}".`,
    };
  }

  if (!Array.isArray(contacts) || contacts.length === 0) {
    return {
      success: false,
      error: "Contacts array cannot be empty.",
    };
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;
  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type: "contacts",
    contacts,
    ...(replyToMessageId ? { context: { message_id: replyToMessageId } } : {}),
  };

  return executeMetaMessagePost(url, accessToken, payload, "contacts");
}

/**
 * Send an outbound Reaction message via Meta WhatsApp Cloud API (Graph API v26.0)
 * Note: Provide emoji = "" to remove a previously sent reaction.
 */
export async function sendWhatsAppReactionMessage(
  params: SendReactionMessageParams,
): Promise<MetaSendResult> {
  const { phoneNumberId, accessToken, to, messageId, emoji } = params;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error:
        "WhatsApp business credentials missing (Phone Number ID or Access Token).",
    };
  }

  const cleanPhone = cleanPhoneNumber(to);
  if (!cleanPhone || cleanPhone.length < 7) {
    return {
      success: false,
      error: `Invalid destination phone number: "${to}".`,
    };
  }

  if (!messageId) {
    return {
      success: false,
      error: "Target message ID (wamid) is required for reaction.",
    };
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;
  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type: "reaction",
    reaction: {
      message_id: messageId,
      emoji: emoji ?? "",
    },
  };

  return executeMetaMessagePost(url, accessToken, payload, "reaction");
}

/**
 * Builds a Quick Reply Buttons interactive object (up to 3 buttons)
 */
export function buildReplyButtonsMessage(
  bodyText: string,
  buttons: Array<{ id: string; title: string }>,
  options?: {
    header?:
      | { type: "text"; text: string }
      | { type: "image" | "video" | "document"; link?: string; id?: string };
    footerText?: string;
  },
): Record<string, unknown> {
  const formattedButtons = buttons.slice(0, 3).map((b) => ({
    type: "reply",
    reply: {
      id: b.id,
      title: b.title.slice(0, 20),
    },
  }));

  return {
    type: "button",
    ...(options?.header ? { header: options.header } : {}),
    body: { text: bodyText },
    ...(options?.footerText ? { footer: { text: options.footerText } } : {}),
    action: {
      buttons: formattedButtons,
    },
  };
}

/**
 * Builds an Interactive List Menu object (up to 10 rows across sections)
 */
export function buildListMessage(
  bodyText: string,
  buttonLabel: string,
  sections: Array<{
    title: string;
    rows: Array<{ id: string; title: string; description?: string }>;
  }>,
  options?: {
    headerText?: string;
    footerText?: string;
  },
): Record<string, unknown> {
  return {
    type: "list",
    ...(options?.headerText
      ? { header: { type: "text", text: options.headerText } }
      : {}),
    body: { text: bodyText },
    ...(options?.footerText ? { footer: { text: options.footerText } } : {}),
    action: {
      button: buttonLabel.slice(0, 20),
      sections,
    },
  };
}

/**
 * Builds a Call-to-Action (CTA) URL interactive message object
 */
export function buildCtaUrlMessage(
  bodyText: string,
  displayText: string,
  url: string,
  options?: {
    header?:
      | { type: "text"; text: string }
      | { type: "image" | "video" | "document"; link?: string; id?: string };
    footerText?: string;
  },
): Record<string, unknown> {
  return {
    type: "cta_url",
    ...(options?.header ? { header: options.header } : {}),
    body: { text: bodyText },
    ...(options?.footerText ? { footer: { text: options.footerText } } : {}),
    action: {
      name: "cta_url",
      parameters: {
        display_text: displayText.slice(0, 20),
        url,
      },
    },
  };
}

/**
 * Builds a WhatsApp Flow interactive message object
 */
export function buildFlowMessage(
  bodyText: string,
  flowCta: string,
  flowId: string,
  flowToken: string,
  options?: {
    headerText?: string;
    footerText?: string;
    mode?: "navigate" | "data_exchange";
    screen?: string;
    data?: Record<string, unknown>;
  },
): Record<string, unknown> {
  return {
    type: "flow",
    ...(options?.headerText
      ? { header: { type: "text", text: options.headerText } }
      : {}),
    body: { text: bodyText },
    ...(options?.footerText ? { footer: { text: options.footerText } } : {}),
    action: {
      name: "flow",
      parameters: {
        flow_message_version: "3",
        flow_token: flowToken,
        flow_id: flowId,
        flow_cta: flowCta.slice(0, 20),
        flow_action: options?.mode || "navigate",
        ...(options?.screen
          ? {
              flow_action_payload: {
                screen: options.screen,
                ...(options.data ? { data: options.data } : {}),
              },
            }
          : {}),
      },
    },
  };
}

/**
 * Builds a Location Request interactive message object
 */
export function buildLocationRequestMessage(
  bodyText: string,
): Record<string, unknown> {
  return {
    type: "location_request_message",
    body: { text: bodyText },
    action: {
      name: "send_location",
    },
  };
}

/**
 * Builds an Order Details interactive message object for native checkout / payments
 */
export function buildOrderDetailsMessage(
  paymentConfig: Record<string, unknown>,
  bodyText?: string,
  footerText?: string,
): Record<string, unknown> {
  return {
    type: "order_details",
    ...(bodyText ? { body: { text: bodyText } } : {}),
    ...(footerText ? { footer: { text: footerText } } : {}),
    action: {
      name: "review_and_pay",
      parameters: paymentConfig,
    },
  };
}

/**
 * Builds an Order Status update interactive message object
 */
export function buildOrderStatusMessage(
  referenceId: string,
  status:
    | "pending"
    | "processing"
    | "partially_shipped"
    | "shipped"
    | "completed"
    | "canceled",
  description?: string,
): Record<string, unknown> {
  return {
    type: "order_status",
    body: {
      text: description || `Your order status has been updated to ${status}.`,
    },
    action: {
      name: "review_order",
      parameters: {
        reference_id: referenceId,
        order: {
          status,
          description,
        },
      },
    },
  };
}
