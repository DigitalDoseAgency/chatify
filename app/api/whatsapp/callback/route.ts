import { NextRequest, NextResponse } from "next/server";
import { parseOAuthState, getAppUrl } from "@/lib/meta/oauth";
import {
  exchangeCodeForAccessToken,
  getLongLivedAccessToken,
  ensureLongLivedAccessToken,
  fetchActualWhatsAppAccountData,
  subscribeWabaToApp,
} from "@/lib/meta/client";
import { parseMetaError } from "@/lib/meta/profile";
import { upsertBusinessCredentials } from "@/lib/db/queries/business-credentials";

export const dynamic = "force-dynamic";

/**
 * GET /api/whatsapp/callback
 * Handles redirect from Facebook OAuth dialog.
 */
export async function GET(request: NextRequest) {
  const searchParams = request.nextUrl?.searchParams ?? new URL(request.url, "http://localhost").searchParams;
  const code = searchParams.get("code");
  const state = searchParams.get("state");
  const error = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");
  const baseUrl = getAppUrl();

  // 1. Check for OAuth errors from Facebook
  if (error) {
    console.error("[Facebook OAuth Callback Error]:", error, errorDescription);
    const dashboardUrl = new URL("/dashboard", baseUrl);
    const rawError = errorDescription || error;
    let userMsg = rawError;
    if (rawError.includes("3441069") || rawError.includes("3441070") || (rawError.toLowerCase().includes("already registered") && rawError.toLowerCase().includes("whatsapp"))) {
      userMsg = "This phone number is currently active on personal WhatsApp or the WhatsApp Business mobile app. Please delete the account from your WhatsApp mobile app (Settings -> Account -> Delete Account) before connecting.";
    }
    dashboardUrl.searchParams.set("error", userMsg);
    return NextResponse.redirect(dashboardUrl);
  }

  if (!code || !state) {
    const dashboardUrl = new URL("/", baseUrl);
    dashboardUrl.searchParams.set(
      "error",
      "Missing authorization code or state parameter."
    );
    return NextResponse.redirect(dashboardUrl);
  }

  // 2. Validate state token (CSRF defense)
  const storedState = request.cookies.get("fb_oauth_state")?.value;
  const statePayload = parseOAuthState(state);

  if (!statePayload) {
    console.error(
      "[Facebook OAuth Callback Error] Expired or invalid state token."
    );
    const dashboardUrl = new URL("/", baseUrl);
    dashboardUrl.searchParams.set(
      "error",
      "OAuth session expired. Please try connecting again."
    );
    return NextResponse.redirect(dashboardUrl);
  }

  if (storedState && storedState !== state) {
    console.error("[Facebook OAuth Callback Error] State token mismatch.");
    const dashboardUrl = new URL("/", baseUrl);
    dashboardUrl.searchParams.set(
      "error",
      "Invalid OAuth state. CSRF check failed."
    );
    return NextResponse.redirect(dashboardUrl);
  }

  const userId = statePayload.userId;

  try {
    // 3. Exchange authorization code for access token
    const tokenData = await exchangeCodeForAccessToken(code);

    // 4. Upgrade to verified long-lived / permanent access token (~60 days or permanent, Zero Fallback)
    const longLivedTokenData = await ensureLongLivedAccessToken(
      tokenData.access_token
    );
    const accessToken = longLivedTokenData.accessToken;

    // 5. Fetch actual WABA ID, Phone Number ID, and Message Limit from Meta Graph API
    const actualData = await fetchActualWhatsAppAccountData(accessToken);

    console.log(`[OAuth Callback]: WhatsApp connected for user ${userId} (WABA: ${actualData.wabaId})`);

    // 6. Save or update actual business credentials in database
    await upsertBusinessCredentials({
      userId,
      wabaId: actualData.wabaId,
      phoneNumberId: actualData.phoneNumberId,
      accessToken,
      isCartEnabled: false,
      isCatalogVisible: false,
      messageLimitByMeta: actualData.messageLimitByMeta,
    });

    // 6b. Automatically subscribe WABA to receive Webhooks in this App (CRITICAL FOR LIVE WEBHOOKS)
    try {
      const subResult = await subscribeWabaToApp(actualData.wabaId, accessToken);
      if (!subResult.success) {
        console.warn(`[OAuth Callback]: Failed to auto-subscribe WABA ${actualData.wabaId}:`, subResult.error);
      }
    } catch (subErr) {
      console.warn("[OAuth Callback]: Could not auto-subscribe WABA to webhooks:", subErr);
    }

    // 7. Clear the state cookie and redirect to profile to select ad account
    const profileUrl = new URL("/profile", baseUrl);
    profileUrl.searchParams.set("status", "connected");
    profileUrl.searchParams.set("select_ad_account", "true");

    const response = NextResponse.redirect(profileUrl);
    response.cookies.delete("fb_oauth_state");
    return response;
  } catch (err) {
    console.error("[Facebook OAuth Token Exchange Error]:", err);
    const parsed = parseMetaError(err);
    const dashboardUrl = new URL("/dashboard", baseUrl);
    dashboardUrl.searchParams.set(
      "error",
      parsed.isPhoneCollision
        ? parsed.userMessage
        : err instanceof Error
        ? err.message
        : "Failed to link WhatsApp Business account."
    );
    return NextResponse.redirect(dashboardUrl);
  }
}
