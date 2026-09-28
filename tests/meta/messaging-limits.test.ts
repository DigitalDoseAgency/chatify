import { describe, it, expect } from "bun:test";
import { formatMessagingTier } from "@/lib/meta/constants";

describe("WhatsApp Messaging Limits - formatMessagingTier", () => {
  it("formats TIER_50 sandbox/trial correctly", () => {
    const result = formatMessagingTier("TIER_50");
    expect(result.raw).toBe("TIER_50");
    expect(result.limit).toBe(50);
    expect(result.display).toBe("50 / 24h");
    expect(result.badge).toBe("Trial (50 / 24h)");
  });

  it("formats TIER_250 standard baseline correctly", () => {
    const result = formatMessagingTier("TIER_250");
    expect(result.raw).toBe("TIER_250");
    expect(result.limit).toBe(250);
    expect(result.display).toBe("250 / 24h");
    expect(result.badge).toBe("Tier 0 (250 / 24h)");
  });

  it("formats modern TIER_2K correctly (Meta verified baseline)", () => {
    const result1 = formatMessagingTier("TIER_2K");
    expect(result1.raw).toBe("TIER_2K");
    expect(result1.limit).toBe(2000);
    expect(result1.display).toBe("2K / 24h");
    expect(result1.badge).toBe("Tier 1 (2K / 24h)");

    const result2 = formatMessagingTier("TIER_2000");
    expect(result2.raw).toBe("TIER_2K");
    expect(result2.limit).toBe(2000);

    const result3 = formatMessagingTier("2000");
    expect(result3.raw).toBe("TIER_2K");
    expect(result3.limit).toBe(2000);
  });

  it("formats legacy TIER_1K correctly", () => {
    const result = formatMessagingTier("TIER_1K");
    expect(result.raw).toBe("TIER_1K");
    expect(result.limit).toBe(1000);
    expect(result.display).toBe("1K / 24h");
    expect(result.badge).toBe("Legacy Tier 1 (1K / 24h)");
  });

  it("formats TIER_10K correctly", () => {
    const result = formatMessagingTier("TIER_10K");
    expect(result.raw).toBe("TIER_10K");
    expect(result.limit).toBe(10000);
    expect(result.display).toBe("10K / 24h");
    expect(result.badge).toBe("Tier 2 (10K / 24h)");
  });

  it("formats TIER_100K correctly", () => {
    const result = formatMessagingTier("TIER_100K");
    expect(result.raw).toBe("TIER_100K");
    expect(result.limit).toBe(100000);
    expect(result.display).toBe("100K / 24h");
    expect(result.badge).toBe("Tier 3 (100K / 24h)");
  });

  it("formats TIER_UNLIMITED correctly", () => {
    const result = formatMessagingTier("TIER_UNLIMITED");
    expect(result.raw).toBe("TIER_UNLIMITED");
    expect(result.limit).toBe(1000000);
    expect(result.display).toBe("Unlimited");
    expect(result.badge).toBe("Tier 4 (Unlimited)");
  });

  it("formats UNTIERED correctly", () => {
    const result = formatMessagingTier("UNTIERED");
    expect(result.raw).toBe("UNTIERED");
    expect(result.limit).toBe(1000000);
    expect(result.display).toBe("Untiered");
    expect(result.badge).toBe("Custom (Untiered)");
  });

  it("parses numeric string limits into appropriate tiers", () => {
    expect(formatMessagingTier("50").raw).toBe("TIER_50");
    expect(formatMessagingTier("250").raw).toBe("TIER_250");
    expect(formatMessagingTier("1000").raw).toBe("TIER_1K");
    expect(formatMessagingTier("2000").raw).toBe("TIER_2K");
    expect(formatMessagingTier("10000").raw).toBe("TIER_10K");
    expect(formatMessagingTier("100000").raw).toBe("TIER_100K");
  });

  it("falls back to TIER_250 for empty, null, or undefined tier", () => {
    const resultNull = formatMessagingTier(null);
    expect(resultNull.raw).toBe("TIER_250");
    expect(resultNull.limit).toBe(250);
    expect(resultNull.display).toBe("250 / 24h");

    const resultUndefined = formatMessagingTier(undefined);
    expect(resultUndefined.raw).toBe("TIER_250");

    const resultEmpty = formatMessagingTier("");
    expect(resultEmpty.raw).toBe("TIER_250");
  });
});

describe("WhatsApp Messaging Limits - Graph API & Webhook Payload Resolution", () => {
  it("resolves limit from direct phone whatsapp_business_manager_messaging_limit", () => {
    const apiResponse = {
      id: "123456",
      whatsapp_business_manager_messaging_limit: "TIER_2K",
      whatsapp_business_account: {
        id: "waba_789",
        whatsapp_business_manager_messaging_limit: "TIER_2K",
      },
      messaging_limit_tier: "TIER_1K",
    };

    const resolved =
      apiResponse.whatsapp_business_manager_messaging_limit ||
      apiResponse.whatsapp_business_account?.whatsapp_business_manager_messaging_limit ||
      apiResponse.messaging_limit_tier;

    expect(resolved).toBe("TIER_2K");
    const formatted = formatMessagingTier(resolved);
    expect(formatted.display).toBe("2K / 24h");
  });

  it("resolves limit from parent WABA when direct phone field is absent", () => {
    const apiResponse: {
      id: string;
      whatsapp_business_manager_messaging_limit?: string;
      whatsapp_business_account?: {
        id: string;
        whatsapp_business_manager_messaging_limit?: string;
      };
      messaging_limit_tier?: string;
    } = {
      id: "123456",
      whatsapp_business_account: {
        id: "waba_789",
        whatsapp_business_manager_messaging_limit: "TIER_10K",
      },
    };

    const resolved =
      apiResponse.whatsapp_business_manager_messaging_limit ||
      apiResponse.whatsapp_business_account?.whatsapp_business_manager_messaging_limit ||
      apiResponse.messaging_limit_tier;

    expect(resolved).toBe("TIER_10K");
    const formatted = formatMessagingTier(resolved);
    expect(formatted.display).toBe("10K / 24h");
  });

  it("extracts modern max_daily_conversations_per_business from business_capability_update", () => {
    const webhookPayload = {
      max_daily_conversations_per_business: "TIER_2K",
      max_phone_numbers_per_business: 2,
    };

    const maxDaily =
      webhookPayload.max_daily_conversations_per_business ||
      (webhookPayload as any).max_daily_conversation_per_phone;

    expect(maxDaily).toBe("TIER_2K");
    const formatted = formatMessagingTier(String(maxDaily));
    expect(formatted.limit).toBe(2000);
    expect(formatted.display).toBe("2K / 24h");
  });

  it("extracts current_limit from phone_number_quality_update", () => {
    const qualityPayload = {
      display_phone_number: "+1 555 123 4567",
      event: "UPGRADED",
      current_limit: "TIER_10K",
      new_quality_score: "GREEN",
    };

    expect(qualityPayload.current_limit).toBe("TIER_10K");
    const formatted = formatMessagingTier(qualityPayload.current_limit);
    expect(formatted.limit).toBe(10000);
    expect(formatted.display).toBe("10K / 24h");
  });
});
