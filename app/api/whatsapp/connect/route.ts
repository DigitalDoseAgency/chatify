import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { generateFacebookAuthUrl } from "@/lib/meta/oauth";

export const dynamic = "force-dynamic";

/**
 * GET /api/whatsapp/connect
 * Generates Facebook OAuth URL for WhatsApp Business onboarding and redirects the user.
 *
 * Supports:
 * - Direct browser redirection (default)
 * - JSON response when requested with ?format=json or Accept: application/json
 */
export async function GET(request: NextRequest) {
  try {
    // 1. Authenticate user from session
    const user = await getCurrentUser();
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", "/");
      return NextResponse.redirect(loginUrl);
    }

    const searchParams = request.nextUrl?.searchParams ?? new URL(request.url, "http://localhost").searchParams;
    const format = searchParams.get("format");
    const redirectUri = searchParams.get("redirect_uri") || undefined;
    const configId = searchParams.get("config_id") || undefined;
    const isEmbedded = searchParams.get("embedded") === "true";

    const isJsonRequested =
      format === "json" ||
      request.headers.get("accept")?.includes("application/json");

    // Subscription Plan Gate: WhatsApp access requires an active plan
    const { getUserSubscriptionStatus } = await import("@/lib/billing/subscription-service");
    const subStatus = await getUserSubscriptionStatus(user.id);
    if (!subStatus.hasActiveSubscription) {
      if (isJsonRequested) {
        return NextResponse.json(
          {
            success: false,
            error: subStatus.isTrialExpired
              ? "Your free trial has ended. Please subscribe to a plan to connect WhatsApp."
              : "A subscription plan is required to connect WhatsApp. Please subscribe to a plan first.",
            requirePlan: true,
            expired: subStatus.isTrialExpired,
          },
          { status: 403 }
        );
      }
      const plansUrl = new URL("/plans", request.url);
      plansUrl.searchParams.set(
        "error",
        subStatus.isTrialExpired ? "trial_expired" : "subscription_required"
      );
      if (subStatus.isTrialExpired) {
        plansUrl.searchParams.set("expired", "true");
      }
      return NextResponse.redirect(plansUrl);
    }

    // 2. Generate Facebook OAuth authorization URL with CSRF state
    const { authUrl, stateToken } = generateFacebookAuthUrl({
      userId: user.id,
      redirectUri,
      configId,
      includeEmbeddedSignup: isEmbedded,
    });

    const isSecure =
      process.env.NODE_ENV === "production" &&
      request.nextUrl.protocol === "https:" &&
      request.headers.get("x-forwarded-proto") !== "http";

    // 3. Return JSON if requested by client-side fetchers
    if (isJsonRequested) {
      const response = NextResponse.json({
        success: true,
        authUrl,
        state: stateToken,
      });

      // Store state in httpOnly cookie for validation on callback
      response.cookies.set("fb_oauth_state", stateToken, {
        httpOnly: true,
        secure: isSecure,
        sameSite: "lax",
        maxAge: 15 * 60, // 15 minutes
        path: "/",
      });

      return response;
    }

    // 4. Otherwise, redirect the user's browser directly to Facebook
    const response = NextResponse.redirect(authUrl);

    // Store state in httpOnly cookie for validation on callback
    response.cookies.set("fb_oauth_state", stateToken, {
      httpOnly: true,
      secure: isSecure,
      sameSite: "lax",
      maxAge: 15 * 60, // 15 minutes
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[Facebook Auth Connect Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
