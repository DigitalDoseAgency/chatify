import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

export async function proxy(request: NextRequest) {
  // Check if this is a Meta WhatsApp Webhook handshake or event
  const isMetaWebhook =
    request.nextUrl.pathname.startsWith("/api/whatsapp/webhook") ||
    request.nextUrl.searchParams.has("hub.challenge") ||
    request.nextUrl.searchParams.get("hub.mode") === "subscribe" ||
    request.headers.has("x-hub-signature-256");

  if (isMetaWebhook) {
    // If the request has a trailing slash or was sent to root / another path, rewrite to /api/whatsapp/webhook
    if (request.nextUrl.pathname !== "/api/whatsapp/webhook") {
      const url = request.nextUrl.clone();
      url.pathname = "/api/whatsapp/webhook";
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }

  // Real-time socket endpoints must never be blocked or delayed by auth session checks
  if (request.nextUrl.pathname.startsWith("/api/socket")) {
    return NextResponse.next();
  }

  // API endpoints pass through directly without blocking on external auth checks
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  // Rewrite /user and /user/* routes to root dashboard routes (e.g., /user -> /, /user/campaigns -> /campaigns)
  if (request.nextUrl.pathname === "/user" || request.nextUrl.pathname.startsWith("/user/")) {
    const url = request.nextUrl.clone();
    url.pathname = request.nextUrl.pathname === "/user"
      ? "/dashboard"
      : request.nextUrl.pathname.replace(/^\/user/, "");
    const sessionRes = await updateSession(request);
    const rewriteRes = NextResponse.rewrite(url, {
      request,
      headers: sessionRes.headers,
    });
    // Copy cookies set during session refresh
    sessionRes.cookies.getAll().forEach((cookie) => {
      rewriteRes.cookies.set(cookie);
    });
    return rewriteRes;
  }

  return await updateSession(request);
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - images/static files with extensions (.svg, .png, .jpg, .jpeg, .gif, .webp)
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};

