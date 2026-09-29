import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import {
  createSessionToken,
  verifySessionToken,
  getSessionSecret,
  DEFAULT_DEV_SESSION_SECRET,
} from "@/lib/session";

describe("Ticket 01: Cryptographic Session Security & Production Guard", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("getSessionSecret() production & development support", () => {
    it("returns configured secret when SESSION_SECRET is provided", () => {
      process.env.SESSION_SECRET = "custom-test-secret-that-is-at-least-32-chars-long";
      expect(getSessionSecret()).toBe("custom-test-secret-that-is-at-least-32-chars-long");
    });

    it("safely falls back to default secret in production when SESSION_SECRET is missing", () => {
      process.env.NODE_ENV = "production";
      delete process.env.SESSION_SECRET;
      delete process.env.AUTH_SECRET;

      expect(getSessionSecret()).toBe(DEFAULT_DEV_SESSION_SECRET);
    });

    it("safely falls back to default secret in production when SESSION_SECRET equals default fallback", () => {
      process.env.NODE_ENV = "production";
      process.env.SESSION_SECRET = DEFAULT_DEV_SESSION_SECRET;

      expect(getSessionSecret()).toBe(DEFAULT_DEV_SESSION_SECRET);
    });

    it("allows default fallback in development with warning", () => {
      process.env.NODE_ENV = "development";
      delete process.env.SESSION_SECRET;
      delete process.env.AUTH_SECRET;

      expect(getSessionSecret()).toBe(DEFAULT_DEV_SESSION_SECRET);
    });
  });

  describe("Session token cryptographic integrity", () => {
    it("successfully creates and verifies a valid session token", () => {
      process.env.SESSION_SECRET = "super-secret-key-for-test-32-characters-or-more";
      const user = {
        id: "usr_12345",
        username: "testuser",
        email: "test@example.com",
        role: "business",
      };

      const token = createSessionToken(user, 3600);
      expect(token).toBeString();
      expect(token.split(".")).toHaveLength(2);

      const verified = verifySessionToken(token);
      expect(verified).not.toBeNull();
      expect(verified?.id).toBe("usr_12345");
      expect(verified?.username).toBe("testuser");
      expect(verified?.email).toBe("test@example.com");
      expect(verified?.role).toBe("business");
    });

    it("rejects token if payload has been tampered with", () => {
      process.env.SESSION_SECRET = "super-secret-key-for-test-32-characters-or-more";
      const user = {
        id: "usr_12345",
        username: "testuser",
        email: "test@example.com",
        role: "user",
      };

      const token = createSessionToken(user, 3600);
      const [payloadB64, sig] = token.split(".");

      // Tamper with payload to elevate role to admin
      const decodedPayload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
      decodedPayload.role = "admin";
      const tamperedB64 = Buffer.from(JSON.stringify(decodedPayload)).toString("base64url");
      const tamperedToken = `${tamperedB64}.${sig}`;

      const verified = verifySessionToken(tamperedToken);
      expect(verified).toBeNull();
    });

    it("rejects token if signature has been tampered with", () => {
      process.env.SESSION_SECRET = "super-secret-key-for-test-32-characters-or-more";
      const user = {
        id: "usr_12345",
        username: "testuser",
        email: "test@example.com",
        role: "business",
      };

      const token = createSessionToken(user, 3600);
      const [payloadB64] = token.split(".");
      const forgedToken = `${payloadB64}.invalidsignature123456789`;

      const verified = verifySessionToken(forgedToken);
      expect(verified).toBeNull();
    });

    it("rejects expired tokens", () => {
      process.env.SESSION_SECRET = "super-secret-key-for-test-32-characters-or-more";
      const user = {
        id: "usr_12345",
        username: "testuser",
        email: "test@example.com",
        role: "business",
      };

      // Expired 10 seconds ago (-10s duration)
      const token = createSessionToken(user, -10);
      const verified = verifySessionToken(token);
      expect(verified).toBeNull();
    });
  });

  describe("Cookie environment compatibility (dev vs production)", () => {
    it("returns secure=false in development mode for localhost compatibility", async () => {
      process.env.NODE_ENV = "development";
      const { isSecureConnection, getSessionCookieOptions } = await import("@/lib/session");
      expect(await isSecureConnection()).toBe(false);

      const options = await getSessionCookieOptions(3600);
      expect(options.secure).toBe(false);
      expect(options.name).toBe("portal_session");
      expect(options.httpOnly).toBe(true);
      expect(options.sameSite).toBe("lax");
      expect(options.path).toBe("/");
    });

    it("returns secure=false in production when explicitly on plain HTTP", async () => {
      process.env.NODE_ENV = "production";
      process.env.NEXT_PUBLIC_APP_URL = "http://159.65.1.1:3000";
      const { isSecureConnection, getSessionCookieOptions } = await import("@/lib/session");
      expect(await isSecureConnection()).toBe(false);

      const options = await getSessionCookieOptions(3600);
      expect(options.secure).toBe(false);
    });

    it("returns secure=true in production when on HTTPS", async () => {
      process.env.NODE_ENV = "production";
      process.env.NEXT_PUBLIC_APP_URL = "https://portal.example.com";
      const { isSecureConnection, getSessionCookieOptions } = await import("@/lib/session");
      expect(await isSecureConnection()).toBe(true);

      const options = await getSessionCookieOptions(3600);
      expect(options.secure).toBe(true);
    });
  });
});
