/**
 * WhatsApp Cloud API Campaign Message Sender
 * Handles formatting, template variable interpolation, and direct dispatch via Meta Graph API.
 */

import {
  META_API_VERSION,
  cleanPhoneNumber,
  getAppUrl,
  resolveMetaMessagingEndpoint,
} from "./constants";

export interface SendWhatsAppMessageOptions {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  category?: string;
  optimizationSpec?: {
    bidStrategy?: "LOWEST_COST_WITH_BID_CAP";
    bidAmount?: number;
  };
  templateData?: {
    presetId?: string;
    headerType?: string;
    header?: string;
    headerMediaUrl?: string;
    headerMediaId?: string;
    headerFilename?: string;
    body?: string;
    footer?: string;
    buttons?: string[];
    templateName?: string;
    category?: string;
    language?: { code: string } | string;
    components?: Array<Record<string, unknown>>;
    flowId?: string | null;
    flowName?: string | null;
  } | null;
  templateVariables?: Record<string, string> | null;
  recipientName?: string | null;
  contactCategory?: string | null;
  demographics?: Record<string, unknown> | null;
  textFallback?: string;
}

export interface SendWhatsAppMessageResult {
  success: boolean;
  metaMessageId?: string;
  error?: string;
  errorCode?: number;
  errorSubcode?: number;
  isPermanentFailure: boolean;
  isRateLimit?: boolean;
}

/**
 * Extract dynamic placeholders like {{1}}, {{name}} from text
 */
export function extractVariablesFromText(text?: string): string[] {
  if (!text) return [];
  const matches = text.match(/\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}/g) || [];
  const vars: string[] = [];
  for (const m of matches) {
    const raw = m.replace(/\{\{|\}\}/g, "").trim();
    if (!vars.includes(raw)) {
      vars.push(raw);
    }
  }
  return vars;
}

/**
 * Replace placeholders like {{name}}, {{category}}, {{company}} in text
 */
export function interpolateVariables(
  text: string,
  variables: Record<string, string>,
): string {
  if (!text) return "";
  let result = text;
  for (const [key, val] of Object.entries(variables)) {
    const regex = new RegExp(`\\{\\{\\s*${key}\\s*\\}\\}`, "gi");
    result = result.replace(regex, val || "");
  }
  return result;
}

/**
 * Classifies whether an error from Meta indicates rate limiting
 */
export function isMetaRateLimit(code?: number, status?: number): boolean {
  if (status === 429) return true;
  if (!code) return false;
  const rateLimitCodes = [80007, 130429, 131056, 131048, 613];
  return rateLimitCodes.includes(code);
}

/**
 * Classifies whether a Meta WhatsApp Graph API error is permanent (do not retry) or temporary (retry with backoff).
 */
export function isPermanentMetaError(
  code?: number,
  subcode?: number,
  status?: number,
): boolean {
  if (isMetaRateLimit(code, status)) return false;
  if (!code && !status) return false;

  // HTTP 400 Bad Request / 401 Unauthorized / 403 Forbidden without rate limit
  if (status === 401 || status === 403) return true;

  // Specific Meta Cloud API Error Codes:
  // 100: Invalid parameter or phone number format
  // 190: Access token has expired or is invalid
  // 131030: Recipient phone number not in allowed list / not a WhatsApp account
  // 131047: Re-engagement message window expired (more than 24h passed)
  // 132000: Template name does not exist in the specified language
  // 132001: Template parameter count mismatch
  // 132015: Template paused / disabled by Meta
  // 133004: Phone number is deregistered
  const permanentCodes = [
    100, 190, 131030, 131047, 132000, 132001, 132015, 133004,
  ];
  if (code && permanentCodes.includes(code)) {
    return true;
  }

  // Rate limits (80007, 130429, 131056), Server errors (500, 502, 503, 504), or generic temporary failures should be retried
  return false;
}

/**
 * Resolves a dynamic template parameter value using templateVariables mapping and contact context
 */
