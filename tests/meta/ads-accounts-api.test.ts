import { describe, it, expect, mock } from "bun:test";
import { NextRequest } from "next/server";

// Mock auth module
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => ({
    id: "mock-user-123",
    email: "business@example.com",
    role: "business",
  }),
  requireBusiness: async () => ({
    id: "mock-user-123",
    email: "business@example.com",
    role: "business",
  }),
  requireAuth: async () => ({
    id: "mock-user-123",
    email: "business@example.com",
    role: "business",
  }),
  getEffectiveUserId: (user: any) =>
    user?.role === "agent" && user?.tenantUserId ? user.tenantUserId : user?.id,
}));

// Mock business credentials queries
mock.module("@/lib/db/queries/business-credentials", () => ({
  getBusinessCredentialsByUserId: async (userId: string) => ({
    id: "mock-cred-123",
    userId,
    wabaId: "waba_12345",
    phoneNumberId: "phone_12345",
    accessToken: "mock_token_abc",
    adAccountId: "act_1001",
  }),
  getEffectiveMetaAdsToken: (credential?: any) => {
    if (!credential) return null;
    return (
      credential.metaAdsAccessToken?.trim() ||
      credential.accessToken?.trim() ||
      null
    );
  },
  updateBusinessCredentials: async () => ({ id: "mock-cred-123" }),
  getBusinessCredentialsByPhoneNumberId: async () => null,
  getBusinessCredentialsByWabaId: async () => null,
  updateMetaAdsCredentials: async () => ({
    id: "mock-cred-123",
    adAccountId: "act_9999",
  }),
  deleteBusinessCredentials: async () => true,
}));

// Mock fetchUserAdAccounts
mock.module("@/lib/meta/ad-accounts", () => ({
  formatAdAccountId: (rawId: string) => {
    const trimmed = (rawId || "").trim();
    if (!trimmed) return "";
    return trimmed.startsWith("act_") ? trimmed : `act_${trimmed}`;
  },
  parseAccountStatus: (statusCode?: number) => {
    switch (statusCode) {
      case 1:
        return { label: "Active", isActive: true };
      case 2:
        return { label: "Disabled", isActive: false };
      case 3:
        return { label: "Unsettled", isActive: false };
      case 7:
        return { label: "Pending Review", isActive: false };
      case 101:
        return { label: "Closed", isActive: false };
      default:
        return {
          label: statusCode ? `Status: ${statusCode}` : "Unknown",
          isActive: false,
        };
    }
  },
  normalizeAdAccountsList: (list: any) => list || [],
  fetchUserAdAccounts: async () => ({
    success: true,
    adAccounts: [
      {
        id: "act_1001",
        accountId: "1001",
        name: "Main Marketing Account",
        accountStatus: 1,
        statusLabel: "Active",
        currency: "USD",
        isActive: true,
      },
    ],
  }),
}));

describe("Meta Ad Accounts & Disconnect API Routes", () => {
  describe("GET /api/whatsapp/ads/accounts", () => {
    it("returns the list of available ad accounts", async () => {
      const { GET } = await import("@/app/api/whatsapp/ads/accounts/route");
      const res = await GET();
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.adAccounts).toHaveLength(1);
      expect(data.adAccounts[0].id).toBe("act_1001");
      expect(data.currentAdAccountId).toBe("act_1001");
    });
  });

  describe("POST /api/whatsapp/ads/accounts", () => {
    it("rejects request with missing or empty adAccountId", async () => {
      const { POST } = await import("@/app/api/whatsapp/ads/accounts/route");

      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/ads/accounts",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
        }
      );

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain("valid Meta Ad Account ID");
    });

    it("saves formatted adAccountId successfully", async () => {
      const { POST } = await import("@/app/api/whatsapp/ads/accounts/route");

      const req = new NextRequest(
        "http://localhost:3000/api/whatsapp/ads/accounts",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ adAccountId: "99998888" }),
        }
      );

      const res = await POST(req);
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.adAccountId).toBe("act_99998888");
      expect(data.message).toContain("act_99998888");
    });
  });

  describe("POST /api/whatsapp/disconnect", () => {
    it("successfully disconnects user credentials", async () => {
      const { POST } = await import("@/app/api/whatsapp/disconnect/route");
      const res = await POST();
      const data = await res.json();

      expect(res.status).toBe(200);
      expect(data.success).toBe(true);
      expect(data.message).toContain("disconnected successfully");
    });
  });
});
