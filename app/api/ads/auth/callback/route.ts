import { NextRequest, NextResponse } from "next/server";
import { parseOAuthState, getAppUrl } from "@/lib/meta/oauth";
import {
  exchangeCodeForAccessToken,
  getLongLivedAccessToken,
  ensureLongLivedAccessToken,
} from "@/lib/meta/client";
import { updateMetaAdsCredentials } from "@/lib/db/queries/business-credentials";

export const dynamic = "force-dynamic";

/**
 * GET /api/ads/auth/callback
 * Handles redirect from Facebook OAuth dialog for Meta Ads authorization.
 */
export async function GET(request: NextRequest) {
  const searchParams =
    request.nextUrl?.searchParams ??
    new URL(request.url, "http://localhost").searchParams;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const baseUrl = getAppUrl();
  const adsUrl = new URL("/ads", baseUrl);

  // 1. Check for OAuth errors from Facebook
  if (error) {
    console.error("[Meta Ads OAuth Callback Error]:", error, errorDescription);
    adsUrl.searchParams.set("error", errorDescription || error);
    return NextResponse.redirect(adsUrl);
  }

  if (!code || !state) {
    adsUrl.searchParams.set(
      "error",
      "Missing authorization code or state parameter.",
    );
    return NextResponse.redirect(adsUrl);
  }

  // 2. Validate state token (CSRF defense)
  const storedState = request.cookies.get("fb_ads_oauth_state")?.value;
  const statePayload = parseOAuthState(state);

  if (!statePayload) {
    console.error(
      "[Meta Ads OAuth Callback Error] Expired or invalid state token.",
    );
    adsUrl.searchParams.set(
      "error",
      "OAuth session expired. Please try connecting again.",
    );
    return NextResponse.redirect(adsUrl);
  }

  if (storedState && storedState !== state) {
    console.error("[Meta Ads OAuth Callback Error] State token mismatch.");
    adsUrl.searchParams.set("error", "Invalid OAuth state. CSRF check failed.");
    return NextResponse.redirect(adsUrl);
  }

  const userId = statePayload.userId;
  const redirectUri = `${baseUrl}/api/ads/auth/callback`;

  try {
    // 3. Exchange authorization code for access token
    const tokenData = await exchangeCodeForAccessToken(code, redirectUri);

    // 4. Upgrade to verified long-lived access token (~60 days validity, Zero Fallback)
    const longLivedTokenData = await ensureLongLivedAccessToken(
      tokenData.access_token,
    );
    const adsAccessToken = longLivedTokenData.accessToken;

    // 5. Save dedicated Meta Ads token to tenant credentials
    await updateMetaAdsCredentials(userId, {
      metaAdsAccessToken: adsAccessToken,
    });

    console.log(
      `[Meta Ads OAuth Callback]: Dedicated Ads token connected for user ${userId}`,
    );

    // 6. Clear state cookie and redirect back to Ads dashboard with select_account prompt
    adsUrl.searchParams.set("status", "connected");
    adsUrl.searchParams.set("select_account", "true");

    const response = NextResponse.redirect(adsUrl);
    response.cookies.delete("fb_ads_oauth_state");
    return response;
  } catch (err) {
    console.error("[Meta Ads OAuth Token Exchange Error]:", err);
    adsUrl.searchParams.set(
      "error",
      err instanceof Error
        ? err.message
        : "Failed to exchange Meta Ads authorization code.",
    );
    return NextResponse.redirect(adsUrl);
  }
}
