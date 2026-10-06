/**
 * Meta WhatsApp Message Templates API Integration
 * Handles fetching, creating, deleting, parsing, and formatting message templates from Meta Graph API.
 */

import { META_API_VERSION } from "./constants";

export type MetaTemplateCategory =
  | "MARKETING"
  | "UTILITY"
  | "AUTHENTICATION"
  | string;

export type MetaTemplateStatus =
  | "APPROVED"
  | "PENDING"
  | "REJECTED"
  | "PAUSED"
  | "DISABLED"
  | "IN_APPEAL"
  | "ARCHIVED"
  | "DELETED"
  | "LIMIT_EXCEEDED"
  | "PENDING_DELETION"
  | string;

export type MetaHeaderFormat =
  | "TEXT"
  | "IMAGE"
  | "VIDEO"
  | "DOCUMENT"
  | "LOCATION";

export interface MetaTemplateButton {
  type:
    | "QUICK_REPLY"
    | "URL"
    | "PHONE_NUMBER"
    | "COPY_CODE"
    | "OTP"
    | "FLOW"
    | "CATALOG"
    | "MPM"
    | string;
  text: string;
  url?: string;
  phone_number?: string;
  otp_type?: "COPY_CODE" | "ONE_TAP" | "ZERO_TAP" | string;
  autofill_text?: string;
  package_name?: string;
  signature_hash?: string;
  flow_id?: string;
  flow_name?: string;
  flow_action?: "data_exchange" | "navigate" | string;
  navigate_screen?: string;
  example?: string[];
}

export interface MetaTemplateComponentExample {
  header_text?: string[];
  header_handle?: string[];
  body_text?: string[][];
}

export interface MetaTemplateComponent {
  type:
    | "HEADER"
    | "BODY"
    | "FOOTER"
    | "BUTTONS"
    | "CAROUSEL"
    | "LIMITED_TIME_OFFER"
    | string;
  format?: MetaHeaderFormat;
  text?: string;
  example?: MetaTemplateComponentExample;
  buttons?: MetaTemplateButton[];
  code_expiration_minutes?: number;
  add_security_recommendation?: boolean;
  cards?: Array<{
    components: MetaTemplateComponent[];
  }>;
}

export interface MetaTemplateQualityScore {
  score?: "GREEN" | "YELLOW" | "RED" | "UNKNOWN" | string;
  reason?: string;
  reasons?: string[];
  date?: number;
}

export interface MetaTemplate {
  id: string;
  name: string;
  status: MetaTemplateStatus;
  category: MetaTemplateCategory;
  language: string;
  components: MetaTemplateComponent[];
  quality_score?: MetaTemplateQualityScore;
  rejected_reason?: string;
  sub_category?: string;
  parameter_format?: "POSITIONAL" | "NAMED" | string;
  message_send_ttl_seconds?: number;
  previous_category?: string;
  correct_category?: string;
  library_template_name?: string;
  library_template_title?: string;
  container_type?: string;
  last_updated_time?: number | string;
}

export interface MetaTemplatesResponse {
  data: MetaTemplate[];
  paging?: {
    cursors?: {
      before?: string;
      after?: string;
    };
    next?: string;
    previous?: string;
  };
  error?: {
    message: string;
    type: string;
    code: number;
    error_subcode?: number;
    fbtrace_id?: string;
    error_user_title?: string;
    error_user_msg?: string;
  };
}

export interface CreateTemplatePayload {
  name: string;
  language: string;
  category: MetaTemplateCategory;
  components: MetaTemplateComponent[];
  allow_category_change?: boolean;
  sub_category?: string;
  parameter_format?: "POSITIONAL" | "NAMED";
  message_send_ttl_seconds?: number;
}

export interface CreateTemplateResponse {
  id: string;
  status: MetaTemplateStatus;
  category: MetaTemplateCategory;
  error?: {
    message: string;
    type: string;
    code: number;
    error_subcode?: number;
    fbtrace_id?: string;
  };
}

export interface FetchTemplatesOptions {
  limit?: number;
  status?: string;
  category?: string;
  language?: string;
  name?: string;
  after?: string;
  before?: string;
  fetchAll?: boolean;
}

/**
 * Standard list of supported WhatsApp message template languages with descriptions
 */
