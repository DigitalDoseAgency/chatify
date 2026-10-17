import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Ticket 04: UI Readiness Guard & Ad-Sync Diagnostics", () => {
  describe("1. MarketingMessagesReadinessCard Component Contract", () => {
    it("should verify MarketingMessagesReadinessCard exists and defines proper migration guidance", () => {
      const cardPath = path.join(
        process.cwd(),
        "components/manage/MarketingMessagesReadinessCard.tsx"
      );
      expect(fs.existsSync(cardPath)).toBe(true);

      const content = fs.readFileSync(cardPath, "utf-8");
      expect(content).toContain("Meta Marketing Messages API Readiness");
      expect(content).toContain("Meta Sunset 2027 Migration");
      expect(content).toContain("MM API Dual-Routing Active");
      expect(content).toContain("Accept MM API Terms");
      expect(content).toContain("Dual-Routing Engine");
      expect(content).toContain("Ad-Sync Cooldown");
      expect(content).toContain("10-Min Safe Window");
      expect(content).toContain("https://developers.facebook.com/docs/whatsapp/marketing-messages");
      expect(content).toContain("data-testid=\"marketing-messages-readiness-card\"");
    });
  });

  describe("2. ManageClient Integration", () => {
    it("should verify ManageClient imports and renders MarketingMessagesReadinessCard", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/manage/ManageClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");

      expect(content).toContain("MarketingMessagesReadinessCard");
      expect(content).toContain("<MarketingMessagesReadinessCard");
      expect(content).toContain("wabaId={credential?.wabaId || initialAccount?.wabaId}");
    });
  });

  describe("3. CampaignForm Step 2 Migration Advisory & Category Persistence", () => {
    it("should verify CampaignForm renders the Marketing Messages API advisory banner in Step 2", () => {
      const formPath = path.join(
        process.cwd(),
        "components/campaigns/CampaignForm.tsx"
      );
      const content = fs.readFileSync(formPath, "utf-8");

      expect(content).toContain("data-testid=\"marketing-messages-advisory-banner\"");
      expect(content).toContain("Meta Marketing Messages API Routing Active");
      expect(content).toContain("10 minutes for ad-sync propagation");
    });

    it("should verify CampaignForm persists category in whatsappTemplateData payload", () => {
      const formPath = path.join(
        process.cwd(),
        "components/campaigns/CampaignForm.tsx"
      );
      const content = fs.readFileSync(formPath, "utf-8");

      expect(content).toContain("category: currentTemplate.category || \"MARKETING\"");
    });
  });
});
