import { describe, it, expect } from "bun:test";
import {
  extractVariablesFromText,
  interpolateVariables,
  isMetaRateLimit,
  isPermanentMetaError,
  resolveParameterValue,
} from "@/lib/meta/messages";

describe("Campaign Message Handling - Variable Interpolation & Rate Limits", () => {
  it("extracts dynamic positional and named variables correctly", () => {
    const text = "Hello {{1}}, your appointment at {{company}} is on {{2}}.";
    const vars = extractVariablesFromText(text);
    expect(vars).toEqual(["1", "company", "2"]);
  });

  it("handles text with no variables gracefully", () => {
    expect(extractVariablesFromText("Hello World")).toEqual([]);
    expect(extractVariablesFromText("")).toEqual([]);
    expect(extractVariablesFromText(undefined)).toEqual([]);
  });

  it("resolves mapped template variables with contact context", () => {
    const context = {
      recipientName: "John Doe",
      contactCategory: "VIP",
      company: "Acme Corp",
      phoneNumber: "+1234567890",
      location: "New York",
    };

    const templateVariables = {
      "1": "{{contact.name}}",
      "2": "{{contact.company}}",
      "3": "Special Offer 50%",
    };

    expect(resolveParameterValue("1", templateVariables, context, 0)).toBe("John Doe");
    expect(resolveParameterValue("2", templateVariables, context, 1)).toBe("Acme Corp");
    expect(resolveParameterValue("3", templateVariables, context, 2)).toBe("Special Offer 50%");
  });

  it("falls back to positional defaults if not in templateVariables", () => {
    const context = {
      recipientName: "Alice",
      contactCategory: "Retail",
      company: "Wonderland Inc",
      phoneNumber: "+9876543210",
      location: "London",
    };

    expect(resolveParameterValue("1", null, context, 0)).toBe("Alice");
    expect(resolveParameterValue("2", null, context, 1)).toBe("Retail");
    expect(resolveParameterValue("company", null, context, 2)).toBe("Wonderland Inc");
  });

  it("correctly identifies Meta Cloud API rate limit errors", () => {
    expect(isMetaRateLimit(80007, 200)).toBe(true);
    expect(isMetaRateLimit(130429, 200)).toBe(true);
    expect(isMetaRateLimit(131056, 200)).toBe(true);
    expect(isMetaRateLimit(131048, 200)).toBe(true);
    expect(isMetaRateLimit(613, 200)).toBe(true);
    expect(isMetaRateLimit(undefined, 429)).toBe(true);

    // Non-rate-limit errors
    expect(isMetaRateLimit(100, 400)).toBe(false);
    expect(isMetaRateLimit(190, 401)).toBe(false);
    expect(isMetaRateLimit(500, 500)).toBe(false);
  });

  it("classifies rate limit errors as temporary (retryable), not permanent", () => {
    expect(isPermanentMetaError(80007, undefined, 200)).toBe(false);
    expect(isPermanentMetaError(130429, undefined, 429)).toBe(false);
    expect(isPermanentMetaError(undefined, undefined, 429)).toBe(false);

    // Permanent errors
    expect(isPermanentMetaError(132000, undefined, 400)).toBe(true); // Template doesn't exist in language
    expect(isPermanentMetaError(190, undefined, 401)).toBe(true); // Token invalid
    expect(isPermanentMetaError(100, undefined, 400)).toBe(true); // Invalid param
  });
});
