import { getAppUrl, META_API_VERSION } from "./constants";

/**
 * Meta OAuth Token Exchange Response
 */
export interface MetaTokenResponse {
  access_token: string;
  token_type: string;
  expires_in?: number;
}

/**
 * Meta Debug Token Info
 */
export interface MetaDebugTokenResponse {
  data: {
    app_id: string;
    type: string;
    application: string;
    data_access_expires_at: number;
    expires_at: number;
    is_valid: boolean;
    scopes: string[];
    user_id: string;
    granular_scopes?: Array<{
      scope: string;
      target_ids?: string[];
    }>;
  };
}

/**
 * WhatsApp Phone Number info from Graph API
 */
export interface WhatsAppPhoneNumber {
  id: string;
  display_phone_number?: string;
  verified_name?: string;
  quality_rating?: string;
  code_verification_status?: string;
  messaging_limit_tier?: string;
  whatsapp_business_manager_messaging_limit?: string;
  status?: string;
  throughput?: {
    level?: string;
  };
  whatsapp_business_account?: {
    id: string;
    name?: string;
    whatsapp_business_manager_messaging_limit?: string;
  };
}

/**
 * WhatsApp Business Account shared info from Graph API
 */
export interface WhatsAppBusinessAccount {
  id: string;
  name?: string;
  currency?: string;
  timezone_id?: string;
  message_template_namespace?: string;
  whatsapp_business_manager_messaging_limit?: string;
  phone_numbers?: {
    data: WhatsAppPhoneNumber[];
  };
}

/**
 * Meta Business Node (for /me/businesses)
 */
export interface MetaBusinessNode {
  id: string;
  name?: string;
  owned_whatsapp_business_accounts?: {
    data: WhatsAppBusinessAccount[];
  };
  client_whatsapp_business_accounts?: {
    data: WhatsAppBusinessAccount[];
  };
}

/**
 * Actual Resolved WhatsApp Account Information
 */
export interface ActualWhatsAppAccountData {
  wabaId: string;
  wabaName?: string;
  phoneNumberId: string;
  displayPhoneNumber?: string;
  verifiedName?: string;
  messageLimitByMeta: string;
  accessToken: string;
}

/**
 * Exchange authorization code for Meta Access Token
 */
export async function exchangeCodeForAccessToken(
  code: string,
  redirectUri?: string,
): Promise<MetaTokenResponse> {
  const appId =
    process.env.META_APP_ID ||
    process.env.NEXT_PUBLIC_META_APP_ID ||
    process.env.FACEBOOK_APP_ID;
  const appSecret =
    process.env.META_APP_SECRET || process.env.FACEBOOK_APP_SECRET;

  if (!appId || !appSecret) {
    throw new Error(
      "Missing META_APP_ID or META_APP_SECRET in environment variables.",
    );
  }

  const finalRedirectUri =
    redirectUri !== undefined
      ? redirectUri
      : process.env.META_REDIRECT_URI || `${getAppUrl()}/api/whatsapp/callback`;

  const url = new URL(
    `https://graph.facebook.com/${META_API_VERSION}/oauth/access_token`,
  );
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  if (finalRedirectUri) {
    url.searchParams.set("redirect_uri", finalRedirectUri);
  }
  url.searchParams.set("code", code);

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  const data = await response.json();

  if (!response.ok || data.error) {
    const message =
      data.error?.message || "Failed to exchange OAuth code for access token";
    throw new Error(`[Meta OAuth Error] ${message}`);
  }

  return data as MetaTokenResponse;
}

/**
 * Exchange short-lived token for long-lived Meta Access Token (valid for ~60 days)
 * Strictly throws an Error on failure without falling back to the short-lived token.
 */