export const SUPPORTED_LANGUAGES: Array<{
  code: string;
  name: string;
  nativeName?: string;
}> = [
  { code: "en_US", name: "English (US)", nativeName: "English (US)" },
  { code: "en_GB", name: "English (UK)", nativeName: "English (UK)" },
  { code: "es", name: "Spanish", nativeName: "Español" },
  {
    code: "es_AR",
    name: "Spanish (Argentina)",
    nativeName: "Español (Argentina)",
  },
  { code: "es_ES", name: "Spanish (Spain)", nativeName: "Español (España)" },
  { code: "es_MX", name: "Spanish (Mexico)", nativeName: "Español (México)" },
  {
    code: "pt_BR",
    name: "Portuguese (Brazil)",
    nativeName: "Português (Brasil)",
  },
  {
    code: "pt_PT",
    name: "Portuguese (Portugal)",
    nativeName: "Português (Portugal)",
  },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी" },
  { code: "ar", name: "Arabic", nativeName: "العربية" },
  { code: "fr", name: "French", nativeName: "Français" },
  { code: "de", name: "German", nativeName: "Deutsch" },
  { code: "it", name: "Italian", nativeName: "Italiano" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia" },
  { code: "ja", name: "Japanese", nativeName: "日本語" },
  { code: "ko", name: "Korean", nativeName: "한국어" },
  { code: "ru", name: "Russian", nativeName: "Русский" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt" },
  { code: "th", name: "Thai", nativeName: "ไทย" },
  { code: "zh_CN", name: "Chinese (Simplified)", nativeName: "简体中文" },
  { code: "zh_TW", name: "Chinese (Traditional)", nativeName: "繁體中文" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  { code: "ur", name: "Urdu", nativeName: "اردو" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands" },
  { code: "pl", name: "Polish", nativeName: "Polski" },
  { code: "sv", name: "Swedish", nativeName: "Svenska" },
  { code: "he", name: "Hebrew", nativeName: "עברית" },
  { code: "ms", name: "Malay", nativeName: "Bahasa Melayu" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "mr", name: "Marathi", nativeName: "मराठी" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ" },
];

/**
 * Standard WhatsApp template categories
 */
export const TEMPLATE_CATEGORIES: Array<{
  value: MetaTemplateCategory;
  label: string;
  description: string;
  badgeColor: string;
}> = [
  {
    value: "MARKETING",
    label: "Marketing",
    description:
      "Promotions, offers, product announcements, newsletters, or customer engagement messages.",
    badgeColor: "bg-purple-50 text-purple-700 border-purple-200",
  },
  {
    value: "UTILITY",
    label: "Utility",
    description:
      "Order updates, account alerts, receipts, billing notifications, and appointment reminders.",
    badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
  },
  {
    value: "AUTHENTICATION",
    label: "Authentication",
    description:
      "One-time passwords (OTP), verification codes, and security recovery codes.",
    badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
  },
];

/**
 * Utility subcategories supported by Meta
 */
export const UTILITY_SUB_CATEGORIES = [
  { value: "ORDER_STATUS", label: "Order Status" },
  { value: "ORDER_DETAILS", label: "Order Details" },
  { value: "BOOKING_STATUS", label: "Booking Status" },
  {
    value: "FLIGHT_DELAY_AND_GATE_CHANGE_ALERT",
    label: "Flight / Transit Alert",
  },
  { value: "FRAUD_ALERT", label: "Fraud Alert" },
  { value: "CALL_PERMISSIONS_REQUEST", label: "Call Permission Request" },
  { value: "RICH_ORDER_STATUS", label: "Rich Order Status" },
];

/**
 * Extract component elements from a template's components list
 */
export function getTemplateHeader(
  template: MetaTemplate,
): MetaTemplateComponent | undefined {
  return template.components?.find((c) => c.type === "HEADER");
}

export function getTemplateBody(
  template: MetaTemplate,
): MetaTemplateComponent | undefined {
  return template.components?.find((c) => c.type === "BODY");
}

export function getTemplateFooter(
  template: MetaTemplate,
): MetaTemplateComponent | undefined {
  return template.components?.find((c) => c.type === "FOOTER");
}

export function getTemplateButtons(
  template: MetaTemplate,
): MetaTemplateButton[] {
  const buttonsComponent = template.components?.find(
    (c) => c.type === "BUTTONS",
  );
  return buttonsComponent?.buttons || [];
}

/**
 * Extract all dynamic variables (e.g. {{1}}, {{2}}, {{name}}) from text
 */
export function extractTemplateVariables(text?: string): string[] {
  if (!text) return [];
  const matches = text.match(/\{\{([a-zA-Z0-9_-]+)\}\}/g) || [];
  const variables = matches.map((m) => m.replace(/[{}]/g, ""));
  return Array.from(new Set(variables));
}

/**
 * Validates a WhatsApp template name according to Meta Graph API rules:
 * - Lowercase alphanumeric characters and underscores only
 * - Maximum 512 characters
 * - Cannot be empty
 */
export function validateTemplateName(name: string): {
  isValid: boolean;
  error?: string;
} {
  if (!name || name.trim() === "") {
    return { isValid: false, error: "Template name is required." };
  }
  if (name.length > 512) {
    return {
      isValid: false,
      error: "Template name must be 512 characters or less.",
    };
  }
  const validRegex = /^[a-z0-9_]+$/;
  if (!validRegex.test(name)) {
    return {
      isValid: false,
      error:
        "Template name must contain only lowercase alphanumeric characters and underscores (e.g. order_update_v1).",
    };
  }
  return { isValid: true };
}

// Meta API Fields string requesting all comprehensive template properties
const META_TEMPLATE_FIELDS =
  "id,name,status,category,language,components,quality_score,rejected_reason,sub_category,parameter_format,message_send_ttl_seconds,previous_category,correct_category,library_template_name,last_updated_time";

/**
 * Fetch WhatsApp Message Templates from Meta Graph API with comprehensive fields and auto-pagination.
 */
export async function getWabaTemplates(
  wabaId: string,
  accessToken: string,
  optionsOrLimit: number | FetchTemplatesOptions = 100,
  afterCursor?: string,
  beforeCursor?: string,
): Promise<MetaTemplate[]> {
  if (!wabaId || !accessToken) {
    throw new Error(
      "Missing WABA ID or Access Token to fetch WhatsApp templates.",
    );
  }

  const options: FetchTemplatesOptions =
    typeof optionsOrLimit === "number"
      ? {
          limit: optionsOrLimit,
          after: afterCursor,
          before: beforeCursor,
          fetchAll: true,
        }
      : {
          fetchAll: true,
          ...optionsOrLimit,
        };

  const limit = options.limit || 100;
  let allTemplates: MetaTemplate[] = [];
  let currentAfter: string | undefined = options.after;
  let hasNextPage = true;
  let pageCount = 0;
  const maxPages = 10; // Safety cap of up to 1,000 templates

  while (hasNextPage && pageCount < maxPages) {
    pageCount++;
    const url = new URL(
      `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/message_templates`,
    );
    url.searchParams.set("fields", META_TEMPLATE_FIELDS);
    url.searchParams.set("limit", limit.toString());

    if (options.status) url.searchParams.set("status", options.status);
    if (options.category) url.searchParams.set("category", options.category);
    if (options.language) url.searchParams.set("language", options.language);
    if (options.name) url.searchParams.set("name", options.name);
    if (currentAfter) url.searchParams.set("after", currentAfter);
    if (options.before) url.searchParams.set("before", options.before);

    try {
      const response = await fetch(url.toString(), {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        cache: "no-store",
      });

      const data: MetaTemplatesResponse = await response.json();

      if (!response.ok || data.error) {
        const errorMsg =
          data.error?.error_user_msg ||
          data.error?.message ||
          `Failed to fetch message templates from Meta (Status ${response.status})`;
        console.error("[Meta Templates API Error]:", data.error || data);
        throw new Error(errorMsg);
      }

      const templates = data.data || [];
      allTemplates = [...allTemplates, ...templates];

      // If fetchAll is enabled and there is a next cursor, continue fetching
      if (options.fetchAll && data.paging?.cursors?.after && data.paging?.next) {
        currentAfter = data.paging.cursors.after;
      } else {
        hasNextPage = false;
      }
    } catch (error) {
      if (error instanceof Error) {
        throw error;
      }
      throw new Error(
        "An unexpected error occurred while fetching WhatsApp message templates from Meta.",
      );
    }
  }

  return allTemplates;
}

/**
 * Fetch a single WhatsApp Message Template with full details by its Template ID from Meta Graph API
 */
export async function getWabaTemplateById(
  templateId: string,
  accessToken: string,
): Promise<MetaTemplate> {
  if (!templateId || !accessToken) {
    throw new Error("Missing Template ID or Access Token.");
  }

  const url = new URL(
    `https://graph.facebook.com/${META_API_VERSION}/${templateId}`,
  );
  url.searchParams.set("fields", META_TEMPLATE_FIELDS);

  try {
    const response = await fetch(url.toString(), {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const errorMsg =
        data.error?.error_user_msg ||
        data.error?.message ||
        `Failed to fetch template #${templateId} from Meta (Status ${response.status})`;
      console.error("[Meta Template By ID Error]:", data.error || data);
      throw new Error(errorMsg);
    }

    return data as MetaTemplate;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(
      `An error occurred while fetching template #${templateId} from Meta.`,
    );
  }
}

/**
 * Create a new WhatsApp Message Template on Meta Graph API
 */
export async function createWabaTemplate(
  wabaId: string,
  accessToken: string,
  payload: CreateTemplatePayload,
): Promise<CreateTemplateResponse> {
  if (!wabaId || !accessToken) {
    throw new Error("Missing WABA ID or Access Token to create template.");
  }

  const nameValidation = validateTemplateName(payload.name);
  if (!nameValidation.isValid) {
    throw new Error(nameValidation.error);
  }

  if (!payload.category) {
    throw new Error(
      "Template category is required (MARKETING, UTILITY, or AUTHENTICATION).",
    );
  }

  if (!payload.language) {
    throw new Error("Template language is required (e.g. en_US).");
  }

  // Validate CATALOG button constraints
  const buttonsComponent = payload.components?.find((c) => c.type === "BUTTONS");
  if (buttonsComponent && Array.isArray(buttonsComponent.buttons)) {
    const catalogButtons = buttonsComponent.buttons.filter(
      (b) => b.type === "CATALOG"
    );

    if (catalogButtons.length > 1) {
      throw new Error("Meta allows a maximum of 1 CATALOG button per template.");
    }

    if (catalogButtons.length === 1) {
      if (payload.category !== "MARKETING") {
        throw new Error(
          "Templates containing a CATALOG button must have category 'MARKETING'."
        );
      }
      // Fixed button text mandated by Meta Graph API v26.0
      catalogButtons[0].text = "View catalog";
    }
  }

  const url = new URL(
    `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/message_templates`,
  );

  try {
    const response = await fetch(url.toString(), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const errorMsg =
        data.error?.error_user_msg ||
        data.error?.message ||
        `Failed to create message template on Meta (Status ${response.status})`;
      console.error("[Meta Create Template Error]:", data.error || data);
      throw new Error(errorMsg);
    }

    return data as CreateTemplateResponse;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(
      "An unexpected error occurred while creating WhatsApp template on Meta.",
    );
  }
}

/**
 * Delete a WhatsApp Message Template by name or hsm_id from Meta Graph API
 */
export async function deleteWabaTemplate(
  wabaId: string,
  accessToken: string,
  templateName: string,
  hsmId?: string,
): Promise<boolean> {
  if (!wabaId || !accessToken || !templateName) {
    throw new Error("Missing parameters to delete template.");
  }

  const url = new URL(
    `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/message_templates`,
  );
  url.searchParams.set("name", templateName);
  if (hsmId) {
    url.searchParams.set("hsm_id", hsmId);
  }

  try {
    const response = await fetch(url.toString(), {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const errorMsg =
        data.error?.error_user_msg ||
        data.error?.message ||
        `Failed to delete message template from Meta (Status ${response.status})`;
      console.error("[Meta Delete Template Error]:", data.error || data);
      throw new Error(errorMsg);
    }

    return data.success ?? true;
  } catch (error) {
    if (error instanceof Error) {
      throw error;
    }
    throw new Error(
      "An unexpected error occurred while deleting template from Meta.",
    );
  }
}
