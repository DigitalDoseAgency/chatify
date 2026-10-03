import { describe, it, expect } from "bun:test";
import {
  generateFacebookAdsAuthUrl,
  generateOAuthState,
  parseOAuthState,
  ADS_SCOPES,
} from "@/lib/meta/oauth";

describe("Meta Ads Dedicated OAuth Flow (Unit & Integration Tests)", () => {
  it("constructs valid Meta Ads OAuth URL with dedicated scopes and callback", () => {
    const userId = "test-user-uuid-999";
    const { authUrl, stateToken } = generateFacebookAdsAuthUrl(userId);

    const parsed = new URL(authUrl);
    expect(parsed.origin).toBe("https://www.facebook.com");
    expect(parsed.pathname).toContain("/dialog/oauth");

    // Scopes strictly ads
    const scope = parsed.searchParams.get("scope");
    expect(scope).toBeTruthy();
    expect(scope).toContain("ads_management");
    expect(scope).toContain("ads_read");
    expect(scope).toContain("pages_manage_ads");
    expect(scope).toContain("pages_read_engagement");
    expect(scope).not.toContain("whatsapp_business_messaging");

    // Redirect points to /api/ads/auth/callback
    const redirectUri = parsed.searchParams.get("redirect_uri");
    expect(redirectUri).toContain("/api/ads/auth/callback");

    // No embedded signup extras
    expect(parsed.searchParams.has("extras")).toBe(false);

    // CSRF state
    expect(parsed.searchParams.get("state")).toBe(stateToken);
  });

  it("generates and parses CSRF state correctly", () => {
    const userId = "user-abc-123";
    const { stateToken, statePayload } = generateOAuthState(userId);

    expect(statePayload.userId).toBe(userId);
    expect(statePayload.nonce).toBeDefined();
    expect(statePayload.timestamp).toBeGreaterThan(0);

    const parsed = parseOAuthState(stateToken);
    expect(parsed).not.toBeNull();
    expect(parsed?.userId).toBe(userId);
    expect(parsed?.nonce).toBe(statePayload.nonce);
  });

  it("rejects tampered or malformed state tokens", () => {
    expect(parseOAuthState("not-valid-base64-json")).toBeNull();
    expect(parseOAuthState("")).toBeNull();

    // Valid base64 but missing fields
    const invalidJson = Buffer.from(JSON.stringify({ userId: "123" })).toString(
      "base64url"
    );
    expect(parseOAuthState(invalidJson)).toBeNull();
  });

  it("rejects expired state tokens older than 15 minutes", () => {
    const expiredTimestamp = Date.now() - 20 * 60 * 1000; // 20 minutes ago
    const expiredPayload = {
      userId: "user-123",
      timestamp: expiredTimestamp,
      nonce: "fake-nonce",
    };
    const expiredToken = Buffer.from(JSON.stringify(expiredPayload)).toString(
      "base64url"
    );

    expect(parseOAuthState(expiredToken)).toBeNull();
  });

  it("strips transient OAuth parameters (select_account, status, error) during tab navigation", () => {
    const rawUrl = "http://localhost:3000/ads?status=connected&select_account=true&error=none";
    const url = new URL(rawUrl);

    // Simulate tab navigation handler
    url.searchParams.set("tab", "campaigns");
    url.searchParams.delete("select_account");
    url.searchParams.delete("status");
    url.searchParams.delete("error");

    expect(url.searchParams.get("tab")).toBe("campaigns");
    expect(url.searchParams.has("select_account")).toBe(false);
    expect(url.searchParams.has("status")).toBe(false);
    expect(url.searchParams.has("error")).toBe(false);
    expect(url.search).toBe("?tab=campaigns");
  });
});