export async function getLongLivedAccessToken(
  shortLivedToken: string,
): Promise<MetaTokenResponse> {
  const appId =
    process.env.META_APP_ID ||
    process.env.NEXT_PUBLIC_META_APP_ID ||
    process.env.FACEBOOK_APP_ID;
  const appSecret =
    process.env.META_APP_SECRET || process.env.FACEBOOK_APP_SECRET;

  if (!appId || !appSecret) {
    throw new Error(
      "Missing META_APP_ID or META_APP_SECRET in environment variables.",
    );
  }

  const url = new URL(
    `https://graph.facebook.com/${META_API_VERSION}/oauth/access_token`,
  );
  url.searchParams.set("grant_type", "fb_exchange_token");
  url.searchParams.set("client_id", appId);
  url.searchParams.set("client_secret", appSecret);
  url.searchParams.set("fb_exchange_token", shortLivedToken);

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: {
      Accept: "application/json",
    },
  });

  const data = await response.json().catch(() => null);

  if (!response.ok || !data || data.error) {
    const message =
      data?.error?.message ||
      `HTTP ${response.status} failed to exchange for long-lived token`;
    throw new Error(`[Meta Long-Lived Token Exchange Error] ${message}`);
  }

  return data as MetaTokenResponse;
}

export interface VerifiedLongLivedTokenResult {
  accessToken: string;
  isPermanent: boolean;
  expiresAt: number; // 0 for permanent, or unix timestamp
  dataAccessExpiresAt?: number;
}

/**
 * Validates that an access token is either permanently valid (System User / Business Integration, expires_at: 0)
 * or long-lived (valid for > 30 days). If the token is short-lived, exchanges it via fb_exchange_token.
 * NEVER returns or allows saving a short-lived fallback token. Throws an explicit error if exchange or validation fails.
 */