export function resolveParameterValue(
  varKey: string,
  templateVariables: Record<string, string> | null | undefined,
  context: {
    recipientName: string;
    contactCategory: string;
    company: string;
    phoneNumber: string;
    location: string;
  },
  idx = 0,
): string {
  const mapped = templateVariables ? templateVariables[varKey] : undefined;

  if (mapped) {
    let resolved = mapped;
    resolved = resolved.replace(/\{\{\s*contact\.name\s*\}\}/gi, context.recipientName || "Valued Customer");
    resolved = resolved.replace(/\{\{\s*contact\.category\s*\}\}/gi, context.contactCategory || "General");
    resolved = resolved.replace(/\{\{\s*contact\.company\s*\}\}/gi, context.company || "Business");
    resolved = resolved.replace(/\{\{\s*contact\.phoneNumber\s*\}\}/gi, context.phoneNumber);
    resolved = resolved.replace(/\{\{\s*contact\.location\s*\}\}/gi, context.location || "");
    resolved = resolved.replace(/\{\{\s*name\s*\}\}/gi, context.recipientName || "Valued Customer");
    resolved = resolved.replace(/\{\{\s*company\s*\}\}/gi, context.company || "Business");
    resolved = resolved.replace(/\{\{\s*category\s*\}\}/gi, context.contactCategory || "General");
    if (!resolved.startsWith("{{") || !resolved.endsWith("}}")) {
      return resolved;
    }
  }

  // Positional / standard fallbacks
  if (varKey === "name" || varKey === "1" || idx === 0) {
    return context.recipientName || "Valued Customer";
  }
  if (varKey === "company" || idx === 2) {
    return context.company || "Business";
  }
  if (varKey === "category" || idx === 1) {
    return context.contactCategory || "General";
  }
  if (varKey === "location") {
    return context.location || "";
  }
  if (varKey === "phoneNumber" || varKey === "phone") {
    return context.phoneNumber;
  }

  return context.recipientName || "Valued Customer";
}

/**
 * Sends a WhatsApp campaign message to a single recipient using Meta Graph API.
 */
