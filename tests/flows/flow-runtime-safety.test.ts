import { describe, it, expect } from "bun:test";
import fs from "fs";
import path from "path";

describe("Flow Module: Runtime TypeError Prevention & Defensive Length Guards", () => {
  describe("1. Starter Templates in actions.ts", () => {
    it("should define button objects with 'label' property rather than 'title'", () => {
      const actionsPath = path.join(
        process.cwd(),
        "app/(dashboard)/flows/actions.ts"
      );
      const content = fs.readFileSync(actionsPath, "utf-8");

      // Verify buttons in starter templates use 'label'
      expect(content).toContain('{ id: "btn_sales", label: "Sales Inquiry" }');
      expect(content).toContain('{ id: "btn_support", label: "Customer Support" }');
      expect(content).toContain('{ id: "btn_hours", label: "Business Hours" }');
      expect(content).not.toContain('{ id: "btn_sales", title:');

      // Verify selection_list starter template uses 'headerText'
      expect(content).toContain('headerText: "Support Menu"');
    });
  });

  describe("2. NodeEditorSidebar Length Safety", () => {
    const sidebarPath = path.join(
      process.cwd(),
      "components/flows/builder/sidebar/NodeEditorSidebar.tsx"
    );
    const content = fs.readFileSync(sidebarPath, "utf-8");

    it("should guard button label length against undefined in ButtonsEditor", () => {
      // Must not call btn.label.length directly without safe string fallback
      expect(content).not.toContain("{btn.label.length}/20");
      expect(content).toContain("btnLabel.length");
      expect(content).toContain("btn?.label ?? (btn as any)?.title ?? \"\"");
    });

    it("should safely normalize rawButtons with title and label fallback", () => {
      expect(content).toContain("Array.isArray(data.buttons) ? data.buttons : []");
      expect(content).toContain("btn?.label ?? btn?.title ??");
    });

    it("should defensively guard selection list sections and items", () => {
      expect(content).toContain("Array.isArray(data.sections) ? data.sections : []");
      expect(content).toContain("Array.isArray(s?.items) ? s.items : []");
      expect(content).toContain("Array.isArray(sec.items) ? sec.items : []");
    });

    it("should defensively guard triggers in StartEditor", () => {
      expect(content).toContain("Array.isArray(data?.triggers) ? data.triggers : []");
    });

    it("should defensively guard cards in CarouselEditor", () => {
      expect(content).toContain("Array.isArray(data?.cards) ? data.cards : []");
    });
  });

  describe("3. Canvas Nodes Length Safety", () => {
    it("ButtonsNode should safely normalize buttons with label fallback", () => {
      const nodePath = path.join(
        process.cwd(),
        "components/flows/builder/nodes/ButtonsNode.tsx"
      );
      const content = fs.readFileSync(nodePath, "utf-8");
      expect(content).toContain("Array.isArray(nodeData.buttons) ? nodeData.buttons : []");
      expect(content).toContain("btn?.label ?? btn?.title ??");
    });

    it("SelectionListNode should safely normalize sections and items", () => {
      const nodePath = path.join(
        process.cwd(),
        "components/flows/builder/nodes/SelectionListNode.tsx"
      );
      const content = fs.readFileSync(nodePath, "utf-8");
      expect(content).toContain("Array.isArray(nodeData.sections) ? nodeData.sections : []");
      expect(content).toContain("Array.isArray(sec.items) ? sec.items.length : 0");
    });

    it("StartNode should safely normalize triggers array", () => {
      const nodePath = path.join(
        process.cwd(),
        "components/flows/builder/nodes/StartNode.tsx"
      );
      const content = fs.readFileSync(nodePath, "utf-8");
      expect(content).toContain("Array.isArray(nodeData.triggers) ? nodeData.triggers : []");
    });

    it("CarouselNode should safely normalize cards array", () => {
      const nodePath = path.join(
        process.cwd(),
        "components/flows/builder/nodes/CarouselNode.tsx"
      );
      const content = fs.readFileSync(nodePath, "utf-8");
      expect(content).toContain("Array.isArray(nodeData.cards) ? nodeData.cards : []");
    });
  });

  describe("4. FlowsListClient & FlowBuilder Length Safety", () => {
    it("FlowsListClient should safely handle missing or empty flows array without throwing TypeError", () => {
      const listPath = path.join(
        process.cwd(),
        "components/flows/FlowsListClient.tsx"
      );
      const content = fs.readFileSync(listPath, "utf-8");
      expect(content).not.toContain("{data.flows.length === 0 ?");
      expect(content).toContain("Array.isArray(data?.flows) ? data.flows : []");
      expect(content).toContain("flowsList.length === 0");
    });

    it("FlowBuilder should safely initialize nodes and edges as arrays", () => {
      const builderPath = path.join(
        process.cwd(),
        "components/flows/builder/FlowBuilder.tsx"
      );
      const content = fs.readFileSync(builderPath, "utf-8");
      expect(content).toContain("Array.isArray(initialData?.nodes) ? initialData.nodes : []");
      expect(content).toContain("Array.isArray(initialData?.edges) ? initialData.edges : []");
      expect(content).toContain("(nodes || []).length");
      expect(content).toContain("(edges || []).length");
    });
  });
});
