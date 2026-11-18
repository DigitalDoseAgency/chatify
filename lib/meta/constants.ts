/**
 * Centralized Meta WhatsApp Cloud API Constants and Utilities
 */

export const META_API_VERSION = process.env.META_API_VERSION || "v27.0";

/**
 * Meta Login Configuration ID for WhatsApp Embedded Signup
 * Empty by default unless configured by the tenant application.
 */
export const DEFAULT_META_CONFIG_ID = "";

/**
 * Retrieve the Meta App ID configured in environment
 */
export function getMetaAppId(): string {
  return (
    process.env.NEXT_PUBLIC_META_APP_ID ||
    process.env.META_APP_ID ||
    ""
  );
}

/**
 * Retrieve the Meta Login Configuration ID configured in environment
 */
export function getMetaConfigId(): string {
  return (
    process.env.NEXT_PUBLIC_META_CONFIG_ID ||
    process.env.META_CONFIG_ID ||
    DEFAULT_META_CONFIG_ID
  );
}

/**
 * Default WhatsApp Cloud API / Business Scopes (strictly for WhatsApp messaging & management)
 */
export const WHATSAPP_SCOPES = [
  "whatsapp_business_management",
  "whatsapp_business_messaging",
  "catalog_management",
  "public_profile",
  "business_management",
];

/**
 * Dedicated Meta Ads & Marketing API Scopes (strictly for Click to WhatsApp Ads & CAPI)
 */
export const ADS_SCOPES = [
  "business_management",
  "ads_management",
  "ads_read",
  "pages_manage_ads",
  "pages_read_engagement",
];

/**
 * Default scopes alias (defaults to WhatsApp scopes for backwards compatibility)
 */
export const SCOPES = WHATSAPP_SCOPES;

/**
 * Get the base application URL from environment, sanitized without trailing slash
 */
export function getAppUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/$/, "");
  }
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, "");
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`.replace(/\/$/, "");
  }
  return "http://localhost:3000";
}

/**
 * Clean phone number to E.164 digits only (no '+', spaces, hyphens, or parentheses)
 */
export function cleanPhoneNumber(rawPhone: string | null | undefined): string {
  if (!rawPhone) return "";
  return rawPhone.replace(/\D/g, "");
}

/**
 * Universal phone normalization for cross-table matching.
 * Strips formatting, non-digit characters, and redundant leading national trunk zeros.
 */
export function normalizePhoneForMatching(
  rawPhone: string | null | undefined,
): string {
  if (!rawPhone) return "";
  let digits = rawPhone.replace(/\D/g, "");
  // Strip leading national trunk zeros when country code follows (e.g. 091... -> 91... or 0091... -> 91...)
  if (digits.startsWith("0") && digits.length > 10) {
    digits = digits.replace(/^0+/, "");
  }
  return digits;
}

export interface FormattedTier {
  raw: string;
  limit: number;
  display: string;
  badge: string;
}

/**
 * Parses and formats the Meta WhatsApp Messaging Limit Tier dynamically
 * from the connected account (e.g. TIER_250, TIER_2K, TIER_1K, TIER_10K, TIER_100K, TIER_UNLIMITED, UNTIERED).
 */
export function formatMessagingTier(tier?: string | null): FormattedTier {
  const normalized = (tier || "").toUpperCase().trim();

  if (normalized.includes("250")) {
    return {
      raw: "TIER_250",
      limit: 250,
      display: "250 / 24h",
      badge: "Tier 0 (250 / 24h)",
    };
  }
  if (
    normalized.includes("2K") ||
    normalized === "TIER_2000" ||
    normalized === "2000"
  ) {
    return {
      raw: "TIER_2K",
      limit: 2000,
      display: "2K / 24h",
      badge: "Tier 1 (2K / 24h)",
    };
  }
  if (
    normalized.includes("1K") ||
    normalized === "TIER_1000" ||
    normalized === "1000"
  ) {
    return {
      raw: "TIER_1K",
      limit: 1000,
      display: "1K / 24h",
      badge: "Legacy Tier 1 (1K / 24h)",
    };
  }
  if (
    normalized.includes("10K") ||
    normalized === "TIER_10000" ||
    normalized === "10000"
  ) {
    return {
      raw: "TIER_10K",
      limit: 10000,
      display: "10K / 24h",
      badge: "Tier 2 (10K / 24h)",
    };
  }
  if (
    normalized.includes("100K") ||
    normalized === "TIER_100000" ||
    normalized === "100000"
  ) {
    return {
      raw: "TIER_100K",
      limit: 100000,
      display: "100K / 24h",
      badge: "Tier 3 (100K / 24h)",
    };
  }
  if (normalized.includes("UNLIMITED")) {
    return {
      raw: "TIER_UNLIMITED",
      limit: 1000000,
      display: "Unlimited",
      badge: "Tier 4 (Unlimited)",
    };
  }
  if (normalized === "UNTIERED") {
    return {
      raw: "UNTIERED",
      limit: 1000000,
      display: "Untiered",
      badge: "Custom (Untiered)",
    };
  }

  // Parse raw integers (e.g. from webhook maxDaily counts)
  const numMatch = normalized.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    if (num <= 50)
      return {
        raw: "TIER_50",
        limit: 50,
        display: "50 / 24h",
        badge: "Trial (50 / 24h)",
      };
    if (num <= 250)
      return {
        raw: "TIER_250",
        limit: 250,
        display: "250 / 24h",
        badge: "Tier 0 (250 / 24h)",
      };
    if (num <= 1000)
      return {
        raw: "TIER_1K",
        limit: 1000,
        display: "1K / 24h",
        badge: "Legacy Tier 1 (1K / 24h)",
      };
    if (num <= 2000)
      return {
        raw: "TIER_2K",
        limit: 2000,
        display: "2K / 24h",
        badge: "Tier 1 (2K / 24h)",
      };
    if (num <= 10000)
      return {
        raw: "TIER_10K",
        limit: 10000,
        display: "10K / 24h",
        badge: "Tier 2 (10K / 24h)",
      };
    if (num <= 100000)
      return {
        raw: "TIER_100K",
        limit: 100000,
        display: "100K / 24h",
        badge: "Tier 3 (100K / 24h)",
      };
    return {
      raw: normalized,
      limit: num,
      display: `${num.toLocaleString()} / 24h`,
      badge: `Tier (${num.toLocaleString()} / 24h)`,
    };
  }

  return {
    raw: "TIER_250",
    limit: 250,
    display: "250 / 24h",
    badge: "Standard (250 / 24h)",
  };
}

/**
 * Resolves the destination Meta messaging endpoint.
 * Marketing templates use /marketing_messages for Meta Marketing Messages API,
 * while other templates and non-template messages use /messages.
 */
export function resolveMetaMessagingEndpoint(
  phoneNumberId: string,
  category?: string | null,
  isTemplate: boolean = true,
  apiVersion: string = META_API_VERSION
): string {
  const isMarketing =
    isTemplate &&
    typeof category === "string" &&
    category.trim().toUpperCase() === "MARKETING";

  const endpoint = isMarketing ? "marketing_messages" : "messages";
  return `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/${endpoint}`;
}
