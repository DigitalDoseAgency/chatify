import { describe, it, expect } from "bun:test";
import { WHATSAPP_SCOPES, ADS_SCOPES } from "@/lib/meta/constants";
import { generateFacebookAuthUrl } from "@/lib/meta/oauth";

describe("OAuth Scope Partitioning & Generation (Unit Tests)", () => {
  it("defines isolated WhatsApp scopes without advertising permissions", () => {
    expect(WHATSAPP_SCOPES).toContain("whatsapp_business_management");
    expect(WHATSAPP_SCOPES).toContain("whatsapp_business_messaging");
    expect(WHATSAPP_SCOPES).not.toContain("ads_management");
    expect(WHATSAPP_SCOPES).not.toContain("ads_read");
    expect(WHATSAPP_SCOPES).not.toContain("pages_manage_ads");
  });

  it("defines isolated Ads scopes without WhatsApp messaging permissions", () => {
    expect(ADS_SCOPES).toContain("ads_management");
    expect(ADS_SCOPES).toContain("ads_read");
    expect(ADS_SCOPES).toContain("pages_manage_ads");
    expect(ADS_SCOPES).toContain("pages_read_engagement");
    expect(ADS_SCOPES).not.toContain("whatsapp_business_management");
    expect(ADS_SCOPES).not.toContain("whatsapp_business_messaging");
  });

  it("generates WhatsApp auth URL defaulting to WhatsApp scopes", () => {
    const { authUrl } = generateFacebookAuthUrl({
      userId: "user-123",
      scopes: WHATSAPP_SCOPES,
    });

    const parsed = new URL(authUrl);
    const scopeParam = parsed.searchParams.get("scope");
    expect(scopeParam).toBeTruthy();
    expect(scopeParam).toContain("whatsapp_business_messaging");
    expect(scopeParam).not.toContain("ads_management");
  });

  it("generates Ads auth URL with strictly Ads scopes and no embedded signup extras", () => {
    const { authUrl } = generateFacebookAuthUrl({
      userId: "user-123",
      scopes: ADS_SCOPES,
      includeEmbeddedSignup: false,
    });

    const parsed = new URL(authUrl);
    const scopeParam = parsed.searchParams.get("scope");
    expect(scopeParam).toBeTruthy();
    expect(scopeParam).toContain("ads_management");
    expect(scopeParam).toContain("pages_manage_ads");
    expect(scopeParam).not.toContain("whatsapp_business_messaging");
    expect(parsed.searchParams.has("extras")).toBe(false);
  });
});
