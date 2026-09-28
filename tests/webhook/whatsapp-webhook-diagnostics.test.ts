import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { NextRequest } from "next/server";
import { GET, POST } from "@/app/api/whatsapp/subscribe/route";
import * as auth from "@/lib/auth";
import * as credQueries from "@/lib/db/queries/business-credentials";
import * as metaClient from "@/lib/meta/client";
import * as metaProfile from "@/lib/meta/profile";

describe("WhatsApp Health & Webhook Diagnostics API (Ticket 04)", () => {
  let userSpy: any;
  let credSpy: any;
  let subStatusSpy: any;
  let overrideSpy: any;
  let phoneDetailsSpy: any;
  let subscribeAppSpy: any;
  let clearOverrideSpy: any;

  beforeEach(() => {
    userSpy = spyOn(auth, "getCurrentUser").mockResolvedValue({
      id: "user_test_123",
      email: "business@example.com",
      role: "business",
    } as any);

    credSpy = spyOn(credQueries, "getBusinessCredentialsByUserId").mockResolvedValue({
      id: "cred_123",
      userId: "user_test_123",
      wabaId: "waba_test_456",
      phoneNumberId: "phone_test_789",
      accessToken: "token_test_abc",
    } as any);

    subStatusSpy = spyOn(metaClient, "getWabaSubscriptions").mockResolvedValue({
      success: true,
      data: [{ whatsapp_business_api_data: { id: "app_1", name: "Portal" } }],
    } as any);

    overrideSpy = spyOn(metaClient, "getPhoneNumberWebhookOverride").mockResolvedValue({
      success: true,
      overrideCallbackUri: null,
    } as any);

    phoneDetailsSpy = spyOn(metaProfile, "getWhatsAppPhoneDetails").mockResolvedValue({
      displayPhoneNumber: "+15551234567",
      verifiedName: "Test Company",
      status: "CONNECTED",
      codeVerificationStatus: "VERIFIED",
    } as any);

    subscribeAppSpy = spyOn(metaClient, "subscribeWabaToApp").mockResolvedValue({
      success: true,
    } as any);

    clearOverrideSpy = spyOn(metaClient, "clearPhoneNumberWebhookOverride").mockResolvedValue({
      success: true,
    } as any);
  });

  afterEach(() => {
    userSpy?.mockRestore?.();
    credSpy?.mockRestore?.();
    subStatusSpy?.mockRestore?.();
    overrideSpy?.mockRestore?.();
    phoneDetailsSpy?.mockRestore?.();
    subscribeAppSpy?.mockRestore?.();
    clearOverrideSpy?.mockRestore?.();
  });

  it("GET /api/whatsapp/subscribe returns complete health diagnostics payload", async () => {
    const req = new NextRequest("http://localhost:3000/api/whatsapp/subscribe", {
      method: "GET",
    });

    const res = await GET(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.wabaId).toBe("waba_test_456");
    expect(json.phoneNumberId).toBe("phone_test_789");
    expect(json.isSubscribed).toBe(true);
    expect(json.phoneStatus?.status).toBe("CONNECTED");
    expect(json.phoneStatus?.displayPhoneNumber).toBe("+15551234567");
    expect(json.phoneOverride?.overrideCallbackUri).toBeNull();
    expect(json.appMode).toBeDefined();
    expect(json.appModeAdvisory).toBeDefined();
  });

  it("POST /api/whatsapp/subscribe with action: subscribe repairs subscription via subscribeWabaToApp", async () => {
    const req = new NextRequest("http://localhost:3000/api/whatsapp/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "subscribe" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);
    expect(subscribeAppSpy).toHaveBeenCalledWith("waba_test_456", "token_test_abc");
  });

  it("POST /api/whatsapp/subscribe with action: clear_overrides clears override and re-subscribes", async () => {
    const req = new NextRequest("http://localhost:3000/api/whatsapp/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "clear_overrides" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(200);

    const json = await res.json();
    expect(json.success).toBe(true);
    expect(clearOverrideSpy).toHaveBeenCalledWith("phone_test_789", "token_test_abc");
    expect(subscribeAppSpy).toHaveBeenCalledWith("waba_test_456", "token_test_abc");
  });
});
