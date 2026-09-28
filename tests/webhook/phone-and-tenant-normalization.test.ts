import { describe, it, expect } from "bun:test";
import { cleanPhoneNumber, normalizePhoneForMatching } from "@/lib/meta/constants";
import { getEffectiveUserId, type SessionUser } from "@/lib/auth";

describe("Phone and Tenant Identity Normalization", () => {
  describe("normalizePhoneForMatching", () => {
    it("strips leading plus, spaces, hyphens, and parentheses", () => {
      expect(normalizePhoneForMatching("+1 (555) 123-4567")).toBe("15551234567");
      expect(normalizePhoneForMatching("+91 98765-43210")).toBe("919876543210");
    });

    it("strips leading trunk zero when country code is preceded by zero", () => {
      expect(normalizePhoneForMatching("0919876543210")).toBe("919876543210");
      expect(normalizePhoneForMatching("00919876543210")).toBe("919876543210");
    });

    it("returns empty string for null or undefined", () => {
      expect(normalizePhoneForMatching(null)).toBe("");
      expect(normalizePhoneForMatching(undefined)).toBe("");
      expect(normalizePhoneForMatching("")).toBe("");
    });
  });

  describe("getEffectiveUserId for Agent Socket Targeting", () => {
    it("returns tenantUserId for agent users with tenantUserId present", () => {
      const agentUser: SessionUser = {
        id: "agent-uuid-123",
        username: "Support Agent",
        email: "agent@business.com",
        role: "agent",
        tenantUserId: "tenant-owner-uuid-456",
      };

      expect(getEffectiveUserId(agentUser)).toBe("tenant-owner-uuid-456");
    });

    it("returns user.id for business owner users", () => {
      const businessUser: SessionUser = {
        id: "tenant-owner-uuid-456",
        username: "Business Owner",
        email: "owner@business.com",
        role: "business",
      };

      expect(getEffectiveUserId(businessUser)).toBe("tenant-owner-uuid-456");
    });
  });
});
