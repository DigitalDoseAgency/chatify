import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  subscribeWabaToApp,
  getWabaSubscriptions,
  unsubscribeWabaFromApp,
  getPhoneNumberWebhookOverride,
  clearPhoneNumberWebhookOverride,
} from "@/lib/meta/client";

export const dynamic = "force-dynamic";

/**
 * GET /api/whatsapp/subscribe
 * Check whether the user's WABA is subscribed to receive webhooks in the Meta App,
 * and inspect if any phone-number-level webhook override is active.
 */
export async function GET(_req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential || !credential.wabaId || !credential.accessToken) {
      return NextResponse.json(
        {
          error: "No WhatsApp Business credentials found. Please link your WhatsApp Business account first.",
        },
        { status: 400 }
      );
    }

    const subscriptions = await getWabaSubscriptions(
      credential.wabaId,
      credential.accessToken
    );

    const isSubscribed = Boolean(
      subscriptions.success &&
        Array.isArray(subscriptions.data) &&
        subscriptions.data.length > 0
    );

    let phoneOverride: { overrideCallbackUri?: string | null; error?: string } | undefined = undefined;
    if (credential.phoneNumberId) {
      const overrideRes = await getPhoneNumberWebhookOverride(
        credential.phoneNumberId,
        credential.accessToken
      );
      phoneOverride = {
        overrideCallbackUri: overrideRes.overrideCallbackUri,
        error: overrideRes.error,
      };
    }

    let phoneStatus: {
      status?: string;
      codeVerificationStatus?: string;
      displayPhoneNumber?: string;
      error?: string;
    } | undefined = undefined;

    if (credential.phoneNumberId) {
      try {
        const { getWhatsAppPhoneDetails } = await import("@/lib/meta/profile");
        const phoneDetails = await getWhatsAppPhoneDetails(
          credential.phoneNumberId,
          credential.accessToken
        );
        phoneStatus = {
          status: phoneDetails?.status || "CONNECTED",
          codeVerificationStatus: phoneDetails?.codeVerificationStatus || undefined,
          displayPhoneNumber: phoneDetails?.displayPhoneNumber || undefined,
        };
      } catch (phoneErr: any) {
        phoneStatus = {
          status: "UNKNOWN",
          error: phoneErr?.message || "Could not query phone details",
        };
      }
    }

    const appMode = process.env.NODE_ENV === "production" ? "live" : "development";
    const appModeAdvisory =
      appMode === "development"
        ? "Meta App is in Development Mode. Only registered Meta App Roles (Admin/Dev/Tester) and Test Numbers will trigger webhooks. Live external customers are blocked by Meta until switched to Live Mode."
        : "Meta App is in Live Mode. Real customer messages will trigger webhooks.";

    return NextResponse.json({
      success: true,
      wabaId: credential.wabaId,
      phoneNumberId: credential.phoneNumberId,
      isSubscribed,
      phoneOverride,
      phoneStatus,
      appMode,
      appModeAdvisory,
      subscriptions: subscriptions.data || [],
      error: subscriptions.error,
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to query WABA subscriptions";
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}

/**
 * POST /api/whatsapp/subscribe
 * Explicitly subscribe/unsubscribe the WABA, or clear phone number webhook overrides.
 * Body: { action?: "subscribe" | "unsubscribe" | "clear_overrides" }
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential || !credential.wabaId || !credential.accessToken) {
      return NextResponse.json(
        {
          error: "No WhatsApp Business credentials found. Please link your account first.",
        },
        { status: 400 }
      );
    }

    let action = "subscribe";
    try {
      const body = await req.json();
      if (body?.action) {
        action = body.action;
      }
    } catch {
      // Default to subscribe if no body passed
    }

    if (action === "unsubscribe") {
      const result = await unsubscribeWabaFromApp(
        credential.wabaId,
        credential.accessToken
      );
      return NextResponse.json(result);
    }

    if (action === "clear_overrides") {
      const phoneClear = credential.phoneNumberId
        ? await clearPhoneNumberWebhookOverride(
            credential.phoneNumberId,
            credential.accessToken
          )
        : { success: true };

      const subRes = await subscribeWabaToApp(
        credential.wabaId,
        credential.accessToken
      );

      return NextResponse.json({
        success: Boolean(phoneClear.success && subRes.success),
        phoneOverrideCleared: phoneClear.success,
        wabaSubscribed: subRes.success,
        error: phoneClear.error || subRes.error,
      });
    }

    const result = await subscribeWabaToApp(
      credential.wabaId,
      credential.accessToken
    );

    return NextResponse.json(result);
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to update WABA subscription";
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}
