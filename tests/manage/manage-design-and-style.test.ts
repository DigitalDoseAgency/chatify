import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Manage Module: Professional Minimalist Design & Clean Style", () => {
  const manageComponentFiles = [
    "components/manage/ManageClient.tsx",
    "components/manage/ManageNavTabs.tsx",
    "components/manage/BusinessSettingsTab.tsx",
    "components/manage/OptinManagementTab.tsx",
    "components/manage/LiveChatSettingsTab.tsx",
    "app/(dashboard)/manage/page.tsx",
  ];

  describe("1. Removal of Graph v26.0 API & Technical Jargon", () => {
    it("should verify no occurrence of 'Graph v26.0', 'v26.0', or 'Meta Graph API' in manage components", () => {
      for (const relPath of manageComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("Graph v26.0");
        expect(content).not.toContain("v26.0");
        expect(content).not.toContain("Meta Graph API");
      }
    });

    it("should verify clean customer-facing title and subtitle in page.tsx", () => {
      const pagePath = path.join(process.cwd(), "app/(dashboard)/manage/page.tsx");
      const content = fs.readFileSync(pagePath, "utf-8");
      expect(content).toContain('title="Manage"');
      expect(content).toContain(
        'subtitle="Business Settings & Operational Availability"'
      );
      expect(content).not.toContain("Graph API");
      expect(content).not.toContain("v26.0");
    });

    it("should verify WhatsAppProfileClient removes Graph API endpoints wording", () => {
      const profilePath = path.join(
        process.cwd(),
        "components/whatsapp/WhatsAppProfileClient.tsx"
      );
      const content = fs.readFileSync(profilePath, "utf-8");
      expect(content).not.toContain("Profile Graph API endpoints");
      expect(content).toContain("WhatsApp Business servers");
    });
  });

  describe("2. Elimination of Black Colors (text-slate-900, bg-slate-900, bg-slate-950, bg-black)", () => {
    it("should verify manage components do not use text-slate-900", () => {
      for (const relPath of manageComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("text-slate-900");
      }
    });

    it("should verify manage components do not use bg-slate-900, bg-slate-950, or bg-black", () => {
      for (const relPath of manageComponentFiles) {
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
    it("should verify manage components use standard rounded-xl, rounded-lg, or rounded-md instead of rounded-2xl / rounded-3xl", () => {
      for (const relPath of manageComponentFiles) {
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
        "components/manage/BusinessSettingsTab.tsx",
        "components/manage/OptinManagementTab.tsx",
      ];
      for (const relPath of modalFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("bg-emerald-950");
      }
    });

    it("should verify primary CTA buttons use WhatsApp brand green (#008069)", () => {
      const buttonFiles = [
        "components/manage/ManageClient.tsx",
        "components/manage/ManageNavTabs.tsx",
        "components/manage/BusinessSettingsTab.tsx",
        "components/manage/OptinManagementTab.tsx",
      ];
      for (const relPath of buttonFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("#008069");
      }
    });

    it("should verify toast notifications use WhatsApp brand green (#008069)", () => {
      const toastFiles = [
        "components/manage/ManageClient.tsx",
        "components/manage/BusinessSettingsTab.tsx",
        "components/manage/OptinManagementTab.tsx",
      ];
      for (const relPath of toastFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("bg-[#008069]");
      }
    });
  });

  describe("5. Replacement of Inside Sidebar with Horizontal Top Tabs", () => {
    it("should verify ManageNavTabs exists and renders horizontal tabs", () => {
      const navTabsPath = path.join(
        process.cwd(),
        "components/manage/ManageNavTabs.tsx"
      );
      expect(fs.existsSync(navTabsPath)).toBe(true);
      const content = fs.readFileSync(navTabsPath, "utf-8");
      expect(content).toContain("export function ManageNavTabs");
      expect(content).toContain("aria-label=\"Manage navigation tabs\"");
      expect(content).toContain("#008069");
    });

    it("should verify ManageClient renders ManageNavTabs and removes inside <aside> sidebar", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/manage/ManageClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).toContain("<ManageNavTabs");
      expect(content).not.toContain("<aside");
      expect(content).not.toContain("SECONDARY INNER SIDEBAR");
      expect(content).not.toContain("Manage Menu");
    });
  });

  describe("6. Complete Removal of Operational Health Option", () => {
    it("should verify Operational Health is completely removed from tabs and views", () => {
      const navTabsPath = path.join(
        process.cwd(),
        "components/manage/ManageNavTabs.tsx"
      );
      const navContent = fs.readFileSync(navTabsPath, "utf-8");
      expect(navContent).not.toContain("Operational Health");
      expect(navContent).not.toContain('"analytics"');

      const clientPath = path.join(
        process.cwd(),
        "components/manage/ManageClient.tsx"
      );
      const clientContent = fs.readFileSync(clientPath, "utf-8");
      expect(clientContent).not.toContain("Operational Health");
      expect(clientContent).not.toContain('activeTab === "analytics"');
    });
  });
});
