import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import {
  inspectSessionToken,
  setSessionCookie,
  clearSessionCookie,
  SESSION_INACTIVITY_MAX_AGE,
} from "@/lib/session";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

/**
 * GET /api/auth/session
 * Returns the current session authentication status, remaining time, and user info.
 */
export async function GET() {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("portal_session");

  if (!sessionCookie?.value) {
    return NextResponse.json({
      authenticated: false,
      expired: false,
    });
  }

  const inspection = inspectSessionToken(sessionCookie.value);

  if (inspection.status === "expired") {
    await clearSessionCookie();
    return NextResponse.json(
      {
        authenticated: false,
        expired: true,
        message: "Session expired. Please login again.",
      },
      { status: 401 }
    );
  }

  if (inspection.status !== "valid" || !inspection.user) {
    await clearSessionCookie();
    return NextResponse.json({
      authenticated: false,
      expired: false,
    });
  }

  const now = Math.floor(Date.now() / 1000);
  const remainingSeconds = Math.max(0, (inspection.exp || now) - now);

  return NextResponse.json({
    authenticated: true,
    user: inspection.user,
    expiresIn: remainingSeconds,
    maxAge: SESSION_INACTIVITY_MAX_AGE,
  });
}

/**
 * POST /api/auth/session
 * Refreshes / extends the session when the user performs actions in the app.
 * Extends the session token by another 30 minutes of inactivity.
 */
export async function POST(request: NextRequest) {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get("portal_session");

  if (!sessionCookie?.value) {
    return NextResponse.json(
      { success: false, authenticated: false, message: "No active session." },
      { status: 401 }
    );
  }

  const inspection = inspectSessionToken(sessionCookie.value);

  if (inspection.status === "expired") {
    await clearSessionCookie();
    return NextResponse.json(
      {
        success: false,
        authenticated: false,
        expired: true,
        message: "Session expired. Please login again.",
      },
      { status: 401 }
    );
  }

  if (inspection.status !== "valid" || !inspection.user) {
    await clearSessionCookie();
    return NextResponse.json(
      { success: false, authenticated: false, message: "Invalid session." },
      { status: 401 }
    );
  }

  // Session is active and user performed an action -> extend session by 30 minutes
  await setSessionCookie(inspection.user);

  return NextResponse.json({
    success: true,
    authenticated: true,
    user: inspection.user,
    expiresIn: SESSION_INACTIVITY_MAX_AGE,
  });
}

/**
 * DELETE /api/auth/session
 * Explicitly terminates the session and cleans up all cookies.
 */
export async function DELETE() {
  await clearSessionCookie();
  return NextResponse.json({
    success: true,
    message: "Logged out successfully.",
  });
}
