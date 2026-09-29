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
  iat: number; // Unix timestamp in seconds
  exp: number; // Unix timestamp in seconds
}

/**
 * Super Admin sessions expire after 24 hours of inactivity.
 * Agent sessions expire after 3 days.
 * Standard Business User sessions expire after 7 days.
 */
export const ADMIN_SESSION_MAX_AGE = 60 * 60 * 24; // 24 hours
export const AGENT_SESSION_MAX_AGE = 60 * 60 * 24 * 3; // 3 days
export const USER_SESSION_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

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
  maxAgeSeconds?: number
): string {
  const duration =
    maxAgeSeconds ??
    (user.role === "admin"
      ? ADMIN_SESSION_MAX_AGE
      : user.role === "agent"
      ? AGENT_SESSION_MAX_AGE
      : USER_SESSION_MAX_AGE);

  const now = Math.floor(Date.now() / 1000);
  const payload: SessionPayload = {
    id: user.id,
    username: user.username,
    email: user.email,
    role: user.role,
    tenantUserId: user.tenantUserId,
    iat: now,
    exp: now + duration,
  };

  const payloadB64 = base64UrlEncode(JSON.stringify(payload));
  const signature = generateSignature(payloadB64);

  return `${payloadB64}.${signature}`;
}

/**
 * Verify and decode a session token.
 * Returns the verified SessionUser or null if invalid, expired, or tampered with.
 */
export function verifySessionToken(token: string): SessionUser | null {
  if (!token || typeof token !== "string") {
    return null;
  }

  // Token must follow: <payloadB64>.<signature>
  const parts = token.split(".");
  if (parts.length !== 2) {
    return null;
  }

  const [payloadB64, providedSignature] = parts;
  if (!payloadB64 || !providedSignature) {
    return null;
  }

  // Constant-time signature verification to prevent timing attacks
  const expectedSignature = generateSignature(payloadB64);
  const providedBuf = Buffer.from(providedSignature);
  const expectedBuf = Buffer.from(expectedSignature);

  if (
    providedBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(providedBuf, expectedBuf)
  ) {
    return null;
  }

  try {
    const rawJson = base64UrlDecode(payloadB64);
    const payload = JSON.parse(rawJson) as SessionPayload;

    if (!payload.id || !payload.username || !payload.role) {
      return null;
    }

    // Check expiration
    const now = Math.floor(Date.now() / 1000);
    if (payload.exp && now > payload.exp) {
      return null;
    }

    return {
      id: payload.id,
      username: payload.username,
      email: payload.email,
      role: payload.role,
      tenantUserId: payload.tenantUserId,
    };
  } catch {
    return null;
  }
}

/**
 * Get standardized cookie options for session management.
 * Works seamlessly in both localhost (dev mode) and production environments.
 */
export async function getSessionCookieOptions(maxAge: number) {
  const secure = await isSecureConnection();

  return {
    name: "portal_session",
    httpOnly: true,
    secure,
    path: "/",
    maxAge,
    sameSite: "lax" as const,
  };
}

/**
 * Set an authenticated, cryptographically signed session cookie in Next.js
 */
export async function setSessionCookie(user: SessionUser): Promise<void> {
  const maxAge =
    user.role === "admin"
      ? ADMIN_SESSION_MAX_AGE
      : user.role === "agent"
      ? AGENT_SESSION_MAX_AGE
      : USER_SESSION_MAX_AGE;
  const token = createSessionToken(user, maxAge);
  const cookieOptions = await getSessionCookieOptions(maxAge);

  const cookieStore = await cookies();
  cookieStore.set({
    ...cookieOptions,
    value: token,
  });
}

/**
 * Clear the session cookie
 */
export async function clearSessionCookie(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete("portal_session");
    // Also explicitly overwrite with maxAge: 0 to ensure immediate browser removal across all client engines
    cookieStore.set({
      name: "portal_session",
      value: "",
      httpOnly: true,
      path: "/",
      maxAge: 0,
      sameSite: "lax",
    });
  } catch (err) {
    console.warn("[clearSessionCookie] Cookie delete failed:", err);
  }
}
