import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  reconnectBusinessCredentials,
} from "@/lib/db/queries/business-credentials";
import {
  debugAccessToken,
  getPhoneNumberDetails,
  subscribeWabaToApp,
} from "@/lib/meta/client";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/reconnect
 * Restores a previously disconnected WhatsApp Business Account connection.
 * 
 * Flow:
 * 1. Checks if the logged-in customer has a saved WhatsApp account (WABA ID + Phone Number ID).
 * 2. If existing authorization (access token) is still valid in Meta Graph API,
 *    restores connection immediately without launching Embedded Signup or registering numbers.
 * 3. If authorization expired or permissions were revoked, signals the client to launch
 *    Meta Embedded Signup / re-authorization with prefill context.
 * 4. If account or phone number is no longer accessible on Meta, returns actionable error.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    if (user.role === "agent") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Business access required." },
        { status: 403 }
      );
    }

    // Subscription Plan Gate: Reconnecting WhatsApp requires an active plan
    const { getUserSubscriptionStatus } = await import("@/lib/billing/subscription-service");
    const subStatus = await getUserSubscriptionStatus(user.id);
    if (!subStatus.hasActiveSubscription) {
      return NextResponse.json(
        {
          success: false,
          requirePlan: true,
          error: subStatus.isTrialExpired
            ? "Your free trial has ended. Please subscribe to a plan to reconnect WhatsApp."
            : "A subscription plan is required to reconnect WhatsApp. Please select a plan first.",
        },
        { status: 403 }
      );
    }

    // 1. Fetch saved business credentials for this tenant
    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential || !credential.wabaId || !credential.phoneNumberId) {
      return NextResponse.json({
        success: false,
        requireFreshConnect: true,
        error: "No previously connected WhatsApp account found. Please connect your account.",
      });
    }

    const { wabaId, phoneNumberId, accessToken } = credential;

    // If no access token exists, fresh authorization is mandatory
    if (!accessToken || !accessToken.trim()) {
      return NextResponse.json({
        success: false,
        requireReauth: true,
        error: "Meta authorization is required. Please sign in with Meta to reconnect.",
        previousAccount: {
          wabaId,
          phoneNumberId,
          displayPhoneNumber: credential.displayPhoneNumber,
          verifiedName: credential.verifiedName,
        },
      });
    }

    // 2. Validate token health and permissions against Meta Graph API
    let isTokenValid = false;
    try {
      const debugInfo = await debugAccessToken(accessToken);
      if (debugInfo?.data?.is_valid) {
        isTokenValid = true;
      }
    } catch (tokenErr) {
      console.warn("[WhatsApp Reconnect]: Access token debug check failed:", tokenErr);
      isTokenValid = false;
    }

    if (!isTokenValid) {
      return NextResponse.json({
        success: false,
        requireReauth: true,
        error: "Your Meta authorization has expired or was revoked. Please log in with Meta to re-authorize.",
        previousAccount: {
          wabaId,
          phoneNumberId,
          displayPhoneNumber: credential.displayPhoneNumber,
          verifiedName: credential.verifiedName,
        },
      });
    }

    // 3. Verify that the saved Phone Number ID is still accessible under this token
    let phoneDetails: any = null;
    try {
      phoneDetails = await getPhoneNumberDetails(phoneNumberId, accessToken);
    } catch (phoneErr) {
      console.warn("[WhatsApp Reconnect]: Failed to query phone number details:", phoneErr);
      phoneDetails = null;
    }

    if (!phoneDetails || !phoneDetails.id) {
      return NextResponse.json({
        success: false,
        accountInaccessible: true,
        error:
          "The previously connected WhatsApp phone number is no longer accessible with your Meta account. Please ensure your Meta user has permissions in Meta Business Manager, or re-authorize to connect a new number.",
        previousAccount: {
          wabaId,
          phoneNumberId,
        },
      });
    }

    // 4. Token & Phone assets are verified and accessible! Restore connection.
    const displayPhoneNumber =
      phoneDetails.display_phone_number ||
      credential.displayPhoneNumber ||
      undefined;
    const verifiedName =
      phoneDetails.verified_name ||
      credential.verifiedName ||
      undefined;
    const messagingTier =
      phoneDetails.messaging_limit_tier ||
      credential.messageLimitByMeta ||
      undefined;

    await reconnectBusinessCredentials(user.id, {
      displayPhoneNumber,
      verifiedName,
      messageLimitByMeta: messagingTier,
    });

    // 5. Ensure WABA is subscribed to webhooks
    try {
      await subscribeWabaToApp(wabaId, accessToken, ["messages"]);
    } catch (subErr) {
      console.warn("[WhatsApp Reconnect]: Webhook subscription warning:", subErr);
    }

    try {
      revalidatePath("/");
      revalidatePath("/dashboard");
      revalidatePath("/profile");
      revalidatePath("/whatsapp/profile");
      revalidatePath("/ads");
    } catch {
      // Best-effort cache invalidation
    }

    console.log(
      `[WhatsApp Reconnect]: Successfully restored connection for tenant ${user.id} (WABA: ${wabaId}, Phone: ${phoneNumberId})`
    );

    return NextResponse.json({
      success: true,
      restored: true,
      message: "WhatsApp connection restored successfully.",
      wabaId,
      phoneNumberId,
      displayPhoneNumber,
      verifiedName,
    });
  } catch (error: unknown) {
    const errorMsg =
      error instanceof Error ? error.message : "Internal server error during WhatsApp reconnection.";
    console.error("[WhatsApp Reconnect Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: errorMsg,
      },
      { status: 500 }
    );
  }
}

