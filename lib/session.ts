import crypto from "crypto";
import { cookies } from "next/headers";
import { type SessionUser } from "./auth";

export const DEFAULT_DEV_SESSION_SECRET =
  "whatsapp-portal-hmac-sha256-production-secret-2026-secure-key";

let hasWarnedDevSecret = false;

/**
 * Resolves the secret key used to sign session cookies.
 * Uses SESSION_SECRET or AUTH_SECRET when configured.
 * If omitted in production or development, falls back safely to DEFAULT_DEV_SESSION_SECRET
 * with an informative warning so that authentication and cookies remain operational.
 */
export function getSessionSecret(): string {
  const configured = (process.env.SESSION_SECRET || process.env.AUTH_SECRET || "").trim();

  if (configured && configured !== DEFAULT_DEV_SESSION_SECRET) {
    return configured;
  }

  if (!hasWarnedDevSecret) {
    if (process.env.NODE_ENV === "production") {
      console.warn(
        "[Security Warning]: SESSION_SECRET is not configured or using default fallback in production. " +
        "Using fallback secret so cookies and login remain operational. " +
        "Set a strong 32-byte SESSION_SECRET in your production environment variables for maximum security."
      );
    } else {
      console.warn(
        "[Security Warning]: Using fallback SESSION_SECRET for local development. Set a strong SESSION_SECRET in .env.local before deploying."
      );
    }
    hasWarnedDevSecret = true;
  }

  return DEFAULT_DEV_SESSION_SECRET;
}

/**
 * Dynamically determines whether the current connection is secure (HTTPS).
 * Ensures cookies are accepted by browsers in both localhost (HTTP) and production
 * (HTTPS or HTTP staging/reverse-proxy setups).
 */
export async function isSecureConnection(): Promise<boolean> {
  // 1. In development, cookies should not be marked Secure unless explicitly on HTTPS
  if (process.env.NODE_ENV !== "production") {
    return false;
  }

  // 2. Check incoming request headers in production
  try {
    const { headers } = await import("next/headers");
    const reqHeaders = await headers();
    const proto = reqHeaders.get("x-forwarded-proto");
    const origin = reqHeaders.get("origin") || reqHeaders.get("referer") || "";
    const host = reqHeaders.get("host") || "";

    // If explicitly plain HTTP or running on local/internal IP over HTTP in production
    if (
      proto === "http" ||
      origin.startsWith("http://") ||
      host.startsWith("localhost:") ||
      host.startsWith("127.0.0.1:")
    ) {
      return false;
    }

    // If explicitly HTTPS (live domain, Cloudflare, ngrok https, etc.)
    if (proto === "https" || origin.startsWith("https://")) {
      return true;
    }
  } catch {
    // Outside request scope
  }

  // 3. Fallback based on NEXT_PUBLIC_APP_URL
  const appUrl = (process.env.NEXT_PUBLIC_APP_URL || "").trim().toLowerCase();
  if (appUrl.startsWith("http://")) {
    return false;
  }

  return true;
}

export interface SessionPayload {
  id: string;
  username: string;
  email: string;
  role: string;
  tenantUserId?: string;
  adminRole?: "super_admin" | "admin";
  adminPermissions?: string[];
  mustChangePassword?: boolean;
  iat: number; // Unix timestamp in seconds
  exp: number; // Unix timestamp in seconds
}

export interface TokenVerificationResult {
  status: "valid" | "expired" | "invalid";
  user?: SessionUser;
  exp?: number;
}

/**
 * Exactly 30 minutes of inactivity timeout.
 * 30 minutes = 1800 seconds.
 */
export const SESSION_INACTIVITY_MAX_AGE = 30 * 60; // 30 minutes (1800 seconds)

export const ADMIN_SESSION_MAX_AGE = SESSION_INACTIVITY_MAX_AGE;
export const AGENT_SESSION_MAX_AGE = SESSION_INACTIVITY_MAX_AGE;
export const USER_SESSION_MAX_AGE = SESSION_INACTIVITY_MAX_AGE;

/**
 * Base64URL encode string
 */
function base64UrlEncode(input: string): string {
  return Buffer.from(input, "utf8").toString("base64url");
}

/**
 * Base64URL decode string
 */
function base64UrlDecode(input: string): string {
  return Buffer.from(input, "base64url").toString("utf8");
}

/**
 * Create HMAC-SHA256 signature for payload
 */
function generateSignature(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadB64)
    .digest("base64url");
}

/**
 * Cryptographically sign a user session and return a tamper-proof token: <payloadB64>.<signature>
 */
