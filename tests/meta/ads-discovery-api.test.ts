import { describe, it, expect } from "bun:test";
import {
  fetchUserFacebookPages,
  formatAdAccountId,
  parseAccountStatus,
} from "@/lib/meta/ad-accounts";

describe("Ad Account & Page Discovery Helpers (Unit Tests)", () => {
  it("returns error when access token is missing in fetchUserFacebookPages", async () => {
    const result = await fetchUserFacebookPages("");
    expect(result.success).toBe(false);
    expect(result.pages).toEqual([]);
    expect(result.error).toContain("missing or empty");
  });

  it("normalizes and formats ad account IDs consistently", () => {
    expect(formatAdAccountId("9876543210")).toBe("act_9876543210");
    expect(formatAdAccountId("act_9876543210")).toBe("act_9876543210");
    expect(formatAdAccountId("   112233   ")).toBe("act_112233");
  });

  it("translates raw Meta account statuses into human-readable labels", () => {
    expect(parseAccountStatus(1)).toEqual({ label: "Active", isActive: true });
    expect(parseAccountStatus(2)).toEqual({ label: "Disabled", isActive: false });
    expect(parseAccountStatus(7)).toEqual({ label: "Pending Review", isActive: false });
    expect(parseAccountStatus(101)).toEqual({ label: "Closed", isActive: false });
  });
});
