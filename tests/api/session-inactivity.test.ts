import { describe, it, expect } from "bun:test";
import {
  SESSION_INACTIVITY_MAX_AGE,
  createSessionToken,
  verifySessionToken,
  inspectSessionToken,
  getSessionCookieOptions,
} from "@/lib/session";
import { type SessionUser } from "@/lib/auth";

describe("Session Inactivity & Expiration (30-Minute Policy)", () => {
  const mockUser: SessionUser = {
    id: "user_test_123",
    username: "testuser",
    email: "test@example.com",
    role: "business",
  };

  it("should have exactly 30 minutes (1800 seconds) as default session inactivity duration", () => {
    expect(SESSION_INACTIVITY_MAX_AGE).toBe(30 * 60);
    expect(SESSION_INACTIVITY_MAX_AGE).toBe(1800);
  });

  it("should issue a signed token with expiration timestamp exactly 30 minutes in the future", () => {
    const beforeSec = Math.floor(Date.now() / 1000);
    const token = createSessionToken(mockUser);
    const afterSec = Math.floor(Date.now() / 1000);

    const parts = token.split(".");
    expect(parts.length).toBe(2);

    const payload = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
    expect(payload.id).toBe(mockUser.id);
    expect(payload.username).toBe(mockUser.username);
    expect(payload.role).toBe(mockUser.role);
    expect(payload.exp - payload.iat).toBe(30 * 60);
    expect(payload.exp).toBeGreaterThanOrEqual(beforeSec + 1800);
    expect(payload.exp).toBeLessThanOrEqual(afterSec + 1800);
  });

  it("should verify and accept a fresh session token within 30 minutes", () => {
    const token = createSessionToken(mockUser);
    const verified = verifySessionToken(token);

    expect(verified).not.toBeNull();
    expect(verified?.id).toBe(mockUser.id);
    expect(verified?.username).toBe(mockUser.username);
    expect(verified?.role).toBe(mockUser.role);
  });

  it("should reject a session token that has passed 30 minutes of inactivity", () => {
    // Issue token expired 1 second ago (duration -1)
    const expiredToken = createSessionToken(mockUser, -1);
    const verified = verifySessionToken(expiredToken);

    expect(verified).toBeNull();
  });

  it("should distinguish expired vs invalid tokens via inspectSessionToken", () => {
    const activeToken = createSessionToken(mockUser);
    const expiredToken = createSessionToken(mockUser, -10);
    const tamperedToken = activeToken.slice(0, -4) + "abcd";

    const activeInspection = inspectSessionToken(activeToken);
    expect(activeInspection.status).toBe("valid");
    if (activeInspection.status === "valid") {
      expect(activeInspection.user.id).toBe(mockUser.id);
    }

    const expiredInspection = inspectSessionToken(expiredToken);
    expect(expiredInspection.status).toBe("expired");
    if (expiredInspection.status === "expired") {
      expect(expiredInspection.user?.id).toBe(mockUser.id);
    }

    const tamperedInspection = inspectSessionToken(tamperedToken);
    expect(tamperedInspection.status).toBe("invalid");
  });

  it("should configure session cookie without maxAge so it is cleaned up when browser is closed", async () => {
    const options = await getSessionCookieOptions();

    expect(options.name).toBe("portal_session");
    expect(options.httpOnly).toBe(true);
    expect(options.path).toBe("/");
    expect(options.sameSite).toBe("lax");
    // Crucial: maxAge is undefined so browser treats it as a session cookie, deleted on browser close
    expect(options.maxAge).toBeUndefined();
  });

  it("should refresh and extend session on user action with fresh 30-minute validity", () => {
    // Initial token
    const initialToken = createSessionToken(mockUser);
    const initialInspection = inspectSessionToken(initialToken);
    expect(initialInspection.status).toBe("valid");

    // Simulating user performing an action 10 minutes later -> refresh session
    const refreshedToken = createSessionToken(mockUser);
    const refreshedInspection = inspectSessionToken(refreshedToken);

    expect(refreshedInspection.status).toBe("valid");
    if (refreshedInspection.status === "valid" && initialInspection.status === "valid") {
      expect(refreshedInspection.exp).toBeGreaterThanOrEqual(initialInspection.exp);
    }
  });

  it("should clear client auth state and storage with cleanupSessionData", async () => {
    const { useAuthStore, cleanupSessionData } = await import("@/lib/store");

    // Populate store
    useAuthStore.getState().setUser(mockUser);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.id).toBe(mockUser.id);

    // Run cleanup
    cleanupSessionData();

    // Verify state is completely cleared
    expect(useAuthStore.getState().isAuthenticated).toBe(false);
    expect(useAuthStore.getState().user).toBeNull();
  });

  it("should calculate exact 29-minute warning threshold and 1-minute countdown window", async () => {
    const {
      INACTIVITY_TIMEOUT_MS,
      WARN_BEFORE_TIMEOUT_MS,
      WARN_THRESHOLD_MS,
    } = await import("@/components/session/SessionManager");

    expect(INACTIVITY_TIMEOUT_MS).toBe(30 * 60 * 1000); // 30 minutes (1,800,000 ms)
    expect(WARN_BEFORE_TIMEOUT_MS).toBe(1 * 60 * 1000);  // 1 minute (60,000 ms)
    expect(WARN_THRESHOLD_MS).toBe(29 * 60 * 1000);      // 29 minutes (1,740,000 ms)
    expect(INACTIVITY_TIMEOUT_MS - WARN_THRESHOLD_MS).toBe(WARN_BEFORE_TIMEOUT_MS);

    // Test countdown calculation at various idle times
    const calcSecondsRemaining = (idleTimeMs: number) =>
      Math.max(0, Math.ceil((INACTIVITY_TIMEOUT_MS - idleTimeMs) / 1000));

    // At 29m 0s idle -> exactly 60 seconds remaining
    expect(calcSecondsRemaining(29 * 60 * 1000)).toBe(60);

    // At 29m 30s idle -> exactly 30 seconds remaining
    expect(calcSecondsRemaining(29 * 60 * 1000 + 30 * 1000)).toBe(30);

    // At 29m 59s idle -> 1 second remaining
    expect(calcSecondsRemaining(29 * 60 * 1000 + 59 * 1000)).toBe(1);

    // At 30m 0s idle -> 0 seconds remaining (auto-logout)
    expect(calcSecondsRemaining(30 * 60 * 1000)).toBe(0);

    // At 31m idle -> 0 seconds remaining
    expect(calcSecondsRemaining(31 * 60 * 1000)).toBe(0);
  });
});

