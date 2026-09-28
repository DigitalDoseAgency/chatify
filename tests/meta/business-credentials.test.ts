import { describe, it, expect } from "bun:test";
import { getEffectiveMetaAdsToken } from "@/lib/db/queries/business-credentials";

describe("Business Credentials & Ads Token Resolution (Unit Tests)", () => {
  it("prioritizes dedicated metaAdsAccessToken over primary WhatsApp accessToken", () => {
    const credential = {
      metaAdsAccessToken: "EAA_DEDICATED_ADS_TOKEN_123",
      accessToken: "EAA_WHATSAPP_TOKEN_456",
    };

    const token = getEffectiveMetaAdsToken(credential);
    expect(token).toBe("EAA_DEDICATED_ADS_TOKEN_123");
  });

  it("falls back to primary WhatsApp accessToken when dedicated token is absent", () => {
    const credential = {
      metaAdsAccessToken: null,
      accessToken: "EAA_WHATSAPP_TOKEN_456",
    };

    const token = getEffectiveMetaAdsToken(credential);
    expect(token).toBe("EAA_WHATSAPP_TOKEN_456");
  });

  it("handles empty string dedicated token and falls back to primary token", () => {
    const credential = {
      metaAdsAccessToken: "   ",
      accessToken: "EAA_WHATSAPP_TOKEN_456",
    };

    const token = getEffectiveMetaAdsToken(credential);
    expect(token).toBe("EAA_WHATSAPP_TOKEN_456");
  });

  it("returns null if both tokens are missing or credential is null", () => {
    expect(getEffectiveMetaAdsToken(null)).toBeNull();
    expect(
      getEffectiveMetaAdsToken({
        metaAdsAccessToken: null,
        accessToken: "",
      })
    ).toBeNull();
  });
});
