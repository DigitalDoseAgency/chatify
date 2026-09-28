import { describe, it, expect, mock } from "bun:test";
import {
  parseAccountStatus,
  formatAdAccountId,
  normalizeAdAccountsList,
  type RawMetaAdAccount,
} from "@/lib/meta/ad-accounts";

describe("Meta Ad Accounts Helpers (Unit Tests)", () => {
  describe("formatAdAccountId", () => {
    it("prepends 'act_' if missing from numeric account ID", () => {
      expect(formatAdAccountId("1234567890")).toBe("act_1234567890");
    });

    it("keeps existing 'act_' prefix if already present", () => {
      expect(formatAdAccountId("act_1234567890")).toBe("act_1234567890");
    });

    it("trims surrounding whitespace", () => {
      expect(formatAdAccountId("  9988776655  ")).toBe("act_9988776655");
    });

    it("returns empty string if input is empty", () => {
      expect(formatAdAccountId("")).toBe("");
      expect(formatAdAccountId("   ")).toBe("");
    });
  });

  describe("parseAccountStatus", () => {
    it("maps status code 1 to Active", () => {
      const result = parseAccountStatus(1);
      expect(result.label).toBe("Active");
      expect(result.isActive).toBe(true);
    });

    it("maps status code 2 to Disabled", () => {
      const result = parseAccountStatus(2);
      expect(result.label).toBe("Disabled");
      expect(result.isActive).toBe(false);
    });

    it("maps status code 3 to Unsettled", () => {
      const result = parseAccountStatus(3);
      expect(result.label).toBe("Unsettled");
      expect(result.isActive).toBe(false);
    });

    it("maps status code 7 to Pending Review", () => {
      const result = parseAccountStatus(7);
      expect(result.label).toBe("Pending Review");
      expect(result.isActive).toBe(false);
    });

    it("handles unknown status codes gracefully", () => {
      const result = parseAccountStatus(999);
      expect(result.label).toBe("Status: 999");
      expect(result.isActive).toBe(false);
    });
  });

  describe("normalizeAdAccountsList", () => {
    it("transforms raw Meta Graph API data into normalized MetaAdAccountItem array", () => {
      const rawAccounts: RawMetaAdAccount[] = [
        {
          id: "act_1001",
          account_id: "1001",
          name: "Main Marketing Account",
          account_status: 1,
          currency: "USD",
          timezone_name: "America/New_York",
        },
        {
          id: "2002", // missing prefix
          account_id: "2002",
          name: "Old Campaign Account",
          account_status: 2,
          currency: "EUR",
          timezone_name: "Europe/London",
        },
      ];

      const normalized = normalizeAdAccountsList(rawAccounts);
      expect(normalized).toHaveLength(2);

      expect(normalized[0]).toEqual({
        id: "act_1001",
        accountId: "1001",
        name: "Main Marketing Account",
        accountStatus: 1,
        statusLabel: "Active",
        currency: "USD",
        timezoneName: "America/New_York",
        isActive: true,
        businessId: undefined,
        businessName: undefined,
        linkedWabas: [],
      });

      expect(normalized[1]).toEqual({
        id: "act_2002",
        accountId: "2002",
        name: "Old Campaign Account",
        accountStatus: 2,
        statusLabel: "Disabled",
        currency: "EUR",
        timezoneName: "Europe/London",
        isActive: false,
        businessId: undefined,
        businessName: undefined,
        linkedWabas: [],
      });
    });

    it("extracts official linked WABAs and phone numbers from business graph data", () => {
      const rawAccounts: RawMetaAdAccount[] = [
        {
          id: "act_3003",
          name: "Enterprise Ad Account",
          account_status: 1,
          currency: "USD",
          business: {
            id: "biz_999",
            name: "Acme Corp Business Manager",
            owned_whatsapp_business_accounts: [
              {
                id: "waba_111",
                name: "Acme WhatsApp Support",
                phone_numbers: [
                  {
                    id: "phone_123",
                    display_phone_number: "+1 555-0199",
                    verified_name: "Acme Official",
                  },
                ],
              },
            ],
          },
        },
      ];

      const normalized = normalizeAdAccountsList(rawAccounts);
      expect(normalized).toHaveLength(1);
      expect(normalized[0].businessId).toBe("biz_999");
      expect(normalized[0].businessName).toBe("Acme Corp Business Manager");
      expect(normalized[0].linkedWabas).toHaveLength(1);
      expect(normalized[0].linkedWabas[0].id).toBe("waba_111");
      expect(normalized[0].linkedWabas[0].name).toBe("Acme WhatsApp Support");
      expect(normalized[0].linkedWabas[0].phoneNumbers).toHaveLength(1);
      expect(normalized[0].linkedWabas[0].phoneNumbers[0].displayPhoneNumber).toBe("+1 555-0199");
    });

    it("sorts active accounts before inactive accounts", () => {
      const rawAccounts: RawMetaAdAccount[] = [
        {
          id: "act_2",
          name: "Inactive Account",
          account_status: 2,
          currency: "USD",
        },
        {
          id: "act_1",
          name: "Active Account",
          account_status: 1,
          currency: "USD",
        },
      ];

      const normalized = normalizeAdAccountsList(rawAccounts);
      expect(normalized[0].name).toBe("Active Account");
      expect(normalized[1].name).toBe("Inactive Account");
    });

    it("handles empty or null list gracefully", () => {
      expect(normalizeAdAccountsList([])).toEqual([]);
      expect(normalizeAdAccountsList(null as any)).toEqual([]);
    });
  });
});