export function createSessionToken(
  user: SessionUser,
  maxAgeSeconds: number = SESSION_INACTIVITY_MAX_AGE
): string {
  const duration = maxAgeSeconds;
  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    tenantUserId: user.tenantUserId,
    adminRole: user.adminRole,
    adminPermissions: user.adminPermissions,
    mustChangePassword: user.mustChangePassword,
    iat: now,
    exp: now + duration,
  };

  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const signature = generateSignature(payloadB64);

  return `${payloadB64}.${signature}`;
}

/**
 * Inspect a session token and distinguish between valid, expired, and invalid states.
 */
export function inspectSessionToken(token: string): TokenVerificationResult {
  if (!token || typeof token !== "string") {
    return { status: "invalid" };
  }

  // Token must follow: <payloadB64>.<signature>
  const parts = token.split(".");
  if (parts.length !== 2) {
    return { status: "invalid" };
  }

  const [payloadB64, providedSignature] = parts;
  if (!payloadB64 || !providedSignature) {
    return { status: "invalid" };
  }

  // Constant-time signature verification to prevent timing attacks
  const expectedSignature = generateSignature(payloadB64);
  const providedBuf = Buffer.from(providedSignature);
  const expectedBuf = Buffer.from(expectedSignature);

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return { status: "invalid" };
  }

  try {
    const rawJson = base64UrlDecode(payloadB64);
    const payload = JSON.parse(rawJson) as SessionPayload;

    if (!payload.id || !payload.username || !payload.role) {
      return { status: "invalid" };
    }

    const user: SessionUser = {
      id: payload.id,
      username: payload.username,
      email: payload.email,
      role: payload.role,
      tenantUserId: payload.tenantUserId,
      adminRole: payload.adminRole,
      adminPermissions: payload.adminPermissions,
      mustChangePassword: payload.mustChangePassword,
    };

    // Check expiration (30 minutes of inactivity)
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && now > payload.exp) {
      return {
        status: "expired",
        user,
        exp: payload.exp,
      };
    }

    return {
      status: "valid",
      user,
      exp: payload.exp,
    };
  } catch {
    return { status: "invalid" };
  }
}

/**
 * Verify and decode a session token.
 * Returns the verified SessionUser or null if invalid, expired, or tampered with.
 */
export function verifySessionToken(token: string): SessionUser | null {
  const result = inspectSessionToken(token);
  return result.status === "valid" && result.user ? result.user : null;
}

/**
 * Get standardized cookie options for session management.
 * When maxAge is omitted, browsers treat the cookie as a session cookie,
 * which is automatically destroyed when the browser is closed.
 */
export async function getSessionCookieOptions(maxAge?: number) {
  const secure = await isSecureConnection();

  const options: {
    name: string;
    httpOnly: boolean;
    secure: boolean;
    path: string;
    sameSite: "lax";
    maxAge?: number;
  } = {
    name: "portal_session",
    httpOnly: true,
    secure,
    path: "/",
    sameSite: "lax" as const,
  };

  if (typeof maxAge === "number") {
    options.maxAge = maxAge;
  }

  return options;
}

/**
 * Set an authenticated, cryptographically signed session cookie in Next.js.
 * Configured as a session cookie so it is cleaned up when the browser is closed,
 * with token payload expiring after exactly 30 minutes of inactivity.
 */
export async function setSessionCookie(user: SessionUser): Promise<void> {
  const token = createSessionToken(user, SESSION_INACTIVITY_MAX_AGE);
  const cookieOptions = await getSessionCookieOptions();

  const cookieStore = await cookies();
  // Main secure httpOnly session cookie
  cookieStore.set({
    ...cookieOptions,
    value: token,
  });

  // Client-readable companion cookie so client can immediately know active session state
  // and browser cleans it up on browser close
  cookieStore.set({
    name: "session_active",
    value: "1",
    httpOnly: false,
    secure: cookieOptions.secure,
    path: "/",
    sameSite: "lax",
  });
}

/**
 * Clear the session cookie and companion markers.
 */
export async function clearSessionCookie(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete("portal_session");
    cookieStore.delete("session_active");

    // Also explicitly overwrite with maxAge: 0 to ensure immediate browser removal across all client engines
    cookieStore.set({
      name: "portal_session",
      value: "",
      httpOnly: true,
      path: "/",
      maxAge: 0,
      sameSite: "lax",
    });
    cookieStore.set({
      name: "session_active",
      value: "",
      httpOnly: false,
      path: "/",
      maxAge: 0,
      sameSite: "lax",
    });
  } catch (err) {
    console.warn("[clearSessionCookie] Cookie delete failed:", err);
  }
}