export async function ensureLongLivedAccessToken(
  token: string,
): Promise<VerifiedLongLivedTokenResult> {
  if (!token || !token.trim()) {
    throw new Error("[Token Validation Error] Access token cannot be empty.");
  }
  const cleanToken = token.trim();

  // 1. Inspect the token to check validity and expiration
  const debug = await debugAccessToken(cleanToken);
  if (!debug?.data) {
    throw new Error(
      "[Token Validation Error] Failed to introspect token via Meta debug_token.",
    );
  }

  if (debug.data.is_valid === false) {
    throw new Error(
      "[Token Validation Error] Access token is invalid or has been revoked by Meta.",
    );
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const expiresAt = debug.data.expires_at ?? 0;

  // Case A: Permanent token (expires_at === 0, e.g. System User or Business Integration)
  if (expiresAt === 0) {
    return {
      accessToken: cleanToken,
      isPermanent: true,
      expiresAt: 0,
      dataAccessExpiresAt: debug.data.data_access_expires_at,
    };
  }

  // Case B: Already long-lived (more than 30 days remaining)
  const remainingSec = expiresAt - nowSec;
  const thirtyDaysSec = 30 * 24 * 60 * 60;
  if (remainingSec > thirtyDaysSec) {
    return {
      accessToken: cleanToken,
      isPermanent: false,
      expiresAt,
      dataAccessExpiresAt: debug.data.data_access_expires_at,
    };
  }

  // Case C: Short-lived token (expires within 30 days, typically 1-2 hours)
  // Must exchange for a 60-day long-lived token via fb_exchange_token
  const exchanged = await getLongLivedAccessToken(cleanToken);
  if (!exchanged?.access_token) {
    throw new Error(
      "[Token Validation Error] Token exchange did not return an access token.",
    );
  }

  // Introspect the newly exchanged token to guarantee it is genuinely long-lived
  const newDebug = await debugAccessToken(exchanged.access_token);
  if (!newDebug?.data || newDebug.data.is_valid === false) {
    throw new Error(
      "[Token Validation Error] Exchanged long-lived token is invalid.",
    );
  }

  const newExpiresAt = newDebug.data.expires_at ?? 0;
  const newRemainingSec = newExpiresAt - nowSec;

  if (newExpiresAt !== 0 && newRemainingSec < thirtyDaysSec) {
    throw new Error(
      `[Token Validation Error] Token exchange returned a token with insufficient lifespan (${Math.round(newRemainingSec / 3600)}h). Short-lived tokens cannot be stored in the database.`,
    );
  }

  return {
    accessToken: exchanged.access_token,
    isPermanent: newExpiresAt === 0,
    expiresAt: newExpiresAt,
    dataAccessExpiresAt: newDebug.data.data_access_expires_at,
  };
}

/**
 * Inspect / Debug Meta Access Token to extract WABA ID and granted scopes
 */
export async function debugAccessToken(
  inputToken: string,
): Promise<MetaDebugTokenResponse> {
  const appId =
    process.env.META_APP_ID ||
    process.env.NEXT_PUBLIC_META_APP_ID ||
    process.env.FACEBOOK_APP_ID;
  const appSecret =
    process.env.META_APP_SECRET || process.env.FACEBOOK_APP_SECRET;

  const url = new URL(
    `https://graph.facebook.com/${META_API_VERSION}/debug_token`,
  );
  url.searchParams.set("input_token", inputToken);
  url.searchParams.set("access_token", `${appId}|${appSecret}`);

  const response = await fetch(url.toString(), {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  const data = await response.json();
  if (!response.ok || data.error) {
    throw new Error(
      `[Meta Debug Token Error] ${data.error?.message || "Failed to inspect token"}`,
    );
  }

  return data as MetaDebugTokenResponse;
}

/**
 * Fetch WhatsApp Business Phone Numbers under a WABA ID with multi-level fallbacks
 */
export async function getWabaPhoneNumbers(
  wabaId: string,
  accessToken: string,
): Promise<WhatsAppPhoneNumber[]> {
  // Strategy 1: Safe standard fields including modern portfolio messaging limit
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status,messaging_limit_tier,whatsapp_business_manager_messaging_limit,name_status`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const data = await response.json();
    if (response.ok && Array.isArray(data.data) && data.data.length > 0) {
      return data.data;
    }
    if (data.error) {
      console.warn("[Meta Phone Numbers Info Strategy 1]:", data.error.message);
    }
  } catch (err) {
    console.warn("[Meta Phone Numbers Strategy 1 Exception]:", err);
  }

  // Strategy 2: Minimal essential fields
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/phone_numbers?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const data = await response.json();
    if (response.ok && Array.isArray(data.data) && data.data.length > 0) {
      return data.data;
    }
  } catch (err) {
    console.warn("[Meta Phone Numbers Strategy 2 Exception]:", err);
  }

  // Strategy 3: Default fields without fields parameter
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/phone_numbers`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const data = await response.json();
    if (response.ok && Array.isArray(data.data) && data.data.length > 0) {
      return data.data;
    }
  } catch (err) {
    console.warn("[Meta Phone Numbers Strategy 3 Exception]:", err);
  }

  // Strategy 4: Query WABA node directly with phone_numbers edge
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}?fields=id,name,whatsapp_business_manager_messaging_limit,phone_numbers{id,display_phone_number,verified_name,quality_rating,code_verification_status,messaging_limit_tier,whatsapp_business_manager_messaging_limit}`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const data = await response.json();
    if (
      response.ok &&
      data.phone_numbers?.data &&
      Array.isArray(data.phone_numbers.data) &&
      data.phone_numbers.data.length > 0
    ) {
      return data.phone_numbers.data;
    }
  } catch (err) {
    console.warn("[Meta Phone Numbers Strategy 4 Exception]:", err);
  }

  return [];
}

/**
 * Fetch details for a specific WhatsApp Phone Number ID
 */
export async function getPhoneNumberDetails(
  phoneNumberId: string,
  accessToken: string,
): Promise<WhatsAppPhoneNumber | null> {
  // Strategy 1: Full details
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status,messaging_limit_tier,status,name_status,new_display_name,new_name_status`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const data = await response.json();
    if (response.ok && data.id && !data.error) {
      return data as WhatsAppPhoneNumber;
    }
  } catch (err) {
    console.warn("[Meta Phone Details Strategy 1 Error]:", err);
  }

  // Strategy 2: Minimal details fallback
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}?fields=id,display_phone_number,verified_name`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const data = await response.json();
    if (response.ok && data.id && !data.error) {
      return data as WhatsAppPhoneNumber;
    }
  } catch (err) {
    console.warn("[Meta Phone Details Strategy 2 Error]:", err);
  }

  return null;
}

/**
 * Directly fetch the WhatsApp Business Account messaging limit
 * Endpoint: GET /{waba-id}?fields=whatsapp_business_manager_messaging_limit
 */
export async function getWabaMessagingLimit(
  wabaId: string,
  accessToken: string,
): Promise<string | null> {
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}?fields=id,whatsapp_business_manager_messaging_limit`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });
    const data = await res.json();
    if (res.ok && data?.whatsapp_business_manager_messaging_limit) {
      return data.whatsapp_business_manager_messaging_limit as string;
    }
  } catch (err) {
    console.warn("[Meta WABA Messaging Limit Fetch Error]:", err);
  }
  return null;
}

