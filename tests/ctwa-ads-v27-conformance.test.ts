import { describe, expect, it } from "bun:test";
import {
  sanitizeAdSetPayload,
  sanitizeLookalikeSpec,
  resolveAdSetOptimizationSettings,
  translateMetaApiError,
} from "@/lib/meta/ads-orchestrator";

describe("CTWA Ads & Audience v27.0 Conformance (Ticket 03)", () => {
  it("strips deprecated meta_moment_maker_spec from ad set payloads", () => {
    const rawPayload = {
      name: "Spring Sale Ad Set",
      daily_budget: 2000,
      meta_moment_maker_spec: { burst_type: "SUPER_BURST" },
      targeting: { geo_locations: { countries: ["US"] } },
    };

    const sanitized = sanitizeAdSetPayload(rawPayload);
    expect(sanitized.name).toBe("Spring Sale Ad Set");
    expect("meta_moment_maker_spec" in sanitized).toBe(false);
  });

  it("sanitizes lookalike audience specifications by stripping location fields per v27.0 rules", () => {
    const rawLookalikeSpec = {
      type: "reach",
      ratio: 0.01,
      country: "US",
      location: "US",
      locations: ["US", "CA"],
      origin: [{ id: "custom_aud_123" }],
    };

    const sanitized = sanitizeLookalikeSpec(rawLookalikeSpec);
    expect(sanitized).toBeDefined();
    expect(sanitized?.ratio).toBe(0.01);
    expect("country" in (sanitized || {})).toBe(false);
    expect("location" in (sanitized || {})).toBe(false);
    expect("locations" in (sanitized || {})).toBe(false);
    expect(sanitized?.origin).toEqual([{ id: "custom_aud_123" }]);
  });

  it("handles undefined or empty lookalike specifications gracefully", () => {
    expect(sanitizeLookalikeSpec(undefined)).toBeUndefined();
    expect(sanitizeLookalikeSpec({})).toEqual({});
  });

  it("translates meta_moment_maker_spec deprecation error to actionable advice", () => {
    const errorObj = {
      message: "The parameter meta_moment_maker_spec is deprecated in version 27.0",
      code: 100,
      error_subcode: 1487000,
    };

    const translated = translateMetaApiError(errorObj);
    expect(translated).toContain("meta_moment_maker_spec");
    expect(translated).toContain("deprecated");
  });

  it("translates lookalike audience location deprecation error to actionable advice", () => {
    const errorObj = {
      message: "Cannot specify location inside lookalike_spec in v27.0. Locations are inherited from targeting.",
      code: 100,
    };

    const translated = translateMetaApiError(errorObj);
    expect(translated).toContain("Lookalike audiences");
    expect(translated).toContain("inherited from");
  });

  it("resolves valid ODAX destination and optimization goals for Click to WhatsApp campaigns", () => {
    const engagementSettings = resolveAdSetOptimizationSettings({
      objective: "OUTCOME_ENGAGEMENT",
      conversionModality: "CLICK_TO_WHATSAPP",
    });

    expect(engagementSettings.destinationType).toBe("WHATSAPP");
    expect(engagementSettings.optimizationGoal).toBe("CONVERSATIONS");
    expect(engagementSettings.billingEvent).toBe("IMPRESSIONS");

    const leadsSettings = resolveAdSetOptimizationSettings({
      objective: "OUTCOME_LEADS",
      conversionModality: "CLICK_TO_WHATSAPP",
    });

    expect(leadsSettings.destinationType).toBe("WHATSAPP");
    expect(leadsSettings.optimizationGoal).toBe("CONVERSATIONS");
  });
});
