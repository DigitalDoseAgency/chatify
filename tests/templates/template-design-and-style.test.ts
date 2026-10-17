import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Template Module: Professional Minimalist Design & Clean Style", () => {
  const templateComponentFiles = [
    "components/templates/TemplatesClient.tsx",
    "components/templates/TemplateCard.tsx",
    "components/templates/TemplatePreviewModal.tsx",
    "components/templates/DeleteTemplateModal.tsx",
    "components/templates/CreateTemplateModal.tsx",
    "app/(dashboard)/templates/page.tsx",
  ];

  describe("1. Removal of Graph v26.0 API & Technical Jargon", () => {
    it("should verify no occurrence of 'Graph v26.0' or 'v26.0' in template components", () => {
      for (const relPath of templateComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("Graph v26.0");
        expect(content).not.toContain("v26.0");
      }
    });

    it("should verify DeleteTemplateModal removes 'Meta Graph API' from permanent action warning", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/templates/DeleteTemplateModal.tsx"
      );
      const content = fs.readFileSync(modalPath, "utf-8");
      expect(content).not.toContain("Meta Graph API");
      expect(content).toContain("WhatsApp Business");
    });

    it("should verify TemplatesClient removes robotic API notices", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/templates/TemplatesClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");
      expect(content).not.toContain("Meta WhatsApp Cloud API");
      expect(content).not.toContain("Meta API Notice");
    });
  });

  describe("2. Elimination of Black Colors (text-slate-900, bg-slate-900, bg-black)", () => {
    it("should verify template components do not use text-slate-900", () => {
      for (const relPath of templateComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("text-slate-900");
      }
    });

    it("should verify template components do not use bg-slate-900 or bg-black in previews or modal cards", () => {
      for (const relPath of templateComponentFiles) {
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
    it("should verify template components use standard rounded-xl or rounded-lg instead of rounded-2xl / rounded-3xl", () => {
      for (const relPath of templateComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("rounded-3xl");
        expect(content).not.toContain("rounded-2xl");
      }
    });
  });

  describe("4. WhatsApp Green Styling & Clean Minimalist Design", () => {
    it("should verify modals use emerald green backdrop and green tones for primary elements", () => {
      const previewModal = path.join(
        process.cwd(),
        "components/templates/TemplatePreviewModal.tsx"
      );
      const previewContent = fs.readFileSync(previewModal, "utf-8");
      expect(previewContent).toContain("bg-emerald-950");

      const createModal = path.join(
        process.cwd(),
        "components/templates/CreateTemplateModal.tsx"
      );
      const createContent = fs.readFileSync(createModal, "utf-8");
      expect(createContent).toContain("bg-emerald-950");
    });
  });
});
