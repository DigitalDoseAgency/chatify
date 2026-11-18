import { describe, expect, it } from "bun:test";
import {
  META_API_VERSION,
  resolveMetaMessagingEndpoint,
} from "@/lib/meta/constants";

describe("Meta API Gateway & Version Conformance (Ticket 01)", () => {
  it("defaults to v27.0 for the active Meta Graph API version", () => {
    // Before implementation, this will fail if META_API_VERSION is still v26.0
    expect(META_API_VERSION).toBe("v27.0");
  });

  it("constructs standard Cloud API v27.0 messages endpoint for transactional/utility templates and text messages", () => {
    const phoneNumberId = "10987654321";
    const endpoint = resolveMetaMessagingEndpoint(
      phoneNumberId,
      "UTILITY",
      true
    );

    expect(endpoint).toBe(
      "https://graph.facebook.com/v27.0/10987654321/messages"
    );
  });

  it("constructs dedicated Marketing Messages endpoint for MARKETING templates under v27.0", () => {
    const phoneNumberId = "10987654321";
    const endpoint = resolveMetaMessagingEndpoint(
      phoneNumberId,
      "MARKETING",
      true
    );

    expect(endpoint).toBe(
      "https://graph.facebook.com/v27.0/10987654321/marketing_messages"
    );
  });

  it("constructs standard messages endpoint for non-template free-form messages under v27.0", () => {
    const phoneNumberId = "10987654321";
    const endpoint = resolveMetaMessagingEndpoint(
      phoneNumberId,
      undefined,
      false
    );

    expect(endpoint).toBe(
      "https://graph.facebook.com/v27.0/10987654321/messages"
    );
  });

  it("respects custom apiVersion parameter override when supplied", () => {
    const phoneNumberId = "10987654321";
    const customEndpoint = resolveMetaMessagingEndpoint(
      phoneNumberId,
      "MARKETING",
      true,
      "v28.0"
    );

    expect(customEndpoint).toBe(
      "https://graph.facebook.com/v28.0/10987654321/marketing_messages"
    );
  });

  it("ensures outbound endpoints conform to single-node structure without legacy multi-ID query syntax", () => {
    const phoneNumberId = "10987654321";
    const endpoint = resolveMetaMessagingEndpoint(
      phoneNumberId,
      "MARKETING",
      true
    );

    const url = new URL(endpoint);
    expect(url.pathname.startsWith("/v27.0/")).toBe(true);
    expect(url.searchParams.has("ids")).toBe(false);
    expect(url.searchParams.has("method")).toBe(false);
  });
});
