import crypto from "crypto";
import {
  META_API_VERSION,
  SCOPES,
  WHATSAPP_SCOPES,
  ADS_SCOPES,
  getAppUrl,
} from "./constants";

export { SCOPES, WHATSAPP_SCOPES, ADS_SCOPES, getAppUrl };

/**
 * Meta / Facebook OAuth Configuration Options
 */
export interface FacebookOAuthOptions {
  userId: string;
  redirectUri?: string;
  configId?: string | null;
  scopes?: string[];
}

/**
 * Generate a cryptographically secure OAuth state parameter
 * Encodes user ID, timestamp, and a random nonce for CSRF validation.
 */
export function generateOAuthState(userId: string): {
  stateToken: string;
  statePayload: { userId: string; timestamp: number; nonce: string };
} {
  const nonce = crypto.randomBytes(16).toString("hex");
  const timestamp = Date.now();
  const statePayload = { userId, timestamp, nonce };
  const stateToken = Buffer.from(JSON.stringify(statePayload)).toString(
    "base64url",
  );

  return { stateToken, statePayload };
}

/**
 * Parse and validate an OAuth state token
 */
export function parseOAuthState(
  stateToken: string,
): { userId: string; timestamp: number; nonce: string } | null {
  try {
    const jsonStr = Buffer.from(stateToken, "base64url").toString("utf-8");
    const payload = JSON.parse(jsonStr);
    if (!payload.userId || !payload.timestamp || !payload.nonce) {
      return null;
    }
    // Check expiration (valid for 15 minutes)
    const MAX_AGE_MS = 15 * 60 * 1000;
    if (Date.now() - payload.timestamp > MAX_AGE_MS) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

/**
 * Build the Facebook OAuth Authorization Dialog URL
 */
export function generateFacebookAuthUrl(options: FacebookOAuthOptions): {
  authUrl: string;
  stateToken: string;
} {
  const appId =
    process.env.META_APP_ID ||
    process.env.NEXT_PUBLIC_META_APP_ID ||
    process.env.FACEBOOK_APP_ID;

  if (!appId) {
    console.warn(
      "[Meta OAuth] META_APP_ID is not configured in environment variables.",
    );
  }

  const appUrl = getAppUrl();
  const redirectUri =
    options.redirectUri ||
    process.env.META_REDIRECT_URI ||
    `${appUrl}/api/whatsapp/callback`;

  const { stateToken } = generateOAuthState(options.userId);

  const scopes = options.scopes || SCOPES;

  // Determine whether this request is dedicated to Meta Ads
  const isAdsRequest =
    scopes === ADS_SCOPES ||
    scopes.some((s) => s.includes("ads_") || s.includes("pages_manage_ads"));

  // Resolve configId:
  // 1. If options.configId is explicitly provided (including null or empty string), respect it.
  // 2. If undefined and it's an Ads request, check META_ADS_CONFIG_ID.
  // 3. For WhatsApp, standard OAuth uses scopes directly unless a configId is explicitly specified.
  let configId: string | null = null;
  if (options.configId !== undefined) {
    configId = options.configId ? options.configId.trim() : null;
  } else if (isAdsRequest) {
    configId = process.env.META_ADS_CONFIG_ID
      ? process.env.META_ADS_CONFIG_ID.trim()
      : null;
  }

  const url = new URL(
    `https://www.facebook.com/${META_API_VERSION}/dialog/oauth`,
  );

  url.searchParams.set("client_id", appId || "");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", stateToken);

  if (configId) {
    url.searchParams.set("config_id", configId);
    url.searchParams.set("scope", scopes.join(","));
  } else {
    url.searchParams.set("scope", scopes.join(","));
  }

  return {
    authUrl: url.toString(),
    stateToken,
  };
}

/**
 * Build the Facebook OAuth Authorization Dialog URL specifically for Meta Ads
 * Requests exclusively advertising & pages scopes.
 */
export function generateFacebookAdsAuthUrl(
  userId: string,
  redirectUri?: string,
): {
  authUrl: string;
  stateToken: string;
} {
  const appUrl = getAppUrl();
  const defaultRedirect = `${appUrl}/api/ads/auth/callback`;
  const adsConfigId = process.env.META_ADS_CONFIG_ID
    ? process.env.META_ADS_CONFIG_ID.trim()
    : null;

  return generateFacebookAuthUrl({
    userId,
    redirectUri: redirectUri || defaultRedirect,
    scopes: ADS_SCOPES,
    configId: adsConfigId,
  });
}
