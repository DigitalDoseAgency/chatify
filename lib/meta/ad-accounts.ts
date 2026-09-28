import { META_API_VERSION } from "./constants";
import { metaAdsFetch } from "./ads-logger";

export interface RawMetaPhoneNumber {
  id?: string;
  display_phone_number?: string;
  verified_name?: string;
}

export interface RawMetaWaba {
  id?: string;
  name?: string;
  phone_numbers?: {
    data?: RawMetaPhoneNumber[];
  } | RawMetaPhoneNumber[];
}

export interface RawMetaBusiness {
  id?: string;
  name?: string;
  owned_whatsapp_business_accounts?: {
    data?: RawMetaWaba[];
  } | RawMetaWaba[];
}

export interface RawMetaAdAccount {
  id: string;
  account_id?: string;
  name?: string;
  account_status?: number;
  currency?: string;
  timezone_name?: string;
  business?: RawMetaBusiness;
}

export interface LinkedWabaPhoneNumber {
  id: string;
  displayPhoneNumber: string;
  verifiedName?: string;
}

export interface LinkedWabaItem {
  id: string;
  name: string;
  phoneNumbers: LinkedWabaPhoneNumber[];
}

export interface MetaAdAccountItem {
  id: string; // e.g. "act_1234567890"
  accountId: string; // e.g. "1234567890"
  name: string;
  accountStatus: number;
  statusLabel: string;
  currency: string;
  timezoneName?: string;
  isActive: boolean;
  businessId?: string;
  businessName?: string;
  linkedWabas: LinkedWabaItem[];
}

/**
 * Normalizes an Ad Account ID by ensuring it has the 'act_' prefix and trimmed whitespace.
 */
export function formatAdAccountId(rawId: string): string {
  const trimmed = (rawId || "").trim();
  if (!trimmed) return "";
  return trimmed.startsWith("act_") ? trimmed : `act_${trimmed}`;
}

/**
 * Maps Meta's numeric account_status code into a friendly label and boolean active flag.
 * Reference: Meta Marketing API Ad Account Status Codes
 * 1 = ACTIVE, 2 = DISABLED, 3 = UNSETTLED, 7 = PENDING_RISK_REVIEW, 8 = PENDING_SETTLEMENT,
 * 9 = IN_GRACE_PERIOD, 100 = PENDING_CLOSURE, 101 = CLOSED
 */
export function parseAccountStatus(statusCode?: number): {
  label: string;
  isActive: boolean;
} {
  switch (statusCode) {
    case 1:
      return { label: "Active", isActive: true };
    case 2:
      return { label: "Disabled", isActive: false };
    case 3:
      return { label: "Unsettled", isActive: false };
    case 7:
      return { label: "Pending Review", isActive: false };
    case 8:
      return { label: "Pending Settlement", isActive: false };
    case 9:
      return { label: "In Grace Period", isActive: false };
    case 100:
      return { label: "Pending Closure", isActive: false };
    case 101:
      return { label: "Closed", isActive: false };
    default:
      return {
        label: statusCode ? `Status: ${statusCode}` : "Unknown",
        isActive: false,
      };
  }
}

/**
 * Helper to safely extract linked WABAs from Meta business graph data
 */
function extractLinkedWabas(business?: RawMetaBusiness): LinkedWabaItem[] {
  if (!business || !business.owned_whatsapp_business_accounts) {
    return [];
  }

  const rawWabas = Array.isArray(business.owned_whatsapp_business_accounts)
    ? business.owned_whatsapp_business_accounts
    : business.owned_whatsapp_business_accounts.data || [];

  return rawWabas
    .filter((waba): waba is RawMetaWaba => Boolean(waba && waba.id))
    .map((waba) => {
      const rawPhones = Array.isArray(waba.phone_numbers)
        ? waba.phone_numbers
        : waba.phone_numbers?.data || [];

      const phoneNumbers: LinkedWabaPhoneNumber[] = rawPhones
        .filter((p): p is RawMetaPhoneNumber => Boolean(p && (p.id || p.display_phone_number)))
        .map((p) => ({
          id: p.id || "",
          displayPhoneNumber: p.display_phone_number || "",
          verifiedName: p.verified_name || undefined,
        }));

      return {
        id: waba.id || "",
        name: waba.name || "WhatsApp Business Account",
        phoneNumbers,
      };
    });
}

/**
 * Transforms raw Meta Graph API data into normalized MetaAdAccountItem array.
 * Sorts active accounts first, followed by alphabetical name.
 */