/**
 * Fetch WhatsApp Business Accounts directly from /me endpoints
 */
export async function getMeWhatsAppBusinessAccounts(
  accessToken: string,
): Promise<WhatsAppBusinessAccount[]> {
  const accounts: WhatsAppBusinessAccount[] = [];

  // Strategy 1: /me/whatsapp_business_accounts
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/me/whatsapp_business_accounts?fields=id,name,currency,timezone_id,message_template_namespace,whatsapp_business_manager_messaging_limit,phone_numbers{id,display_phone_number,verified_name,quality_rating,code_verification_status,messaging_limit_tier,whatsapp_business_manager_messaging_limit}`;
    const res = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });
    const data = await res.json();
    if (res.ok && Array.isArray(data.data) && data.data.length > 0) {
      accounts.push(...data.data);
    }
  } catch (err) {
    console.warn("[Meta /me/whatsapp_business_accounts Error]:", err);
  }

  // Strategy 2: /me/businesses (both owned and client accounts)
  if (accounts.length === 0) {
    try {
      const url = `https://graph.facebook.com/${META_API_VERSION}/me/businesses?fields=id,name,owned_whatsapp_business_accounts{id,name,whatsapp_business_manager_messaging_limit,phone_numbers{id,display_phone_number,verified_name,quality_rating,code_verification_status,messaging_limit_tier,whatsapp_business_manager_messaging_limit}},client_whatsapp_business_accounts{id,name,whatsapp_business_manager_messaging_limit,phone_numbers{id,display_phone_number,verified_name,quality_rating,code_verification_status,messaging_limit_tier,whatsapp_business_manager_messaging_limit}}`;
      const res = await fetch(url, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/json",
        },
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.data)) {
        for (const biz of data.data as MetaBusinessNode[]) {
          if (biz.owned_whatsapp_business_accounts?.data) {
            accounts.push(...biz.owned_whatsapp_business_accounts.data);
          }
          if (biz.client_whatsapp_business_accounts?.data) {
            accounts.push(...biz.client_whatsapp_business_accounts.data);
          }
        }
      }
    } catch (err) {
      console.warn("[Meta /me/businesses Error]:", err);
    }
  }

  return accounts;
}

/**
 * Multi-strategy resolver to fetch actual WABA ID, Phone Number ID, and Message Limit
 * directly from the Meta Graph API without using static/dummy fallback values.
 */
