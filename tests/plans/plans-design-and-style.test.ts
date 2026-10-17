import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Plans & Pricing Module: Professional Minimalist Design & Clean Style", () => {
  const plansComponentFiles = [
    "components/plans/UserPlansClient.tsx",
    "app/(dashboard)/plans/page.tsx",
    "app/admin/plans/page.tsx",
    "components/landing/LandingPricing.tsx",
  ];

  describe("1. Removal of Graph v26.0 API & Technical Jargon", () => {
    it("should verify no occurrence of 'Graph v26.0', 'v26.0', 'Meta Graph API', or 'API use' in plans components", () => {
      for (const relPath of plansComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("Graph v26.0");
        expect(content).not.toContain("v26.0");
        expect(content).not.toContain("Meta Graph API");
        expect(content).not.toContain("Meta graph v26.0");
        expect(content).not.toContain("Meta graph v26.0 API use");
      }
    });

    it("should verify clean customer-facing title and subtitle in plans page.tsx", () => {
      const pagePath = path.join(process.cwd(), "app/(dashboard)/plans/page.tsx");
      const content = fs.readFileSync(pagePath, "utf-8");
      expect(content).toContain('title="Plans & Subscriptions"');
      expect(content).toContain(
        'subtitle="Overview of your active subscription plan, resource capacities, and messaging quotas"'
      );
      expect(content).not.toContain("Graph API");
      expect(content).not.toContain("v26.0");
    });

    it("should verify UserPlansClient removes internal slug and technical API wording", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/plans/UserPlansClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).not.toContain("slug: {activePlan.slug}");
      expect(content).not.toContain("Meta Catalog Commerce Sync");
      expect(content).toContain("Catalog Commerce Sync");
      expect(content).not.toContain("Meta Conversions CAPI Dataset");
      expect(content).toContain("Conversions Dataset Sync");
    });
  });

  describe("2. Elimination of Black Colors (text-slate-900, bg-slate-900, bg-slate-950, bg-black)", () => {
    it("should verify plans components do not use text-slate-900", () => {
      for (const relPath of plansComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("text-slate-900");
      }
    });

    it("should verify plans components do not use bg-slate-900, bg-slate-950, or bg-black", () => {
      for (const relPath of plansComponentFiles) {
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
    it("should verify plans components use standard rounded-xl, rounded-lg, or rounded-md instead of rounded-2xl / rounded-3xl", () => {
      for (const relPath of plansComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("rounded-3xl");
        expect(content).not.toContain("rounded-2xl");
      }
    });
  });

  describe("4. No AI Design Set Gimmicks (No ambient glow blur bubbles)", () => {
    it("should verify UserPlansClient does not contain glowing blur bubbles", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/plans/UserPlansClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).not.toContain("blur-3xl");
      expect(content).not.toContain("Glow ambient background elements");
    });
  });

  describe("5. WhatsApp Green Styling & Clean Minimalist Design", () => {
    it("should verify modals use emerald backdrop tones instead of dark slate", () => {
      const modalFiles = [
        "components/plans/UserPlansClient.tsx",
        "app/admin/plans/page.tsx",
      ];
      for (const relPath of modalFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("bg-emerald-950");
      }
    });

    it("should verify primary CTA buttons use WhatsApp brand green (#008069)", () => {
      const brandFiles = [
        "components/plans/UserPlansClient.tsx",
        "app/admin/plans/page.tsx",
      ];
      for (const relPath of brandFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("#008069");
      }
    });

    it("should verify toast notifications use WhatsApp brand green (#008069)", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/plans/UserPlansClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).toContain("bg-[#008069]");
    });
  });

  describe("6. Simple Text Details & Clean Quota Parameters", () => {
    it("should verify clean sorted details in UserPlansClient comparison modal and cards", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/plans/UserPlansClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).toContain("Contacts Limit");
      expect(content).toContain("Broadcast Limit");
      expect(content).toContain("Team Seats");
      expect(content).toContain("Confirm & Activate Plan");
    });
  });

  describe("7. Elimination of Dark Backgrounds on Cards & Banners (No bg-dark)", () => {
    it("should verify UserPlansClient uses clean light backgrounds on hero, cards, and banners", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/plans/UserPlansClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).not.toContain("bg-[#0c2420]");
      expect(content).not.toContain("bg-[#082b24]");
      expect(content).not.toContain("bg-[#075e54]");
      expect(content).not.toContain("bg-slate-800");
    });
  });
});
