import { describe, it, expect } from "bun:test";
import {
  matchFlowCandidateEdge,
  isExitCommand,
  type FlowProgressionStatus,
} from "@/lib/flows/flow-engine";
import { type FlowCanvasEdge } from "@/lib/types/flows";

describe("Flow Edge Matcher and Progression Logic", () => {
  describe("isExitCommand", () => {
    it("identifies universal exit commands", () => {
      expect(isExitCommand("exit")).toBe(true);
      expect(isExitCommand("STOP")).toBe(true);
      expect(isExitCommand("  cancel  ")).toBe(true);
      expect(isExitCommand("quit")).toBe(true);
      expect(isExitCommand("agent")).toBe(true);
    });

    it("rejects non-exit commands", () => {
      expect(isExitCommand("hello")).toBe(false);
      expect(isExitCommand("continue")).toBe(false);
      expect(isExitCommand("menu")).toBe(false);
    });
  });

  describe("matchFlowCandidateEdge", () => {
    const edges: FlowCanvasEdge[] = [
      {
        id: "edge_1",
        source: "node_buttons",
        target: "node_sales",
        sourceHandle: "btn_sales",
        data: { conditionValue: "btn_sales" },
      },
      {
        id: "edge_2",
        source: "node_buttons",
        target: "node_support",
        sourceHandle: "btn_support",
        data: { conditionValue: "support" },
      },
      {
        id: "edge_default",
        source: "node_buttons",
        target: "node_fallback",
        data: { conditionType: "default" },
      },
    ];

    it("matches edge by button reply ID", () => {
      const matched = matchFlowCandidateEdge(edges, undefined, {
        type: "button_reply",
        id: "btn_sales",
        title: "Sales Inquiry",
      });
      expect(matched?.id).toBe("edge_1");
    });

    it("matches edge by button reply title", () => {
      const matched = matchFlowCandidateEdge(edges, undefined, {
        type: "button_reply",
        id: "unknown_id",
        title: "Support",
      });
      expect(matched?.id).toBe("edge_2");
    });

    it("matches edge by text input matching conditionValue", () => {
      const matched = matchFlowCandidateEdge(edges, "support");
      expect(matched?.id).toBe("edge_2");
    });

    it("falls back to default edge when no condition matches", () => {
      const matched = matchFlowCandidateEdge(edges, "something unexpected");
      expect(matched?.id).toBe("edge_default");
    });

    it("returns undefined when no edge matches and no default exists", () => {
      const strictEdges = edges.filter((e) => e.id !== "edge_default");
      const matched = matchFlowCandidateEdge(strictEdges, "unrelated input");
      expect(matched).toBeUndefined();
    });
  });
});
