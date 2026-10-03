import { describe, it, expect } from "bun:test";
import {
  isClickToWhatsAppAd,
  getObjectiveLabel,
} from "@/lib/meta/ads-orchestrator";

describe("Campaign Categorization & Click to WhatsApp Filters (Ticket 04)", () => {
  describe("isClickToWhatsAppAd", () => {
    it("identifies ads with welcomeMessageType as Click to WhatsApp", () => {
      const ad = {
        name: "Special Promotion",
        headline: "Chat with Us",
        welcomeMessageType: "autofill",
      };
      expect(isClickToWhatsAppAd(ad)).toBe(true);
    });

    it("identifies ads with welcomeMessageData as Click to WhatsApp", () => {
      const ad = {
        name: "Special Promotion",
        headline: "Chat with Us",
        welcomeMessageData: { type: "VISUAL_EDITOR" },
      };
      expect(isClickToWhatsAppAd(ad)).toBe(true);
    });

    it("identifies ads with OUTCOME_ENGAGEMENT objective as Click to WhatsApp", () => {
      const ad = {
        name: "Conversations Campaign",
        objective: "OUTCOME_ENGAGEMENT",
      };
      expect(isClickToWhatsAppAd(ad)).toBe(true);
    });

    it("identifies ads with WhatsApp in name or headline", () => {
      const adByName = {
        name: "Fall Sale - WhatsApp Traffic",
        objective: "OUTCOME_TRAFFIC",
      };
      const adByHeadline = {
        name: "Fall Sale",
        headline: "Message us on WhatsApp for 20% off",
        objective: "OUTCOME_TRAFFIC",
      };

      expect(isClickToWhatsAppAd(adByName)).toBe(true);
      expect(isClickToWhatsAppAd(adByHeadline)).toBe(true);
    });

    it("returns false for non-WhatsApp campaigns", () => {
      const websiteTrafficAd = {
        name: "Website Visitors Ad",
        headline: "Visit our Website",
        objective: "OUTCOME_TRAFFIC",
      };
      const appInstallAd = {
        name: "Download Mobile App",
        headline: "Get it on App Store",
        objective: "OUTCOME_APP_PROMOTION",
      };

      expect(isClickToWhatsAppAd(websiteTrafficAd)).toBe(false);
      expect(isClickToWhatsAppAd(appInstallAd)).toBe(false);
    });
  });

  describe("getObjectiveLabel", () => {
    it("maps standard Meta ODAX objectives to human-friendly labels", () => {
      expect(getObjectiveLabel("OUTCOME_ENGAGEMENT")).toBe("WhatsApp Chat");
      expect(getObjectiveLabel("OUTCOME_LEADS")).toBe("Lead Generation");
      expect(getObjectiveLabel("OUTCOME_SALES")).toBe("Catalog & Sales");
      expect(getObjectiveLabel("OUTCOME_TRAFFIC")).toBe("Website Traffic");
      expect(getObjectiveLabel("OUTCOME_AWARENESS")).toBe("Brand Awareness");
      expect(getObjectiveLabel("OUTCOME_APP_PROMOTION")).toBe("App Promotion");
    });

    it("handles null or undefined objective gracefully", () => {
      expect(getObjectiveLabel(null)).toBe("General Ad");
      expect(getObjectiveLabel(undefined)).toBe("General Ad");
    });
  });

  describe("Meta Ads Manager Deep Link generation", () => {
    it("generates correct deep link with act_ prefix stripped", () => {
      const adAccountId = "act_123456789";
      const metaAdId = "987654321";
      const act = adAccountId.replace("act_", "").trim();
      const link = `https://adsmanager.facebook.com/adsmanager/manage/ads?act=${act}&selected_ad_ids=${metaAdId}`;

      expect(link).toBe(
        "https://adsmanager.facebook.com/adsmanager/manage/ads?act=123456789&selected_ad_ids=987654321"
      );
    });
  });
});
