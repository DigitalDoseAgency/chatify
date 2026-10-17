import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Flow Module: Professional Minimalist Design & Clean Style", () => {
  const flowComponentFiles = [
    "components/flows/FlowsListClient.tsx",
    "components/flows/DeleteFlowModal.tsx",
    "components/flows/builder/FlowBuilder.tsx",
    "components/flows/builder/MediaPickerModal.tsx",
    "components/flows/builder/sidebar/NodeEditorSidebar.tsx",
    "components/flows/builder/nodes/StartNode.tsx",
    "components/flows/builder/nodes/TextMessageNode.tsx",
    "components/flows/builder/nodes/ButtonsNode.tsx",
    "components/flows/builder/nodes/SelectionListNode.tsx",
    "components/flows/builder/nodes/ImageNode.tsx",
    "components/flows/builder/nodes/VideoNode.tsx",
    "components/flows/builder/nodes/DocumentNode.tsx",
    "components/flows/builder/nodes/CarouselNode.tsx",
    "components/flows/builder/nodes/AdReferralTriggerNode.tsx",
    "app/(dashboard)/flows/page.tsx",
    "app/(dashboard)/flows/[id]/page.tsx",
    "app/agent/flows/page.tsx",
  ];

  describe("1. Removal of Graph v26.0 API & Technical Jargon", () => {
    it("should verify no occurrence of 'Graph v26.0', 'v26.0', or 'Meta Graph API' in flow components", () => {
      for (const relPath of flowComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("Graph v26.0");
        expect(content).not.toContain("v26.0");
        expect(content).not.toContain("Meta Graph API");
      }
    });

    it("should verify clean customer-facing wording without AI design buzzwords in page subtitle", () => {
      const pagePath = path.join(process.cwd(), "app/(dashboard)/flows/page.tsx");
      const content = fs.readFileSync(pagePath, "utf-8");
      expect(content).not.toContain("AI-powered");
      expect(content).toContain("Create and manage automated conversational flows");
    });

    it("should verify Ad Referral triggers use WhatsApp Ad terminology instead of Meta jargon", () => {
      const sidebarPath = path.join(
        process.cwd(),
        "components/flows/builder/sidebar/NodeEditorSidebar.tsx"
      );
      const content = fs.readFileSync(sidebarPath, "utf-8");
      expect(content).not.toContain("Meta Click to WhatsApp Trigger");
      expect(content).not.toContain("Filter by Meta Ad ID");
      expect(content).toContain("WhatsApp Ad Referral Trigger");
      expect(content).toContain("Filter by WhatsApp Ad ID");
    });
  });

  describe("2. Elimination of Black Colors (text-slate-900, bg-slate-900, bg-slate-950, bg-black)", () => {
    it("should verify flow components do not use text-slate-900", () => {
      for (const relPath of flowComponentFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).not.toContain("text-slate-900");
      }
    });

    it("should verify flow components do not use bg-slate-900, bg-slate-950, or bg-black", () => {
      for (const relPath of flowComponentFiles) {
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
    it("should verify flow components use standard rounded-xl, rounded-lg, or rounded-md instead of rounded-2xl / rounded-3xl", () => {
      for (const relPath of flowComponentFiles) {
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
        "components/flows/DeleteFlowModal.tsx",
        "components/flows/FlowsListClient.tsx",
        "components/flows/builder/MediaPickerModal.tsx",
      ];
      for (const relPath of modalFiles) {
        const fullPath = path.join(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const content = fs.readFileSync(fullPath, "utf-8");
        expect(content).toContain("bg-emerald-950/40");
      }
    });

    it("should verify primary CTA buttons use WhatsApp brand green (#008069)", () => {
      const listPath = path.join(
        process.cwd(),
        "components/flows/FlowsListClient.tsx"
      );
      const listContent = fs.readFileSync(listPath, "utf-8");
      expect(listContent).toContain("#008069");

      const builderPath = path.join(
        process.cwd(),
        "components/flows/builder/FlowBuilder.tsx"
      );
      const builderContent = fs.readFileSync(builderPath, "utf-8");
      expect(builderContent).toContain("#008069");
    });
  });

  describe("5. Dedicated DeleteFlowModal Component Contract", () => {
    it("should verify DeleteFlowModal exists and defines proper props and buttons", () => {
      const modalPath = path.join(
        process.cwd(),
        "components/flows/DeleteFlowModal.tsx"
      );
      expect(fs.existsSync(modalPath)).toBe(true);

      const content = fs.readFileSync(modalPath, "utf-8");
      expect(content).toContain("isOpen");
      expect(content).toContain("onClose");
      expect(content).toContain("onConfirm");
      expect(content).toContain("flow");
      expect(content).toContain("Delete Automation Flow");
      expect(content).toContain("Cancel");
      expect(content).toContain("Delete Flow");
      expect(content).toContain("role=\"dialog\"");
    });

    it("should verify FlowsListClient uses DeleteFlowModal and removes window.confirm", () => {
      const clientPath = path.join(
        process.cwd(),
        "components/flows/FlowsListClient.tsx"
      );
      const content = fs.readFileSync(clientPath, "utf-8");

      expect(content).toContain("DeleteFlowModal");
      expect(content).not.toContain("window.confirm");
      expect(content).toContain("handleConfirmDelete");
      expect(content).toContain("deletingFlow");
    });
  });
});
