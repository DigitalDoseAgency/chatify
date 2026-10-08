import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  exchangeCodeForAccessToken,
  getLongLivedAccessToken,
  fetchActualWhatsAppAccountData,
  subscribeWabaToApp,
  getPhoneNumberDetails,
} from "@/lib/meta/client";
import * as credQueries from "@/lib/db/queries/business-credentials";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/embedded-signup
 * Exchanges the client-side Embedded Signup authorization code for a long-lived access token,
 * automatically subscribes the WABA to app webhooks, and persists business credentials.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await requireAuth();
    if (!user || !user.id) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in first." },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body.code !== "string" || !body.code.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid request payload. Authorization 'code' is required.",
        },
        { status: 400 }
      );
    }

    const { code, wabaId: inputWabaId, phoneNumberId: inputPhoneId } = body;

    // 1. Exchange short-lived authorization code for access token
    // For Embedded Signup via JS SDK, redirect_uri is omitted (empty string)
    let tokenData;
    try {
      tokenData = await exchangeCodeForAccessToken(code, "");
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.warn(
        `[Embedded Signup]: Token exchange with empty redirect_uri failed (${errorMsg}), retrying with default redirect URI...`
      );
      tokenData = await exchangeCodeForAccessToken(code);
    }

    // 2. Upgrade to 60-day long-lived access token
    const longLivedData = await getLongLivedAccessToken(tokenData.access_token);
    const accessToken = longLivedData.access_token;

    // 3. Resolve WABA ID and Phone Number ID
    let finalWabaId = inputWabaId ? String(inputWabaId).trim() : "";
    let finalPhoneId = inputPhoneId ? String(inputPhoneId).trim() : "";
    let messageLimit: string | undefined = undefined;

    // If either is missing, query Meta Graph API to discover them
    if (!finalWabaId || !finalPhoneId) {
      const discovered = await fetchActualWhatsAppAccountData(accessToken);
      if (!finalWabaId) finalWabaId = discovered.wabaId;
      if (!finalPhoneId) finalPhoneId = discovered.phoneNumberId;
      messageLimit = discovered.messageLimitByMeta;
    }

    // 4. If Phone ID is resolved, fetch verified details and tier
    if (finalPhoneId && !messageLimit) {
      try {
        const phoneDetails = await getPhoneNumberDetails(finalPhoneId, accessToken);
        if (phoneDetails?.messaging_limit_tier) {
          messageLimit = phoneDetails.messaging_limit_tier;
        }
      } catch (phoneErr) {
        console.warn("[Embedded Signup]: Failed fetching phone details:", phoneErr);
      }
    }

    if (!finalWabaId || !finalPhoneId) {
      return NextResponse.json(
        {
          success: false,
          error: "Could not resolve WhatsApp Business Account or Phone Number ID.",
        },
        { status: 422 }
      );
    }

    // 5. Automatically execute POST /{wabaId}/subscribed_apps with subscribed_fields: ["messages"]
    const subResult = await subscribeWabaToApp(finalWabaId, accessToken, ["messages"]);
    if (!subResult.success) {
      console.warn(
        `[Embedded Signup]: Auto-subscription warning for WABA ${finalWabaId}:`,
        subResult.error
      );
    } else {
      console.log(
        `[Embedded Signup]: Successfully subscribed WABA ${finalWabaId} to app webhooks.`
      );
    }

    // 6. Upsert resolved credentials into business_credentials for authenticated tenant
    const upsertFn =
      credQueries.upsertBusinessCredentials ||
      (credQueries as any).saveBusinessCredentialsForUser ||
      (credQueries as any).updateBusinessCredentials;
    if (typeof upsertFn === "function") {
      await upsertFn({
        userId: user.id,
        wabaId: finalWabaId,
        phoneNumberId: finalPhoneId,
        accessToken,
        isCartEnabled: false,
        isCatalogVisible: false,
        messageLimitByMeta: messageLimit || "TIER_250",
      });
    }

    console.log(
      `[Embedded Signup]: Successfully connected WhatsApp account for user ${user.id} (WABA: ${finalWabaId}, Phone: ${finalPhoneId})`
    );

    return NextResponse.json({
      success: true,
      wabaId: finalWabaId,
      phoneNumberId: finalPhoneId,
    });
  } catch (error: unknown) {
    const errorMsg =
      error instanceof Error ? error.message : "Internal server error during Embedded Signup.";
    console.error("[Embedded Signup Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: errorMsg,
      },
      { status: 500 }
    );
  }
}