export async function fetchActualWhatsAppAccountData(
  accessToken: string,
  hints?: { wabaId?: string; phoneNumberId?: string },
): Promise<ActualWhatsAppAccountData> {
  let discoveredWabaId = hints?.wabaId ? String(hints.wabaId).trim() : "";
  let discoveredPhoneId = hints?.phoneNumberId ? String(hints.phoneNumberId).trim() : "";
  let discoveredPhoneDetails: WhatsAppPhoneNumber | null = null;
  let discoveredWabaName: string | undefined = undefined;

  // Disambiguate if both passed IDs are mistakenly identical
  if (discoveredPhoneId && discoveredWabaId && discoveredPhoneId === discoveredWabaId) {
    const testPhone = await getPhoneNumberDetails(discoveredPhoneId, accessToken);
    if (testPhone && testPhone.id) {
      discoveredPhoneDetails = testPhone;
      discoveredPhoneId = testPhone.id;
      if (testPhone.whatsapp_business_account?.id) {
        discoveredWabaId = testPhone.whatsapp_business_account.id;
        discoveredWabaName = testPhone.whatsapp_business_account.name;
      } else {
        discoveredWabaId = "";
      }
    } else {
      // It was likely a WABA ID
      discoveredPhoneId = "";
    }
  }

  // 1. If Phone Number ID is already known, fetch verified details and parent WABA ID
  if (discoveredPhoneId && !discoveredPhoneDetails) {
    const details = await getPhoneNumberDetails(discoveredPhoneId, accessToken);
    if (details) {
      discoveredPhoneDetails = details;
      if (!discoveredWabaId && details.whatsapp_business_account?.id) {
        discoveredWabaId = details.whatsapp_business_account.id;
        discoveredWabaName = details.whatsapp_business_account.name;
      }
    }
  }

  // 2. If WABA ID is known, query phone numbers registered under this WABA
  if (discoveredWabaId && !discoveredPhoneId) {
    const phoneNumbers = await getWabaPhoneNumbers(
      discoveredWabaId,
      accessToken,
    );
    if (phoneNumbers.length > 0) {
      discoveredPhoneDetails =
        phoneNumbers.find((p) => p.code_verification_status === "VERIFIED") ||
        phoneNumbers[0];
      discoveredPhoneId = discoveredPhoneDetails.id;
    }
  }

  // 3. Inspect debug_token granular_scopes if either ID is still missing
  if (!discoveredWabaId || !discoveredPhoneId) {
    try {
      const debugInfo = await debugAccessToken(accessToken);
      const granularScopes = debugInfo.data.granular_scopes || [];

      // WhatsApp Business Management scope target IDs are always WABA IDs
      const wabaScope = granularScopes.find(
        (s) => s.scope === "whatsapp_business_management",
      );
      if (wabaScope?.target_ids && wabaScope.target_ids.length > 0) {
        if (!discoveredWabaId) {
          discoveredWabaId = wabaScope.target_ids[0];
        }
      }

      // WhatsApp Business Messaging scope target IDs can be Phone ID or WABA ID
      const messagingScope = granularScopes.find(
        (s) => s.scope === "whatsapp_business_messaging",
      );
      if (messagingScope?.target_ids && messagingScope.target_ids.length > 0) {
        for (const targetId of messagingScope.target_ids) {
          if (!discoveredPhoneId) {
            const phoneTest = await getPhoneNumberDetails(targetId, accessToken);
            if (phoneTest && phoneTest.id) {
              discoveredPhoneId = phoneTest.id;
              discoveredPhoneDetails = phoneTest;
              if (!discoveredWabaId && phoneTest.whatsapp_business_account?.id) {
                discoveredWabaId = phoneTest.whatsapp_business_account.id;
                discoveredWabaName = phoneTest.whatsapp_business_account.name;
              }
              break;
            }
          }
          if (!discoveredWabaId && targetId !== discoveredPhoneId) {
            discoveredWabaId = targetId;
          }
        }
      }
    } catch (err) {
      console.warn("[Meta Debug Token Inspection Warning]:", err);
    }
  }

  // 4. If WABA ID is now known but Phone ID still missing, query phone numbers
  if (discoveredWabaId && !discoveredPhoneId) {
    const phoneNumbers = await getWabaPhoneNumbers(
      discoveredWabaId,
      accessToken,
    );
    if (phoneNumbers.length > 0) {
      discoveredPhoneDetails =
        phoneNumbers.find((p) => p.code_verification_status === "VERIFIED") ||
        phoneNumbers[0];
      discoveredPhoneId = discoveredPhoneDetails.id;
    }
  }

  // 5. Query /me/whatsapp_business_accounts & /me/businesses if still not resolved
  if (!discoveredPhoneId || !discoveredWabaId) {
    const wabaAccounts = await getMeWhatsAppBusinessAccounts(accessToken);
    for (const primaryWaba of wabaAccounts) {
      if (!discoveredWabaId) {
        discoveredWabaId = primaryWaba.id;
        discoveredWabaName = primaryWaba.name;
      }

      if (
        primaryWaba.phone_numbers?.data &&
        primaryWaba.phone_numbers.data.length > 0
      ) {
        discoveredPhoneDetails = primaryWaba.phone_numbers.data[0];
        discoveredPhoneId = discoveredPhoneDetails.id;
        break;
      }

      // If phone_numbers edge wasn't populated in list, fetch directly
      const numbers = await getWabaPhoneNumbers(primaryWaba.id, accessToken);
      if (numbers.length > 0) {
        discoveredPhoneDetails = numbers[0];
        discoveredPhoneId = discoveredPhoneDetails.id;
        if (!discoveredWabaId) {
          discoveredWabaId = primaryWaba.id;
          discoveredWabaName = primaryWaba.name;
        }
        break;
      }
    }
  }

  // 6. If we have a Phone ID and need full details (like messaging limit tier), fetch them
  if (
    discoveredPhoneId &&
    (!discoveredPhoneDetails ||
      (!discoveredPhoneDetails.messaging_limit_tier &&
        !discoveredPhoneDetails.whatsapp_business_manager_messaging_limit))
  ) {
    const details = await getPhoneNumberDetails(discoveredPhoneId, accessToken);
    if (details) {
      discoveredPhoneDetails = details;
      if (!discoveredWabaId && details.whatsapp_business_account?.id) {
        discoveredWabaId = details.whatsapp_business_account.id;
        discoveredWabaName = details.whatsapp_business_account.name;
      }
    }
  }

  // 7. Safety check: ensure Phone Number ID is NOT mistakenly equal to WABA ID
  if (discoveredPhoneId && discoveredPhoneId === discoveredWabaId) {
    const phoneNumbers = await getWabaPhoneNumbers(
      discoveredWabaId,
      accessToken,
    );
    const validPhone = phoneNumbers.find((p) => p.id !== discoveredWabaId);
    if (validPhone) {
      discoveredPhoneDetails = validPhone;
      discoveredPhoneId = validPhone.id;
    }
  }

  // 8. Validate that we actually fetched real Meta IDs
  if (!discoveredWabaId) {
    throw new Error(
      "No WhatsApp Business Account (WABA) found for this Meta user. Please ensure a WhatsApp Business Account is created and linked in Meta Business Manager.",
    );
  }

  if (!discoveredPhoneId || discoveredPhoneId === discoveredWabaId) {
    throw new Error(
      `Found WhatsApp Business Account (${discoveredWabaId}), but could not find an active WhatsApp phone number registered under it. Please ensure you have added a phone number to your WhatsApp Business Account in Meta Business Manager.`,
    );
  }

  let messageLimit =
    discoveredPhoneDetails?.whatsapp_business_manager_messaging_limit ||
    discoveredPhoneDetails?.whatsapp_business_account?.whatsapp_business_manager_messaging_limit ||
    discoveredPhoneDetails?.messaging_limit_tier;

  if (!messageLimit && discoveredWabaId) {
    const wabaLimit = await getWabaMessagingLimit(discoveredWabaId, accessToken);
    if (wabaLimit) {
      messageLimit = wabaLimit;
    }
  }

  if (!messageLimit) {
    messageLimit = "TIER_250";
  }

  return {
    wabaId: discoveredWabaId,
    wabaName: discoveredWabaName,
    phoneNumberId: discoveredPhoneId,
    displayPhoneNumber: discoveredPhoneDetails?.display_phone_number,
    verifiedName: discoveredPhoneDetails?.verified_name,
    messageLimitByMeta: messageLimit,
    accessToken,
  };
}

