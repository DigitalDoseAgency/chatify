import { describe, expect, it } from "bun:test";
import { parseAccountSettingsUpdateEvent } from "@/lib/meta/whatsapp-messaging";

describe("Inbound Webhook Settings Ingestion (Ticket 04)", () => {
  it("safely extracts call_permission_mode from top-level value payload", () => {
    const samplePayload = {
      phone_number_id: "106540352242922",
      call_permission_mode: "OPT_IN",
      event: "CALL_PERMISSION_MODE_UPDATE",
      timestamp: 1731900000,
    };

    const parsed = parseAccountSettingsUpdateEvent(samplePayload);
    expect(parsed.callPermissionMode).toBe("OPT_IN");
    expect(parsed.phoneNumberId).toBe("106540352242922");
    expect(parsed.event).toBe("CALL_PERMISSION_MODE_UPDATE");
    expect(parsed.timestamp).toBe(1731900000);
  });

  it("safely extracts call_permission_mode from nested settings object", () => {
    const samplePayload = {
      phone_number_id: "106540352242922",
      settings: {
        call_permission_mode: "OPT_OUT",
      },
      event: "CALL_PERMISSION_MODE_UPDATE",
    };

    const parsed = parseAccountSettingsUpdateEvent(samplePayload);
    expect(parsed.callPermissionMode).toBe("OPT_OUT");
    expect(parsed.phoneNumberId).toBe("106540352242922");
  });

  it("extracts phone_number_id from metadata when provided in change value", () => {
    const samplePayload = {
      metadata: {
        phone_number_id: "98765432100",
        display_phone_number: "+16505551234",
      },
      call_permission_mode: "opt_in",
    };

    const parsed = parseAccountSettingsUpdateEvent(samplePayload);
    expect(parsed.phoneNumberId).toBe("98765432100");
    expect(parsed.callPermissionMode).toBe("OPT_IN");
  });

  it("handles null, undefined, and malformed inputs gracefully without throwing", () => {
    expect(parseAccountSettingsUpdateEvent(null)).toEqual({});
    expect(parseAccountSettingsUpdateEvent(undefined)).toEqual({});
    expect(parseAccountSettingsUpdateEvent("string" as any)).toEqual({});
    expect(parseAccountSettingsUpdateEvent(12345 as any)).toEqual({});
    expect(parseAccountSettingsUpdateEvent({})).toEqual({
      phoneNumberId: undefined,
      callPermissionMode: undefined,
      event: undefined,
      timestamp: undefined,
      rawSettings: {},
    });
  });

  it("normalizes call_permission_mode strings to uppercase", () => {
    const samplePayload = {
      call_permission_mode: "  opt_out  ",
    };

    const parsed = parseAccountSettingsUpdateEvent(samplePayload);
    expect(parsed.callPermissionMode).toBe("OPT_OUT");
  });
});
