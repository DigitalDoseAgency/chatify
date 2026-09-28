import crypto from "crypto";
import { cookies } from "next/headers";
import { type SessionUser } from "./auth";

export const DEFAULT_DEV_SESSION_SECRET =
  "whatsapp-portal-hmac-sha256-production-secret-2026-secure-key";

let hasWarnedDevSecret = false;

/**
 * Resolves the secret key used to sign session cookies.
 * In production mode (NODE_ENV === 'production'), throws a fatal configuration
 * error if SESSION_SECRET or AUTH_SECRET is omitted or set to the insecure fallback.
 */
export function getSessionSecret(): string {
  const configured = (process.env.SESSION_SECRET || process.env.AUTH_SECRET || "").trim();

  if (process.env.NODE_ENV === "production") {
    if (!configured || configured === DEFAULT_DEV_SESSION_SECRET) {
      throw new Error(
        "CRITICAL SECURITY MISCONFIGURATION: SESSION_SECRET must be configured with a random secure string in production environments. Refusing to run with default or empty secret."
      );
    }
    return configured;
  }

  if (!configured || configured === DEFAULT_DEV_SESSION_SECRET) {
    if (!hasWarnedDevSecret) {
      console.warn(
        "[Security Warning]: Using insecure fallback SESSION_SECRET for local development. Set a strong SESSION_SECRET in .env.local before deploying."
      );
      hasWarnedDevSecret = true;
    }
    return DEFAULT_DEV_SESSION_SECRET;
  }

  return configured;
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

  const cookieStore = await cookies();
  cookieStore.set({
    name: "portal_session",
    value: token,
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge,
    sameSite: "lax",
  });
}

/**
 * Clear the session cookie
 */
export async function clearSessionCookie(): Promise<void> {
  try {
    const cookieStore = await cookies();
    cookieStore.delete("portal_session");
  } catch (err) {
    console.warn("[clearSessionCookie] Cookie delete failed:", err);
  }
}