/**
 * Subscribe a WhatsApp Business Account (WABA) to receive webhooks in this App.
 * CRITICAL: Without calling this edge, Meta will NOT dispatch incoming customer messages
 * or status receipts to the app's webhook URL!
 *
 * Endpoint: POST https://graph.facebook.com/{version}/{wabaId}/subscribed_apps
 */
export async function subscribeWabaToApp(
  wabaId: string,
  accessToken: string,
  subscribedFields: string[] = ["messages"]
): Promise<{ success: boolean; error?: string }> {
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/subscribed_apps`;

    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({ subscribed_fields: subscribedFields }),
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const errorMsg = data.error?.message || `Failed to subscribe WABA (status ${response.status})`;
      console.error(`[Meta Subscribed Apps Error]:`, errorMsg);
      return { success: false, error: errorMsg };
    }

    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Network error subscribing WABA to app";
    console.error(`[Meta Subscribed Apps Exception]:`, errorMsg);
    return { success: false, error: errorMsg };
  }
}

/**
 * Query current Webhook subscriptions for a WhatsApp Business Account.
 * Returns the list of apps authorized to receive webhooks from this WABA.
 *
 * Endpoint: GET https://graph.facebook.com/{version}/{wabaId}/subscribed_apps
 */
export async function getWabaSubscriptions(
  wabaId: string,
  accessToken: string
): Promise<{ success: boolean; data?: any[]; error?: string }> {
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/subscribed_apps`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const errorMsg = data.error?.message || "Failed to query WABA subscriptions";
      return { success: false, error: errorMsg };
    }

    return { success: true, data: data.data || [] };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Network error querying WABA subscriptions";
    return { success: false, error: errorMsg };
  }
}