export async function sendWhatsAppCampaignMessage(
  options: SendWhatsAppMessageOptions,
): Promise<SendWhatsAppMessageResult> {
  const {
    phoneNumberId,
    accessToken,
    to,
    templateData,
    templateVariables,
    recipientName,
    contactCategory,
    demographics,
    textFallback,
  } = options;

  if (!phoneNumberId || !accessToken) {
    return {
      success: false,
      error: "Missing WhatsApp Business Phone Number ID or Access Token.",
      isPermanentFailure: true,
      isRateLimit: false,
    };
  }

  const cleanPhone = cleanPhoneNumber(to);
  if (!cleanPhone || cleanPhone.length < 7) {
    return {
      success: false,
      error: `Invalid recipient phone number format: "${to}". Must contain at least 7 digits.`,
      isPermanentFailure: true,
      isRateLimit: false,
    };
  }

  // Variable map for interpolation
  const context = {
    recipientName: recipientName || (demographics?.name as string) || "Valued Customer",
    contactCategory: contactCategory || (demographics?.category as string) || "General",
    company: (demographics?.company as string) || process.env.NEXT_PUBLIC_APP_NAME || "Business",
    phoneNumber: cleanPhone,
    location: (demographics?.location as string) || "",
  };

  const variables: Record<string, string> = {
    name: context.recipientName,
    category: context.contactCategory,
    company: context.company,
    location: context.location,
    phone: context.phoneNumber,
    phoneNumber: context.phoneNumber,
  };

  // Build Meta API Payload
  let payload: Record<string, unknown>;

  // Check if a registered Meta template name is provided
  if (templateData?.templateName) {
    const langCode =
      typeof templateData.language === "string"
        ? templateData.language
        : templateData.language?.code || "en_US";

    let components: Array<Record<string, unknown>> = [];

    if (
      templateData.components &&
      Array.isArray(templateData.components) &&
      templateData.components.length > 0
    ) {
      // If components are pre-compiled and already contain parameters, use them
      components = templateData.components;
    } else {
      // 1. Header Media or Variable Component
      const rawHeaderType = (templateData.headerType || "").toLowerCase();
      const headerMediaUrl = templateData.headerMediaUrl;
      const headerMediaId = templateData.headerMediaId;

      if (["image", "video", "document"].includes(rawHeaderType)) {
        if (headerMediaUrl) {
          const fullMediaUrl = headerMediaUrl.startsWith("/")
            ? `${getAppUrl()}${headerMediaUrl}`
            : headerMediaUrl;
          components.push({
            type: "header",
            parameters: [
              {
                type: rawHeaderType,
                [rawHeaderType]: { link: fullMediaUrl },
              },
            ],
          });
        } else if (headerMediaId) {
          components.push({
            type: "header",
            parameters: [
              {
                type: rawHeaderType,
                [rawHeaderType]: { id: headerMediaId },
              },
            ],
          });
        }
      } else if (templateData.header) {
        const headerVars = extractVariablesFromText(templateData.header);
        if (headerVars.length > 0) {
          components.push({
            type: "header",
            parameters: headerVars.map((v, idx) => ({
              type: "text",
              text: resolveParameterValue(v, templateVariables, context, idx),
            })),
          });
        }
      }

      // 2. Body Component
      if (templateData.body) {
        const bodyVars = extractVariablesFromText(templateData.body);
        if (bodyVars.length > 0) {
          components.push({
            type: "body",
            parameters: bodyVars.map((v, idx) => ({
              type: "text",
              text: resolveParameterValue(v, templateVariables, context, idx),
            })),
          });
        }
      }
    }

    payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: cleanPhone,
      type: "template",
      template: {
        name: templateData.templateName,
        language: { code: langCode },
        ...(components.length > 0 ? { components } : {}),
      },
    };
  } else if (templateData?.body) {
    // Custom formatted text broadcast
    let formattedBody = interpolateVariables(templateData.body, variables);
    if (templateData.header) {
      formattedBody = `${templateData.header}\n\n${formattedBody}`;
    }
    if (templateData.footer) {
      formattedBody = `${formattedBody}\n\n_${templateData.footer}_`;
    }

    const hasLink = /(https?:\/\/[^\s]+)/i.test(formattedBody);
    payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: cleanPhone,
      type: "text",
      text: {
        preview_url: hasLink,
        body: formattedBody,
      },
    };
  } else {
    // Fallback simple text message
    const body = textFallback || "Hello from WhatsApp Portal!";
    const interpolatedBody = interpolateVariables(body, variables);
    const hasLink = /(https?:\/\/[^\s]+)/i.test(interpolatedBody);
    payload = {
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: cleanPhone,
      type: "text",
      text: {
        preview_url: hasLink,
        body: interpolatedBody,
      },
    };
  }

  const isTemplate = Boolean(templateData?.templateName);
  const effectiveCategory =
    options.category ||
    templateData?.category ||
    (isTemplate ? "MARKETING" : undefined);

  if (
    isTemplate &&
    effectiveCategory?.toUpperCase() === "MARKETING" &&
    options.optimizationSpec &&
    typeof options.optimizationSpec.bidAmount === "number"
  ) {
    payload.optimization_spec = {
      bid_strategy:
        options.optimizationSpec.bidStrategy || "LOWEST_COST_WITH_BID_CAP",
      bid_amount: options.optimizationSpec.bidAmount,
    };
  }

  const url = resolveMetaMessagingEndpoint(
    phoneNumberId,
    effectiveCategory,
    isTemplate,
    META_API_VERSION
  );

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
      const message =
        err.message || `Meta API error with status ${response.status}`;
      const code = err.code;
      const subcode = err.error_subcode;
      const rateLimitHit = isMetaRateLimit(code, response.status);
      const isPermanent = isPermanentMetaError(code, subcode, response.status);

      return {
        success: false,
        error: `[Meta Error ${code || response.status}]: ${message}`,
        errorCode: code,
        errorSubcode: subcode,
        isPermanentFailure: isPermanent,
        isRateLimit: rateLimitHit,
      };
    }

    const metaMessageId =
      Array.isArray(data.messages) && data.messages[0]?.id
        ? (data.messages[0].id as string)
        : undefined;

    return {
      success: true,
      metaMessageId,
      isPermanentFailure: false,
      isRateLimit: false,
    };
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : "Network error calling Meta API";
    return {
      success: false,
      error: `[Network Error]: ${errorMsg}`,
      isPermanentFailure: false, // Network errors are retryable
      isRateLimit: false,
    };
  }
}