export function normalizeAdAccountsList(
  rawAccounts?: RawMetaAdAccount[] | null
): MetaAdAccountItem[] {
  if (!rawAccounts || !Array.isArray(rawAccounts)) {
    return [];
  }

  const items: MetaAdAccountItem[] = rawAccounts.map((item) => {
    const formattedId = formatAdAccountId(item.id || item.account_id || "");
    const rawAccountId = (
      item.account_id || formattedId.replace(/^act_/, "")
    ).trim();
    const status = item.account_status ?? 0;
    const { label, isActive } = parseAccountStatus(status);
    const linkedWabas = extractLinkedWabas(item.business);

    return {
      id: formattedId,
      accountId: rawAccountId,
      name: (item.name || formattedId || "Unnamed Ad Account").trim(),
      accountStatus: status,
      statusLabel: label,
      currency: (item.currency || "USD").toUpperCase(),
      timezoneName: item.timezone_name || undefined,
      isActive,
      businessId: item.business?.id || undefined,
      businessName: item.business?.name || undefined,
      linkedWabas,
    };
  });

  // Sort active first, then by name
  return items.sort((a, b) => {
    if (a.isActive && !b.isActive) return -1;
    if (!a.isActive && b.isActive) return 1;
    return a.name.localeCompare(b.name);
  });
}

/**
 * Fetches the list of Ad Accounts accessible by the given access token via Meta Graph API.
 * Requests account details, currency, timezone, status, and owning business WABA connections.
 */
export async function fetchUserAdAccounts(
  accessToken: string
): Promise<{ success: boolean; adAccounts: MetaAdAccountItem[]; error?: string }> {
  const token = (accessToken || "").trim();
  if (!token) {
    return {
      success: false,
      adAccounts: [],
      error: "Meta access token is missing or empty.",
    };
  }

  const richFields =
    "id,name,account_id,account_status,currency,timezone_name,business{id,name,owned_whatsapp_business_accounts{id,name,phone_numbers{id,display_phone_number,verified_name}}}";

  try {
    let result = await metaAdsFetch<{
      data?: RawMetaAdAccount[];
      error?: { message?: string; error_user_msg?: string; code?: number };
    }>({
      url: `https://graph.facebook.com/${META_API_VERSION}/me/adaccounts?fields=${richFields}&limit=100`,
      method: "GET",
      accessToken: token,
      description: "Fetch User Ad Accounts with Business Linkages",
    });

    let data = result.data || {};

    // Fallback to basic fields if token lacks business permission or Meta returns error 100 on nested business field
    if (!result.ok && data.error?.code === 100) {
      result = await metaAdsFetch<{
        data?: RawMetaAdAccount[];
        error?: { message?: string; error_user_msg?: string };
      }>({
        url: `https://graph.facebook.com/${META_API_VERSION}/me/adaccounts?fields=id,name,account_id,account_status,currency,timezone_name&limit=100`,
        method: "GET",
        accessToken: token,
        description: "Fetch User Ad Accounts (Fallback)",
      });
      data = result.data || {};
    }

    if (!result.ok || data.error) {
      const errMsg =
        data.error?.error_user_msg ||
        data.error?.message ||
        "Failed to fetch ad accounts from Meta Graph API.";
      return {
        success: false,
        adAccounts: [],
        error: errMsg,
      };
    }

    const rawList: RawMetaAdAccount[] = Array.isArray(data.data) ? data.data : [];
    const normalized = normalizeAdAccountsList(rawList);

    return {
      success: true,
      adAccounts: normalized,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Network error fetching ad accounts.";
    return {
      success: false,
      adAccounts: [],
      error: message,
    };
  }
}

export interface MetaPageItem {
  id: string;
  name: string;
  category?: string;
  tasks?: string[];
}

/**
 * Fetches the list of Facebook Pages accessible by the given access token via Meta Graph API.
 */
export async function fetchUserFacebookPages(
  accessToken: string
): Promise<{ success: boolean; pages: MetaPageItem[]; error?: string }> {
  const token = (accessToken || "").trim();
  if (!token) {
    return {
      success: false,
      pages: [],
      error: "Meta access token is missing or empty.",
    };
  }

  try {
    const result = await metaAdsFetch<{
      data?: any[];
      error?: { message?: string; error_user_msg?: string };
    }>({
      url: `https://graph.facebook.com/${META_API_VERSION}/me/accounts?fields=id,name,category,tasks&limit=100`,
      method: "GET",
      accessToken: token,
      description: "Fetch User Facebook Pages",
    });

    const data = result.data || {};

    if (!result.ok || data.error) {
      const errMsg =
        data.error?.error_user_msg ||
        data.error?.message ||
        "Failed to fetch Facebook Pages from Meta Graph API.";
      return {
        success: false,
        pages: [],
        error: errMsg,
      };
    }

    const rawList = Array.isArray(data.data) ? data.data : [];
    const pages: MetaPageItem[] = rawList.map((item: any) => ({
      id: String(item.id),
      name: String(item.name || item.id),
      category: item.category || undefined,
      tasks: Array.isArray(item.tasks) ? item.tasks : undefined,
    }));

    return {
      success: true,
      pages,
    };
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Network error fetching Facebook pages.";
    return {
      success: false,
      pages: [],
      error: message,
    };
  }
}