/**
 * Check whether a WhatsApp Business Account is actively subscribed to receive Webhooks in this App.
 */
export async function checkWabaSubscriptionStatus(
  wabaId: string,
  accessToken: string
): Promise<{
  success: boolean;
  isSubscribed: boolean;
  subscriptions: any[];
  error?: string;
}> {
  const res = await getWabaSubscriptions(wabaId, accessToken);
  if (!res.success) {
    return {
      success: false,
      isSubscribed: false,
      subscriptions: [],
      error: res.error,
    };
  }

  const subscriptions = Array.isArray(res.data) ? res.data : [];
  return {
    success: true,
    isSubscribed: subscriptions.length > 0,
    subscriptions,
  };
}

/**
 * Asynchronously triggers WABA webhook subscription in the background.
 * Ensures the WABA is connected to the App in Meta Cloud API without blocking callers.
 */
export function triggerWabaSubscriptionInBackground(
  wabaId: string,
  accessToken: string
): void {
  subscribeWabaToApp(wabaId, accessToken)
    .then((subResult) => {
      if (!subResult.success) {
        console.warn(
          `[Auto-Subscribe WABA]: Could not auto-subscribe WABA ${wabaId}:`,
          subResult.error
        );
      } else {
        console.log(
          `[Auto-Subscribe WABA]: Successfully auto-subscribed WABA ${wabaId}`
        );
      }
    })
    .catch((err) => {
      console.warn(
        `[Auto-Subscribe WABA]: Exception auto-subscribing WABA ${wabaId}:`,
        err
      );
    });
}

/**
 * Unsubscribe this App from a WhatsApp Business Account.
 *
 * Endpoint: DELETE https://graph.facebook.com/{version}/{wabaId}/subscribed_apps
 */
export async function unsubscribeWabaFromApp(
  wabaId: string,
  accessToken: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${wabaId}/subscribed_apps`;
    const response = await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const errorMsg = data.error?.message || "Failed to unsubscribe WABA";
      return { success: false, error: errorMsg };
    }

    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Network error unsubscribing WABA";
    console.error(`[Meta Subscribed Apps Exception]:`, errorMsg);
    return { success: false, error: errorMsg };
  }
}

/**
 * Inspect Phone Number Webhook Configuration & Overrides
 * Endpoint: GET https://graph.facebook.com/{version}/{phoneNumberId}?fields=webhook_configuration
 */
export async function getPhoneNumberWebhookOverride(
  phoneNumberId: string,
  accessToken: string
): Promise<{ success: boolean; overrideCallbackUri?: string | null; error?: string }> {
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}?fields=webhook_configuration`;
    const response = await fetch(url, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const data = await response.json();
    if (!response.ok || data.error) {
      return { success: false, error: data.error?.message || "Failed to inspect phone webhook configuration" };
    }

    const overrideUri = data.webhook_configuration?.override_callback_uri || null;
    return { success: true, overrideCallbackUri: overrideUri };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Network error querying phone webhook override";
    return { success: false, error: errorMsg };
  }
}

/**
 * Clear Phone Number Webhook Override so webhooks route to this App's default URL
 * Endpoint: DELETE https://graph.facebook.com/{version}/{phoneNumberId}/webhook_configuration
 */
export async function clearPhoneNumberWebhookOverride(
  phoneNumberId: string,
  accessToken: string
): Promise<{ success: boolean; error?: string }> {
  try {
    const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/webhook_configuration`;
    const response = await fetch(url, {
      method: "DELETE",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/json",
      },
    });

    const data = await response.json();
    if (!response.ok || data.error) {
      // Fallback: Some Meta API versions accept POST with null/empty override
      const postFallbackUrl = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}`;
      const fallbackRes = await fetch(postFallbackUrl, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          webhook_configuration: {
            override_callback_uri: "",
          },
        }),
      });
      const fallbackData = await fallbackRes.json();
      if (!fallbackRes.ok || fallbackData.error) {
        return {
          success: false,
          error: data.error?.message || fallbackData.error?.message || "Failed to clear phone webhook override",
        };
      }
    }

    return { success: true };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Network error clearing phone webhook override";
    return { success: false, error: errorMsg };
  }
}

