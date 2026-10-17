import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Ads Module: Professional Minimalist Design & Clean Style", () => {
  const adsComponentFiles = [
    "components/ads/AdCreationWizard.tsx",
    "components/ads/AdsDashboardClient.tsx",
    "components/ads/AdsNavTabs.tsx",
    "components/ads/AdsOnboardingView.tsx",
    "components/ads/AdsSettingsModal.tsx",
    "components/ads/AdsTable.tsx",
    "components/ads/AdsViews.tsx",
    "components/ads/MetaFullDetailsModal.tsx",
    "components/ads/SelectAdAccountAndPageModal.tsx",
    "components/ads/WhatsAppPhoneMockup.tsx",
    "app/(dashboard)/ads/page.tsx",
  ];

  describe("1. Removal of Graph v26.0 API & Technical Jargon", () => {
    it("should verify no occurrence of 'Graph v26.0', 'v26.0', or 'Meta Graph API' in user-facing ads components", () => {
      for (const relPath of adsComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("Graph v26.0");
        expect(content).not.toContain("v26.0");
        expect(content).not.toContain("Meta Graph API");
      }
    });

    it("should verify clean customer-facing title and subtitle in page.tsx", () => {
      const pagePath = path.join(process.cwd(), "app/(dashboard)/ads/page.tsx");
      const content = fs.readFileSync(pagePath, "utf-8");
      expect(content).toContain('title="Ads"');
      expect(content).toContain(
        'subtitle="Create and manage Click-to-WhatsApp ad campaigns with 72-hour messaging"'
      );
      expect(content).not.toContain("Graph API");
      expect(content).not.toContain("v26.0");
    });
  });

  describe("2. Elimination of Black Colors (text-slate-900, bg-slate-900, bg-slate-950, bg-black)", () => {
    it("should verify ads components do not use text-slate-900", () => {
      for (const relPath of adsComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("text-slate-900");
      }
    });

    it("should verify ads components do not use bg-slate-900, bg-slate-950, or bg-black", () => {
      for (const relPath of adsComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("bg-slate-900");
        expect(content).not.toContain("bg-slate-950");
        expect(content).not.toContain("bg-black");
      }
    });
  });

  describe("3. Smaller Border Radiuses (No rounded-2xl or rounded-3xl)", () => {
    it("should verify ads components use standard rounded-xl, rounded-lg, or rounded-md instead of rounded-2xl / rounded-3xl", () => {
      for (const relPath of adsComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("rounded-3xl");
        expect(content).not.toContain("rounded-2xl");
      }
    });
  });

  describe("4. WhatsApp Green Styling & Clean Minimalist Design", () => {
    it("should verify modals use emerald backdrop tones instead of dark slate", () => {
      const modalFiles = [
        "components/ads/AdsSettingsModal.tsx",
        "components/ads/MetaFullDetailsModal.tsx",
        "components/ads/SelectAdAccountAndPageModal.tsx",
        "components/ads/AdsOnboardingView.tsx",
        "components/ads/AdCreationWizard.tsx",
      ];
      for (const relPath of modalFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("bg-emerald-950");
      }
    });

    it("should verify primary CTA buttons and active navigation tabs use WhatsApp brand green (#008069)", () => {
      const brandFiles = [
        "components/ads/AdsNavTabs.tsx",
        "components/ads/AdsDashboardClient.tsx",
        "components/ads/AdsOnboardingView.tsx",
        "components/ads/AdCreationWizard.tsx",
        "components/ads/SelectAdAccountAndPageModal.tsx",
      ];
      for (const relPath of brandFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("#008069");
      }
    });

    it("should verify toast notifications use WhatsApp brand green (#008069)", () => {
      const toastFile = "components/ads/AdsDashboardClient.tsx";
      const fullPath = path.join(process.cwd(), toastFile);
      const content = fs.readFileSync(fullPath, "utf-8");
      expect(content).toContain("bg-[#008069]");
    });
  });

  describe("5. Clean Layout & Modal Structure", () => {
    it("should verify SelectAdAccountAndPageModal properly closes its action button element", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/ads/SelectAdAccountAndPageModal.tsx"
      );
      const content = fs.readFileSync(modalPath, "utf-8");
      expect(content).toContain("Save Selection");
      expect(content).toContain("</button>");
    });
  });

  describe("6. Simple Ad Details, No AI Aesthetics & No Raw JSON Dumps", () => {
    it("should verify MetaFullDetailsModal displays ads JSON details with copy functionality", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/ads/MetaFullDetailsModal.tsx"
      );
      const content = fs.readFileSync(modalPath, "utf-8");
      expect(content).toContain("JSON Details");
      expect(content).toContain("Ad JSON Details & API Payload");
      expect(content).toContain("Copy JSON");
      expect(content).toContain("Payload Size");
    });

    it("should verify MetaFullDetailsModal does not use AI sparkles or auction ranking jargon", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/ads/MetaFullDetailsModal.tsx"
      );
      const content = fs.readFileSync(modalPath, "utf-8");
      expect(content).not.toContain("Sparkles");
      expect(content).not.toContain("qualityRanking");
      expect(content).not.toContain("conversionRateRanking");
      expect(content).not.toContain("engagementRateRanking");
      expect(content).not.toContain("Telemtry");
    });

    it("should verify MetaFullDetailsModal presents clean, essential metrics and WhatsApp greeting", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/ads/MetaFullDetailsModal.tsx"
      );
      const content = fs.readFileSync(modalPath, "utf-8");
      expect(content).toContain("Total Spend");
      expect(content).toContain("WhatsApp Chats");
      expect(content).toContain("Cost / Chat");
      expect(content).toContain("Impressions & Clicks");
      expect(content).toContain("WhatsApp Customer Greeting");
      expect(content).toContain("Performance & Details");
      expect(content).toContain("Creative & Message");
      expect(content).toContain("Targeting & Settings");
      expect(content).toContain("Insights");
      expect(content).toContain("Ad Insights & Analytics");
      expect(content).not.toContain("Insights JSON Payload");
      expect(content).toContain("Traffic & Engagement Data");
      expect(content).toContain("Delivery & Distribution Data");
      expect(content).toContain("Click-to-Chat");
      expect(content).toContain("Traffic Destination");
      expect(content).toContain("Unique Reach");
      expect(content).toContain("whitespace-nowrap");
      expect(content).toContain("shrink-0 inline-flex items-center");
      expect(content).toContain("Ad Set & Delivery Settings");
      expect(content).toContain("Audience Targeting & Demographics");
      expect(content).toContain("Placements & Distribution Channels");
      expect(content).toContain("Meta Identifiers Hierarchy");
    });

    it("should verify MetaFullDetailsModal and AdsTable have removed external Ads Manager button", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/ads/MetaFullDetailsModal.tsx"
      );
      const modalContent = fs.readFileSync(modalPath, "utf-8");
      expect(modalContent).not.toContain("Ads Manager");
      expect(modalContent).not.toContain("adsmanager.facebook.com");

      const tablePath = path.join(
        process.cwd(),
        "components/ads/AdsTable.tsx"
      );
      const tableContent = fs.readFileSync(tablePath, "utf-8");
      expect(tableContent).not.toContain("adsmanager.facebook.com");
      expect(tableContent).not.toContain("Open campaign in official Meta Ads Manager");
    });

    it("should verify no 'raw JSON' mentions exist in AdsTable or AdsViews user tooltips", () => {
      for (const relPath of [
        "components/ads/AdsTable.tsx",
        "components/ads/AdsViews.tsx",
      ]) {
        const fullPath = path.join(process.cwd(), relPath);
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("raw JSON");
      }
    });

    it("should verify AdCreationWizard uses professional layout with no AI mentions or dark black buttons", () => {
      const wizardPath = path.join(
        process.cwd(),
        "components/ads/AdCreationWizard.tsx"
      );
      const content = fs.readFileSync(wizardPath, "utf-8");
      expect(content).not.toContain("Meta AI");
      expect(content).not.toContain("AI expansion");
      expect(content).not.toContain("bg-slate-800 border-slate-800");
      expect(content).not.toContain("<span>💡</span>");
      expect(content).toContain("#008069");
    });
  });
});


