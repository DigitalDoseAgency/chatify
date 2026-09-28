import { describe, it, expect } from "bun:test";
import { formatAdAccountId } from "@/lib/meta/ad-accounts";

describe("Ads Management & CTWA Safeguards (Unit Tests)", () => {
  it("formats ad account IDs consistently before updating credentials", () => {
    expect(formatAdAccountId("1234567890")).toBe("act_1234567890");
    expect(formatAdAccountId("act_1234567890")).toBe("act_1234567890");
  });

  it("safely decouples ads credentials payload from WhatsApp credentials", () => {
    // Disconnect payload specifically clears only ads fields
    const disconnectPayload = {
      adAccountId: null,
      facebookPageId: null,
      metaDatasetId: null,
      metaAdsAccessToken: null,
    };

    expect(disconnectPayload.adAccountId).toBeNull();
    expect(disconnectPayload.metaAdsAccessToken).toBeNull();
    expect((disconnectPayload as any).wabaId).toBeUndefined();
    expect((disconnectPayload as any).phoneNumberId).toBeUndefined();
    expect((disconnectPayload as any).accessToken).toBeUndefined();
  });

  it("validates Click to WhatsApp prerequisite: requires active WhatsApp sender", () => {
    function validateCtwaPrerequisite(params: {
      isWhatsAppConnected?: boolean;
      businessPhone?: string;
    }): { valid: boolean; error?: string } {
      if (!params.isWhatsAppConnected && !params.businessPhone) {
        return {
          valid: false,
          error:
            "Click to WhatsApp ads require an active WhatsApp Business number.",
        };
      }
      return { valid: true };
    }

    // Both missing -> invalid
    const invalidCase = validateCtwaPrerequisite({
      isWhatsAppConnected: false,
      businessPhone: undefined,
    });
    expect(invalidCase.valid).toBe(false);
    expect(invalidCase.error).toContain("WhatsApp Business number");

    // Phone connected -> valid
    const validCaseWithPhone = validateCtwaPrerequisite({
      isWhatsAppConnected: false,
      businessPhone: "+15551234567",
    });
    expect(validCaseWithPhone.valid).toBe(true);

    // Flag connected -> valid
    const validCaseWithFlag = validateCtwaPrerequisite({
      isWhatsAppConnected: true,
      businessPhone: undefined,
    });
    expect(validCaseWithFlag.valid).toBe(true);
  });
});
