import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { generateFacebookAdsAuthUrl } from "@/lib/meta/oauth";

export const dynamic = "force-dynamic";

/**
 * GET /api/ads/auth/connect
 * Generates Facebook OAuth URL specifically for Meta Ads connection.
 * Requests strictly advertising scopes (ads_management, ads_read, pages_manage_ads, pages_read_engagement).
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      const loginUrl = new URL("/login", request.url);
      loginUrl.searchParams.set("redirect", "/ads");
      return NextResponse.redirect(loginUrl);
    }

    const searchParams =
      request.nextUrl?.searchParams ??
      new URL(request.url, "http://localhost").searchParams;
    const format = searchParams.get("format");
    const redirectUri = searchParams.get("redirect_uri") || undefined;

    const { authUrl, stateToken } = generateFacebookAdsAuthUrl(
      user.id,
      redirectUri,
    );

    const isJsonRequested =
      format === "json" ||
      request.headers.get("accept")?.includes("application/json");

    if (isJsonRequested) {
      const response = NextResponse.json({
        success: true,
        authUrl,
        state: stateToken,
      });

      response.cookies.set("fb_ads_oauth_state", stateToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 15 * 60, // 15 minutes
        path: "/",
      });

      return response;
    }

    const response = NextResponse.redirect(authUrl);
    response.cookies.set("fb_ads_oauth_state", stateToken, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 15 * 60, // 15 minutes
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("[Meta Ads Auth Connect Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Internal Server Error",
      },
      { status: 500 },
    );
  }
}
