import { describe, it, expect } from "bun:test";
import {
  getCurrencySymbol,
  formatCurrencyAmount,
  formatBudgetFromCents,
  resolvePrimaryCurrency,
  calculateEstimatedConversationSavings,
} from "@/lib/meta/ads-currency";
import { parseMetaAdToRecord } from "@/lib/meta/ads-orchestrator";

describe("Meta Ads Currency Localization & Budget Formatting (Unit Tests)", () => {
  describe("getCurrencySymbol", () => {
    it("returns correct symbol for Indian Rupee (INR)", () => {
      expect(getCurrencySymbol("INR")).toBe("₹");
      expect(getCurrencySymbol("inr")).toBe("₹");
    });

    it("returns correct symbols for major global currencies", () => {
      expect(getCurrencySymbol("USD")).toBe("$");
      expect(getCurrencySymbol("EUR")).toBe("€");
      expect(getCurrencySymbol("GBP")).toBe("£");
      expect(getCurrencySymbol("AED")).toBe("AED ");
      expect(getCurrencySymbol("CAD")).toBe("CA$");
      expect(getCurrencySymbol("AUD")).toBe("AU$");
      expect(getCurrencySymbol("SGD")).toBe("S$");
      expect(getCurrencySymbol("JPY")).toBe("¥");
    });

    it("falls back to '₹' when currency is undefined or empty", () => {
      expect(getCurrencySymbol(undefined)).toBe("₹");
      expect(getCurrencySymbol(null)).toBe("₹");
      expect(getCurrencySymbol("")).toBe("₹");
    });

    it("falls back to code with space for unmapped ISO codes", () => {
      expect(getCurrencySymbol("CHF")).toBe("CHF ");
    });
  });

  describe("formatCurrencyAmount", () => {
    it("formats amounts in Indian Rupees (INR)", () => {
      expect(formatCurrencyAmount(500, "INR")).toBe("₹500.00");
      expect(formatCurrencyAmount(1250.75, "INR")).toBe("₹1,250.75");
      expect(formatCurrencyAmount("450.25", "INR")).toBe("₹450.25");
    });

    it("formats amounts with showCode option", () => {
      expect(formatCurrencyAmount(500, "INR", { showCode: true })).toBe("₹500.00 INR");
      expect(formatCurrencyAmount(20, "USD", { showCode: true })).toBe("$20.00 USD");
    });

    it("handles zero, null, and NaN safely", () => {
      expect(formatCurrencyAmount(0, "INR")).toBe("₹0.00");
      expect(formatCurrencyAmount(null, "INR")).toBe("₹0.00");
      expect(formatCurrencyAmount("invalid", "INR")).toBe("₹0.00");
    });
  });

  describe("formatBudgetFromCents", () => {
    it("formats INR daily budgets stored in paise (smallest currency unit)", () => {
      // 50,000 paise = ₹500.00
      expect(formatBudgetFromCents(50000, "INR")).toBe("₹500.00");
      // 100,000 paise = ₹1,000.00
      expect(formatBudgetFromCents(100000, "INR")).toBe("₹1,000.00");
      // Minimum budget: 10,000 paise = ₹100.00
      expect(formatBudgetFromCents(10000, "INR")).toBe("₹100.00");
    });

    it("formats USD daily budgets stored in cents", () => {
      // 2,000 cents = $20.00
      expect(formatBudgetFromCents(2000, "USD")).toBe("$20.00");
      // 500 cents = $5.00
      expect(formatBudgetFromCents(500, "USD")).toBe("$5.00");
    });

    it("returns '—' for missing budget values", () => {
      expect(formatBudgetFromCents(null, "INR")).toBe("—");
      expect(formatBudgetFromCents(undefined, "INR")).toBe("—");
    });

    it("handles zero-decimal currencies like JPY without dividing by 100", () => {
      expect(formatBudgetFromCents(2000, "JPY")).toBe("¥2,000.00");
    });
  });

  describe("resolvePrimaryCurrency", () => {
    it("resolves INR when ads contain INR currency", () => {
      const ads = [
        { id: "1", currency: "INR" },
        { id: "2", currency: "INR" },
      ];
      expect(resolvePrimaryCurrency(ads)).toBe("INR");
    });

    it("resolves first valid currency if mixed", () => {
      const ads = [
        { id: "1", currency: "" },
        { id: "2", currency: "INR" },
        { id: "3", currency: "USD" },
      ];
      expect(resolvePrimaryCurrency(ads)).toBe("INR");
    });

    it("falls back to default INR when ads array is empty or missing currency", () => {
      expect(resolvePrimaryCurrency([])).toBe("INR");
      expect(resolvePrimaryCurrency([{ id: "1", currency: undefined }])).toBe("INR");
      expect(resolvePrimaryCurrency(undefined, "EUR")).toBe("EUR");
    });
  });

  describe("formatBudgetFromCents with showCode option", () => {
    it("appends currency code when showCode is true", () => {
      expect(formatBudgetFromCents(50000, "INR", { showCode: true })).toBe("₹500.00 INR");
      expect(formatBudgetFromCents(2000, "USD", { showCode: true })).toBe("$20.00 USD");
      expect(formatBudgetFromCents(3000, "EUR", { showCode: true })).toBe("€30.00 EUR");
    });
  });

  describe("parseMetaAdToRecord currency propagation", () => {
    it("assigns the detected currency to the created entity record", () => {
      const mockRawAd = {
        id: "meta_ad_999",
        name: "Test Diwali Campaign",
        campaign: { id: "camp_1", objective: "OUTCOME_ENGAGEMENT" },
        adset: { id: "adset_1", daily_budget: "50000" },
        creative: { id: "cr_1", title: "Special Offer" },
      };
      const record = parseMetaAdToRecord("user_123", mockRawAd, "INR");
      expect(record.currency).toBe("INR");
      expect(record.dailyBudget).toBe(50000);
      expect(record.metaAdId).toBe("meta_ad_999");
    });

    it("defaults to INR if no currency is specified", () => {
      const mockRawAd = {
        id: "meta_ad_100",
        name: "Default Campaign",
      };
      const record = parseMetaAdToRecord("user_123", mockRawAd);
      expect(record.currency).toBe("INR");
    });
  });

  describe("calculateEstimatedConversationSavings", () => {
    it("evaluates Indian Rupees (INR) at ~₹4.50 per conversation", () => {
      expect(calculateEstimatedConversationSavings(100, "INR")).toBe(450);
      expect(calculateEstimatedConversationSavings(10, "inr")).toBe(45);
      expect(calculateEstimatedConversationSavings(1, "INR")).toBe(4.5);
    });

    it("evaluates US Dollars (USD) at ~$0.05 per conversation", () => {
      expect(calculateEstimatedConversationSavings(100, "USD")).toBe(5);
      expect(calculateEstimatedConversationSavings(10, "usd")).toBe(0.5);
      expect(calculateEstimatedConversationSavings(20, "USD")).toBe(1);
    });

    it("falls back to INR rate when currency is missing or unmapped", () => {
      expect(calculateEstimatedConversationSavings(100, null)).toBe(450);
      expect(calculateEstimatedConversationSavings(100, undefined)).toBe(450);
    });
  });
});
