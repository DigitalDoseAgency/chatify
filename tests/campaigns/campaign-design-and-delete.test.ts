import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Campaign Module: Professional Design & Modal Update", () => {
  describe("1. DeleteCampaignModal Component Contract", () => {
    it("should verify DeleteCampaignModal exists and defines proper props and buttons", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/campaigns/DeleteCampaignModal.tsx"
      );
      expect(fs.existsSync(modalPath)).toBe(true);

      const content = fs.readFileSync(modalPath, "utf-8");
      expect(content).toContain("isOpen");
      expect(content).toContain("onClose");
      expect(content).toContain("onConfirm");
      expect(content).toContain("campaign");
      expect(content).toContain("Delete Campaign");
      expect(content).toContain("Cancel");
      expect(content).toContain("Delete");
      expect(content).toContain("role=\"dialog\"");
    });
  });

  describe("2. CampaignsClient Design & Modal Integration", () => {
    it("should verify CampaignsClient uses DeleteCampaignModal and removes window.confirm", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/campaigns/CampaignsClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");

      expect(content).toContain("DeleteCampaignModal");
      expect(content).not.toContain("window.confirm");
      expect(content).toContain("handleConfirmDelete");
      expect(content).toContain("deletingCampaign");
    });

    it("should verify CampaignsClient removes technical Meta API jargon and uses WhatsApp green", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/campaigns/CampaignsClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");

      expect(content).not.toContain("verified Meta templates");
      expect(content).toContain("#075e54");
    });
  });

  describe("3. CampaignProgressModal Cleanup & Minimalist Design", () => {
    it("should remove technical worker and API jargon from CampaignProgressModal", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/campaigns/CampaignProgressModal.tsx"
      );
      const content = fs.readFileSync(modalPath, "utf-8");

      expect(content).not.toContain("Powered by BullMQ with Redis and Meta WhatsApp Cloud API");
      expect(content).not.toContain("Meta Message ID");
      expect(content).toContain("<th className=\"px-4 py-2.5\">Message ID</th>");
      expect(content).toContain("Live Campaign Dispatch & Delivery Tracking");
    });

    it("should verify action toolbar uses minimalist SaaS design without amateur emojis", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/campaigns/CampaignProgressModal.tsx"
      );
      const content = fs.readFileSync(modalPath, "utf-8");

      expect(content).not.toContain("🚀 Launch Broadcast Now");
      expect(content).not.toContain("🔁 Retry Failed");
      expect(content).toContain("Launch Broadcast");
      expect(content).toContain("Retry Failed");
      expect(content).toContain("#075e54");
    });
  });

  describe("4. CampaignForm Typography & Minimalist Saas Styling", () => {
    it("should verify CampaignForm uses WhatsApp green for active stepper and buttons", () => {
      const formPath = path.join(
        process.cwd(),
        "components/campaigns/CampaignForm.tsx"
      );
      const content = fs.readFileSync(formPath, "utf-8");

      expect(content).toContain("bg-[#075e54]");
      expect(content).not.toContain("No Meta WhatsApp Templates Found");
      expect(content).not.toContain("Sync Meta Templates");
      expect(content).not.toContain("<span>Meta Tier Limit</span>");
      expect(content).not.toContain("<span>Fixed by Meta</span>");
      expect(content).not.toContain("<span className=\"text-slate-400\">Meta Daily Limit:</span>");
      expect(content).toContain("<span>Sending Tier</span>");
      expect(content).toContain("<span>Standard Limit</span>");
      expect(content).toContain("<span className=\"text-slate-400\">Daily Message Limit:</span>");
      expect(content).toContain("Manage Templates");
    });

    it("should verify smaller border radiuses (rounded-xl/rounded-lg) and green accent/buttons without black", () => {
      const files = [
        "components/campaigns/DeleteCampaignModal.tsx",
        "components/campaigns/CampaignsClient.tsx",
        "components/campaigns/CampaignProgressModal.tsx",
        "components/campaigns/CampaignForm.tsx",
      ];

      for (const relPath of files) {
        const fullPath = path.join(process.cwd(), relPath);
        const content = fs.readFileSync(fullPath, "utf-8");

        // Verify no overly large rounded-3xl or rounded-2xl
        expect(content).not.toContain("rounded-3xl");
        expect(content).not.toContain("rounded-2xl");

        // Verify no black styling
        expect(content).not.toContain("text-slate-900");
        expect(content).not.toContain("accent-slate-900");
        expect(content).not.toContain("focus:ring-slate-900");
      }

      const formContent = fs.readFileSync(
        path.join(process.cwd(), "components/campaigns/CampaignForm.tsx"),
        "utf-8"
      );
      expect(formContent).toContain("accent-[#075e54]");
      expect(formContent).toContain("bg-[#075e54]");
    });

    it("should verify black colors are removed from template preview in PhoneMockupFrame and CampaignForm", () => {
      const framePath = path.join(
        process.cwd(),
        "components/common/PhoneMockupFrame.tsx"
      );
      const frameContent = fs.readFileSync(framePath, "utf-8");

      // Verify chassis no longer uses black slate-950
      expect(frameContent).not.toContain("bg-slate-950");
      expect(frameContent).toContain("theme = \"light\"");

      const formPath = path.join(
        process.cwd(),
        "components/campaigns/CampaignForm.tsx"
      );
      const formContent = fs.readFileSync(formPath, "utf-8");

      // Verify no dark theme or dark charcoal button/image elements in template preview
      expect(formContent).not.toContain("theme=\"dark\"");
      expect(formContent).not.toContain("bg-[#202c33]");
      expect(formContent).not.toContain("border-slate-800");
      expect(formContent).not.toContain("bg-slate-800");

      // Verify light template preview with WhatsApp emerald buttons
      expect(formContent).toContain("theme=\"light\"");
      expect(formContent).toContain("text-[#075e54]");
    });
  });
});
