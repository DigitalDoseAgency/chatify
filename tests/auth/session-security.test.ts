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

  describe("getSessionSecret() production guard", () => {
    it("returns configured secret when SESSION_SECRET is provided", () => {
      process.env.SESSION_SECRET = "custom-test-secret-that-is-at-least-32-chars-long";
      expect(getSessionSecret()).toBe("custom-test-secret-that-is-at-least-32-chars-long");
    });

    it("throws explicit configuration error in production when SESSION_SECRET is missing", () => {
      process.env.NODE_ENV = "production";
      delete process.env.SESSION_SECRET;
      delete process.env.AUTH_SECRET;

      expect(() => getSessionSecret()).toThrow(
        /CRITICAL SECURITY MISCONFIGURATION: SESSION_SECRET must be configured/
      );
    });

    it("throws explicit configuration error in production when SESSION_SECRET equals default fallback", () => {
      process.env.NODE_ENV = "production";
      process.env.SESSION_SECRET = DEFAULT_DEV_SESSION_SECRET;

      expect(() => getSessionSecret()).toThrow(
        /CRITICAL SECURITY MISCONFIGURATION: SESSION_SECRET must be configured/
      );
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
});
