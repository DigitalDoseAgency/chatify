import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import {
  getPhoneNumberWebhookOverride,
  clearPhoneNumberWebhookOverride,
} from "@/lib/meta/client";

describe("Webhook Overrides Inspection and Clearing (Unit Tests)", () => {
  let fetchSpy: any;

  beforeEach(() => {
    fetchSpy = spyOn(globalThis, "fetch");
  });

  afterEach(() => {
    fetchSpy?.mockRestore?.();
  });

  it("inspects phone number webhook override when configured", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "phone-12345",
        webhook_configuration: {
          application_id: "app-999",
          override_callback_uri: "https://legacy-crm.com/webhook",
          status: "ACTIVE",
        },
      }),
    });

    const res = await getPhoneNumberWebhookOverride("phone-12345", "token-abc");
    expect(res.success).toBe(true);
    expect(res.overrideCallbackUri).toBe("https://legacy-crm.com/webhook");
  });

  it("returns null overrideCallbackUri when no phone override is set", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({
        id: "phone-12345",
      }),
    });

    const res = await getPhoneNumberWebhookOverride("phone-12345", "token-abc");
    expect(res.success).toBe(true);
    expect(res.overrideCallbackUri).toBeNull();
  });

  it("clears phone number webhook override successfully via DELETE", async () => {
    fetchSpy.mockResolvedValue({
      ok: true,
      json: async () => ({
        success: true,
      }),
    });

    const res = await clearPhoneNumberWebhookOverride("phone-12345", "token-abc");
    expect(res.success).toBe(true);
    expect(fetchSpy).toHaveBeenCalled();
    const [callUrl, callInit] = fetchSpy.mock.calls[0];
    expect(callUrl).toContain("phone-12345/webhook_configuration");
    expect(callInit.method).toBe("DELETE");
  });
});
