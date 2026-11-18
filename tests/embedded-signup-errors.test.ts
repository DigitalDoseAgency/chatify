import { describe, expect, it } from "bun:test";
import { parseMetaError } from "@/lib/meta/profile";
import { translateMetaApiError } from "@/lib/meta/ads-orchestrator";

describe("Embedded Signup Collision Error Handling (Ticket 02)", () => {
  it("identifies code 3441069 as a phone collision error and returns actionable guidance", () => {
    const errorPayload = {
      error: {
        message: "The phone number is already registered on WhatsApp",
        code: 3441069,
        type: "OAuthException",
      },
    };

    const parsed = parseMetaError(errorPayload);
    expect(parsed.isPhoneCollision).toBe(true);
    expect(parsed.errorCode).toBe(3441069);
    expect(parsed.userMessage).toContain("active on personal WhatsApp or the WhatsApp Business mobile app");
    expect(parsed.userMessage).toContain("Delete Account");
  });

  it("identifies code 3441070 as a phone collision error and returns actionable guidance", () => {
    const errorPayload = {
      error: {
        message: "The phone number is already registered on WhatsApp",
        code: 3441070,
        type: "OAuthException",
      },
    };

    const parsed = parseMetaError(errorPayload);
    expect(parsed.isPhoneCollision).toBe(true);
    expect(parsed.errorCode).toBe(3441070);
    expect(parsed.userMessage).toContain("Delete Account");
  });

  it("identifies collision errors when code is present in error_subcode", () => {
    const errorPayload = {
      error: {
        message: "Registration conflict",
        code: 100,
        error_subcode: 3441069,
        type: "OAuthException",
      },
    };

    const parsed = parseMetaError(errorPayload);
    expect(parsed.isPhoneCollision).toBe(true);
    expect(parsed.errorSubcode).toBe(3441069);
    expect(parsed.userMessage).toContain("Delete Account");
  });

  it("identifies collision error when error code is formatted within raw message string", () => {
    const rawError = new Error("Meta registration failed with error 3441070: Number active on client app");

    const parsed = parseMetaError(rawError);
    expect(parsed.isPhoneCollision).toBe(true);
    expect(parsed.userMessage).toContain("Delete Account");
  });

  it("translates code 3441069 via translateMetaApiError in ads orchestrator", () => {
    const errorObj = {
      message: "Phone number already in use",
      code: 3441069,
    };

    const translated = translateMetaApiError(errorObj);
    expect(translated).toContain("already registered to a WhatsApp mobile account");
    expect(translated).toContain("Delete Account");
  });

  it("translates code 3441070 via translateMetaApiError in ads orchestrator", () => {
    const errorObj = {
      message: "Phone number already in use",
      code: 3441070,
    };

    const translated = translateMetaApiError(errorObj);
    expect(translated).toContain("already registered to a WhatsApp mobile account");
    expect(translated).toContain("Delete Account");
  });
});
