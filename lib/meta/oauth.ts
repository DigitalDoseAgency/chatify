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
  configId?: string;
  scopes?: string[];
  includeEmbeddedSignup?: boolean;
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
  const configId = options.configId || process.env.META_CONFIG_ID;

  const url = new URL(
    `https://www.facebook.com/${META_API_VERSION}/dialog/oauth`,
  );

  url.searchParams.set("client_id", appId || "");
  url.searchParams.set("redirect_uri", redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("state", stateToken);

  // If a Meta Login Configuration ID is provided (e.g. for WhatsApp Embedded Signup),
  // Meta uses config_id instead of raw scope
  if (configId) {
    url.searchParams.set("config_id", configId);
  } else {
    url.searchParams.set("scope", scopes.join(","));
  }

  // Include WhatsApp Embedded Signup parameters if enabled and config_id is available
  if (options.includeEmbeddedSignup && configId) {
    url.searchParams.set(
      "extras",
      JSON.stringify({
        feature: "whatsapp_embedded_signup",
        setup: {
          channel: "whatsapp",
        },
      }),
    );
  }

  return {
    authUrl: url.toString(),
    stateToken,
  };
}

/**
 * Build the Facebook OAuth Authorization Dialog URL specifically for Meta Ads
 * Requests exclusively advertising & pages scopes with no WhatsApp embedded signup.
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

  return generateFacebookAuthUrl({
    userId,
    redirectUri: redirectUri || defaultRedirect,
    scopes: ADS_SCOPES,
    includeEmbeddedSignup: false,
  });
}
