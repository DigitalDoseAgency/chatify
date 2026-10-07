import { describe, it, expect, beforeEach, afterEach, spyOn } from "bun:test";
import { NextRequest } from "next/server";
import * as auth from "@/lib/auth";
import * as credQueries from "@/lib/db/queries/business-credentials";
import * as metaCommerce from "@/lib/meta/commerce-settings";

let mockCredState = {
  id: "cred-1",
  userId: "mock-user-123",
  phoneNumberId: "phone_12345",
  wabaId: "waba_12345",
  accessToken: "meta_access_token_123",
  metaAdsAccessToken: "meta_ads_token_123",
  isCartEnabled: false,
  isCatalogVisible: false,
};

describe("Ticket 02: WhatsApp Phone Number Commerce Settings API Seam", () => {
  let userSpy: any;
  let getCredsSpy: any;
  let updateCredsSpy: any;
  let getSettingsSpy: any;
  let updateSettingsSpy: any;

  beforeEach(() => {
    mockCredState.isCartEnabled = false;
    mockCredState.isCatalogVisible = false;

    userSpy = spyOn(auth, "getCurrentUser").mockResolvedValue({
      id: "mock-user-123",
      email: "business@example.com",
      role: "business",
    } as any);

    getCredsSpy = spyOn(credQueries, "getBusinessCredentialsByUserId").mockImplementation(
      async (userId: string) => ({
        ...mockCredState,
        userId,
      } as any)
    );

    updateCredsSpy = spyOn(credQueries, "updateBusinessCredentials").mockImplementation(
      async (id: any, data: any) => {
        mockCredState = { ...mockCredState, ...data };
        return mockCredState as any;
      }
    );

    getSettingsSpy = spyOn(metaCommerce, "getPhoneCommerceSettings").mockResolvedValue({
      success: true,
      isCartEnabled: true,
      isCatalogVisible: true,
    });

    updateSettingsSpy = spyOn(metaCommerce, "updatePhoneCommerceSettings").mockImplementation(
      async (phoneNumberId: string, token: string, settings: any) => ({
        success: true,
        isCartEnabled: settings.isCartEnabled ?? true,
        isCatalogVisible: settings.isCatalogVisible ?? true,
      })
    );
  });

  afterEach(() => {
    userSpy?.mockRestore?.();
    getCredsSpy?.mockRestore?.();
    updateCredsSpy?.mockRestore?.();
    getSettingsSpy?.mockRestore?.();
    updateSettingsSpy?.mockRestore?.();
  });

  it("GET /api/commerce-settings retrieves current settings", async () => {
    const { GET } = await import("@/app/api/commerce-settings/route");
    const req = new NextRequest("http://localhost:3000/api/commerce-settings");
    const res = await GET(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.isCartEnabled).toBe(true);
    expect(json.isCatalogVisible).toBe(true);
  });

  it("POST /api/commerce-settings updates toggles and updates local DB", async () => {
    const { POST } = await import("@/app/api/commerce-settings/route");
    const req = new NextRequest("http://localhost:3000/api/commerce-settings", {
      method: "POST",
      body: JSON.stringify({
        isCartEnabled: true,
        isCatalogVisible: false,
      }),
    });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.isCartEnabled).toBe(true);
    expect(json.isCatalogVisible).toBe(false);
    expect(mockCredState.isCartEnabled).toBe(true);
    expect(mockCredState.isCatalogVisible).toBe(false);
  });

  it("POST /api/commerce-settings rejects agents with 403 Forbidden", async () => {
    userSpy.mockResolvedValue({
      id: "agent-1",
      email: "agent@example.com",
      role: "agent",
      tenantUserId: "mock-user-123",
    } as any);

    const { POST } = await import("@/app/api/commerce-settings/route");
    const req = new NextRequest("http://localhost:3000/api/commerce-settings", {
      method: "POST",
      body: JSON.stringify({ isCartEnabled: true }),
    });
    const res = await POST(req);
    const json = await res.json();

    expect(res.status).toBe(403);
    expect(json.success).toBe(false);
  });
});
