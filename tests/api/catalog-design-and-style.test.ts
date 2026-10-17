import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Catalog Module: Professional Minimalist Design & Clean Style", () => {
  const catalogComponentFiles = [
    "components/catalog/CatalogClient.tsx",
    "components/catalog/CatalogSwitcherBar.tsx",
    "components/catalog/CommerceSettingsCard.tsx",
    "components/catalog/ProductInventoryTable.tsx",
    "components/catalog/ProductModal.tsx",
    "components/catalog/ManageCatalogsModal.tsx",
    "components/catalog/SwitchCatalogModal.tsx",
    "app/(dashboard)/catalog/page.tsx",
  ];

  describe("1. Removal of Graph v26.0 API & Technical Jargon", () => {
    it("should verify no occurrence of 'Graph v26.0', 'v26.0', or 'Meta Graph API' in catalog components", () => {
      for (const relPath of catalogComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("Graph v26.0");
        expect(content).not.toContain("v26.0");
        expect(content).not.toContain("Meta Graph API");
      }
    });

    it("should verify ProductInventoryTable uses clean customer-facing loading and sync text", () => {
      const tablePath = path.join(
        process.cwd(),
        "components/catalog/ProductInventoryTable.tsx"
      );
      const content = fs.readFileSync(tablePath, "utf-8");
      expect(content).not.toContain("Meta Graph API");
      expect(content).not.toContain("Sync Meta");
      expect(content).toContain("Loading product items from WhatsApp catalog...");
      expect(content).toContain("Sync Storefront");
      expect(content).toContain("Delete Product");
    });

    it("should verify ProductModal uses WhatsApp commerce policy wording without Graph API references", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/catalog/ProductModal.tsx"
      );
      const content = fs.readFileSync(modalPath, "utf-8");
      expect(content).not.toContain("Meta Graph API");
      expect(content).toContain("WhatsApp Commerce catalog policy");
    });
  });

  describe("2. Elimination of Black Colors (text-slate-900, bg-slate-900, bg-slate-950, bg-black)", () => {
    it("should verify catalog components do not use text-slate-900", () => {
      for (const relPath of catalogComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("text-slate-900");
      }
    });

    it("should verify catalog components do not use bg-slate-900, bg-slate-950, or bg-black", () => {
      for (const relPath of catalogComponentFiles) {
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
    it("should verify catalog components use standard rounded-xl, rounded-lg, or rounded-md instead of rounded-2xl / rounded-3xl", () => {
      for (const relPath of catalogComponentFiles) {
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
        "components/catalog/CommerceSettingsCard.tsx",
        "components/catalog/ProductInventoryTable.tsx",
        "components/catalog/ProductModal.tsx",
        "components/catalog/ManageCatalogsModal.tsx",
        "components/catalog/SwitchCatalogModal.tsx",
      ];
      for (const relPath of modalFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("bg-emerald-950/40");
      }
    });

    it("should verify primary CTA buttons use WhatsApp brand green (#008069)", () => {
      const switcherPath = path.join(
        process.cwd(),
        "components/catalog/CatalogSwitcherBar.tsx"
      );
      const switcherContent = fs.readFileSync(switcherPath, "utf-8");
      expect(switcherContent).toContain("#008069");
    });

    it("should verify CommerceSettingsCard does not render sync all numbers toggle button", () => {
      const cardPath = path.join(
        process.cwd(),
        "components/catalog/CommerceSettingsCard.tsx"
      );
      const cardContent = fs.readFileSync(cardPath, "utf-8");
      expect(cardContent).not.toContain("Sync all numbers");
      expect(cardContent).not.toContain("syncAllNumbers");
    });
  });
});
