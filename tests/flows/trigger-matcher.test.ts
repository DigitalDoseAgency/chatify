import { describe, it, expect } from "bun:test";
import {
  normalizeTriggerText,
  matchStartTrigger,
} from "@/lib/flows/trigger-matcher";

describe("Start Node Trigger Matcher", () => {
  describe("normalizeTriggerText", () => {
    it("converts text to lowercase and trims surrounding whitespace", () => {
      expect(normalizeTriggerText("  Hello World  ")).toBe("hello world");
    });

    it("strips leading and trailing punctuation", () => {
      expect(normalizeTriggerText("!Hello?")).toBe("hello");
      expect(normalizeTriggerText("...menu...")).toBe("menu");
    });

    it("handles empty or whitespace-only input", () => {
      expect(normalizeTriggerText("")).toBe("");
      expect(normalizeTriggerText("   ")).toBe("");
    });
  });

  describe("matchStartTrigger", () => {
    const triggers = ["hello", "start", "menu", "pricing info"];

    it("matches exact keyword case-insensitively", () => {
      expect(matchStartTrigger(triggers, "hello")).toBe(true);
      expect(matchStartTrigger(triggers, "HELLO")).toBe(true);
      expect(matchStartTrigger(triggers, "Start")).toBe(true);
    });

    it("matches keyword with surrounding punctuation", () => {
      expect(matchStartTrigger(triggers, "Hello!")).toBe(true);
      expect(matchStartTrigger(triggers, "¿Menu?")).toBe(true);
    });

    it("matches multi-word trigger phrases", () => {
      expect(matchStartTrigger(triggers, "Pricing Info")).toBe(true);
      expect(matchStartTrigger(triggers, "pricing info!")).toBe(true);
    });

    it("matches trigger keyword present as an isolated word in message", () => {
      expect(matchStartTrigger(triggers, "hello team")).toBe(true);
      expect(matchStartTrigger(triggers, "please send menu")).toBe(true);
    });

    it("does not match unrelated words or substrings", () => {
      expect(matchStartTrigger(triggers, "help")).toBe(false);
      expect(matchStartTrigger(triggers, "othello")).toBe(false);
      expect(matchStartTrigger(triggers, "startling")).toBe(false);
      expect(matchStartTrigger(triggers, "random inquiry")).toBe(false);
    });

    it("returns false for empty triggers or empty input", () => {
      expect(matchStartTrigger([], "hello")).toBe(false);
      expect(matchStartTrigger(triggers, "")).toBe(false);
    });
  });
});
