import { describe, it, expect, spyOn, beforeEach, afterEach, mock } from "bun:test";
import { NextRequest } from "next/server";
import * as auth from "@/lib/auth";
import * as metaClient from "@/lib/meta/client";

let lastUpsertData: any = null;
mock.module("@/lib/db/queries/business-credentials", () => ({
  upsertBusinessCredentials: async (data: any) => {
    lastUpsertData = data;
    return {
      id: "cred-new-1",
      userId: data.userId,
      wabaId: data.wabaId,
      phoneNumberId: data.phoneNumberId,
    };
  },
  saveBusinessCredentialsForUser: async (data: any) => {
    lastUpsertData = data;
    return {
      id: "cred-new-1",
      userId: data.userId,
      wabaId: data.wabaId,
      phoneNumberId: data.phoneNumberId,
    };
  },
  updateBusinessCredentials: async (data: any) => {
    lastUpsertData = data;
    return {
      id: "cred-new-1",
      userId: data.userId,
      wabaId: data.wabaId,
      phoneNumberId: data.phoneNumberId,
    };
  },
  getBusinessCredentialsByUserId: async () => null,
  getBusinessCredentialsByPhoneNumberId: async () => null,
  getBusinessCredentialsByWabaId: async () => null,
}));

// Import route after mock.module setup
import { POST } from "@/app/api/whatsapp/embedded-signup/route";

describe("Ticket 06: Backend Embedded Signup Token Exchange & Automated WABA Subscription", () => {
  let requireAuthSpy: any;
  let exchangeCodeSpy: any;
  let getLongLivedSpy: any;
  let fetchActualDataSpy: any;
  let getPhoneDetailsSpy: any;
  let subscribeWabaSpy: any;

  beforeEach(() => {
    lastUpsertData = null;

    requireAuthSpy = spyOn(auth, "requireAuth").mockResolvedValue({
      id: "user-tenant-xyz",
      email: "test@business.com",
      name: "Test Merchant",
    } as any);

    exchangeCodeSpy = spyOn(metaClient, "exchangeCodeForAccessToken").mockResolvedValue({
      access_token: "short-lived-token-abc",
      token_type: "bearer",
    } as any);

    getLongLivedSpy = spyOn(metaClient, "getLongLivedAccessToken").mockResolvedValue({
      access_token: "long-lived-token-60days",
      token_type: "bearer",
      expires_in: 5184000,
    } as any);

    getPhoneDetailsSpy = spyOn(metaClient, "getPhoneNumberDetails").mockResolvedValue({
      id: "phone-verified-111",
      display_phone_number: "+1 555-0199",
      verified_name: "Apex Business",
      messaging_limit_tier: "TIER_10K",
    } as any);

    subscribeWabaSpy = spyOn(metaClient, "subscribeWabaToApp").mockResolvedValue({
      success: true,
    });
  });

  afterEach(() => {
    requireAuthSpy?.mockRestore();
    exchangeCodeSpy?.mockRestore();
    getLongLivedSpy?.mockRestore();
    fetchActualDataSpy?.mockRestore();
    getPhoneDetailsSpy?.mockRestore();
    subscribeWabaSpy?.mockRestore();
  });

  it("rejects unauthenticated requests with HTTP 401", async () => {
    requireAuthSpy.mockResolvedValue(null as any);

    const req = new NextRequest("http://localhost:3000/api/whatsapp/embedded-signup", {
      method: "POST",
      body: JSON.stringify({ code: "code-test-123" }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(401);
    const body = await res.json();
    expect(body.success).toBe(false);
  });

  it("rejects requests missing the authorization code with HTTP 400", async () => {
    const req = new NextRequest("http://localhost:3000/api/whatsapp/embedded-signup", {
      method: "POST",
      body: JSON.stringify({}),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toContain("code");
  });

  it("successfully exchanges auth code, auto-subscribes WABA to webhooks, and persists business credentials", async () => {
    const req = new NextRequest("http://localhost:3000/api/whatsapp/embedded-signup", {
      method: "POST",
      body: JSON.stringify({
        code: "auth-code-valid-123",
        wabaId: "waba-999",
        phoneNumberId: "phone-verified-111",
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.wabaId).toBe("waba-999");
    expect(body.phoneNumberId).toBe("phone-verified-111");

    // Verified exchange with empty redirectUri
    expect(exchangeCodeSpy).toHaveBeenCalledWith("auth-code-valid-123", "");
    expect(getLongLivedSpy).toHaveBeenCalledWith("short-lived-token-abc");

    // Verified auto-subscription to WABA webhooks with 'messages' field
    expect(subscribeWabaSpy).toHaveBeenCalledWith("waba-999", "long-lived-token-60days", ["messages"]);

    // Verified persistence to database
    expect(lastUpsertData).toBeDefined();
    expect(lastUpsertData.userId).toBe("user-tenant-xyz");
    expect(lastUpsertData.wabaId).toBe("waba-999");
    expect(lastUpsertData.phoneNumberId).toBe("phone-verified-111");
    expect(lastUpsertData.accessToken).toBe("long-lived-token-60days");
    expect(lastUpsertData.messageLimitByMeta).toBe("TIER_10K");
  });

  it("automatically discovers WABA ID and Phone Number ID from Meta API when omitted in client payload", async () => {
    fetchActualDataSpy = spyOn(metaClient, "fetchActualWhatsAppAccountData").mockResolvedValue({
      wabaId: "discovered-waba-777",
      phoneNumberId: "discovered-phone-888",
      messageLimitByMeta: "TIER_1K",
    } as any);

    const req = new NextRequest("http://localhost:3000/api/whatsapp/embedded-signup", {
      method: "POST",
      body: JSON.stringify({
        code: "auth-code-discovery-456",
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.wabaId).toBe("discovered-waba-777");
    expect(body.phoneNumberId).toBe("discovered-phone-888");

    expect(fetchActualDataSpy).toHaveBeenCalledWith("long-lived-token-60days");
    expect(subscribeWabaSpy).toHaveBeenCalledWith("discovered-waba-777", "long-lived-token-60days", ["messages"]);
  });

  it("returns HTTP 500 when Meta token exchange fails", async () => {
    exchangeCodeSpy.mockRejectedValue(new Error("Code expired or invalid grant"));

    const req = new NextRequest("http://localhost:3000/api/whatsapp/embedded-signup", {
      method: "POST",
      body: JSON.stringify({
        code: "bad-code-999",
        wabaId: "waba-fail",
        phoneNumberId: "phone-fail",
      }),
      headers: { "Content-Type": "application/json" },
    });

    const res = await POST(req);
    expect(res.status).toBe(500);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toContain("Code expired or invalid grant");
  });
});
