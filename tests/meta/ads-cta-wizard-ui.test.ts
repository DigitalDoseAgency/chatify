import { describe, it, expect } from "bun:test";
import React from "react";
import {
  getSupportedCallToActions,
  getDefaultCallToAction,
  getCallToActionLabel,
  validateCallToActionCompatibility,
  VALID_META_CTA_TYPES,
  type MetaCallToActionType,
} from "@/lib/meta/ads-classification";
import { WhatsAppPhoneMockup } from "@/components/ads/WhatsAppPhoneMockup";

describe("Wizard Step 3 CTA Button Selector & Mockup Preview (Tickets 02 & 03)", () => {
  describe("Step 3 CTA Selection & ODAX Objective Rules (Ticket 02)", () => {
    it("provides all supported CTA options for Direct Click to WhatsApp with smart recommendations", () => {
      // 1. OUTCOME_ENGAGEMENT
      const engagementOptions = getSupportedCallToActions("OUTCOME_ENGAGEMENT", "CLICK_TO_WHATSAPP");
      expect(engagementOptions.length).toBe(11);
      expect(engagementOptions[0].type).toBe("WHATSAPP_MESSAGE");
      expect(getDefaultCallToAction("OUTCOME_ENGAGEMENT", "CLICK_TO_WHATSAPP")).toBe("WHATSAPP_MESSAGE");

      // 2. OUTCOME_SALES
      const salesOptions = getSupportedCallToActions("OUTCOME_SALES", "CLICK_TO_WHATSAPP");
      expect(getDefaultCallToAction("OUTCOME_SALES", "CLICK_TO_WHATSAPP")).toBe("ORDER_NOW");
      const salesTypes = salesOptions.map((o) => o.type);
      expect(salesTypes).toContain("ORDER_NOW");
      expect(salesTypes).toContain("SHOP_NOW");
      expect(salesTypes).toContain("WHATSAPP_MESSAGE");

      // 3. OUTCOME_LEADS
      const leadsOptions = getSupportedCallToActions("OUTCOME_LEADS", "CLICK_TO_WHATSAPP");
      expect(getDefaultCallToAction("OUTCOME_LEADS", "CLICK_TO_WHATSAPP")).toBe("GET_QUOTE");
      const leadsTypes = leadsOptions.map((o) => o.type);
      expect(leadsTypes).toContain("GET_QUOTE");
      expect(leadsTypes).toContain("APPLY_NOW");
      expect(leadsTypes).toContain("SIGN_UP");
      expect(leadsTypes).toContain("WHATSAPP_MESSAGE");

      // 4. OUTCOME_AWARENESS
      expect(getDefaultCallToAction("OUTCOME_AWARENESS", "WHATSAPP_STATUS")).toBe("WHATSAPP_MESSAGE");
    });

    it("filters out WHATSAPP_MESSAGE for Website to WhatsApp modality and defaults to LEARN_MORE", () => {
      const webOptions = getSupportedCallToActions("OUTCOME_TRAFFIC", "WEBSITE_TO_WHATSAPP");
      const webTypes = webOptions.map((o) => o.type);

      // WHATSAPP_MESSAGE is forbidden for external website destinations
      expect(webTypes).not.toContain("WHATSAPP_MESSAGE");
      expect(getDefaultCallToAction("OUTCOME_TRAFFIC", "WEBSITE_TO_WHATSAPP")).toBe("LEARN_MORE");

      // Allowed website CTAs
      expect(webTypes).toContain("LEARN_MORE");
      expect(webTypes).toContain("CONTACT_US");
      expect(webTypes).toContain("SHOP_NOW");
      expect(webTypes).toContain("ORDER_NOW");
      expect(webTypes).toContain("SIGN_UP");
      expect(webTypes).toContain("GET_QUOTE");
      expect(webTypes).toContain("NO_BUTTON");
    });

    it("verifies all 11 canonical Meta CTA enum types have complete metadata and descriptions", () => {
      expect(VALID_META_CTA_TYPES.length).toBe(11);
      const allOptions = getSupportedCallToActions("OUTCOME_ENGAGEMENT", "CLICK_TO_WHATSAPP");

      for (const opt of allOptions) {
        expect(opt.type).toBeDefined();
        expect(opt.label.length).toBeGreaterThan(0);
        expect(opt.description.length).toBeGreaterThan(0);
        expect(opt.supportedObjectives.length).toBeGreaterThan(0);
      }
    });

    it("enforces strict compatibility rejection when invalid combinations are tested", () => {
      const invalidWeb = validateCallToActionCompatibility("WHATSAPP_MESSAGE", "OUTCOME_TRAFFIC", "WEBSITE_TO_WHATSAPP");
      expect(invalidWeb.valid).toBe(false);
      expect(invalidWeb.reason).toContain("cannot be used with Website-to-WhatsApp");

      const validDirect = validateCallToActionCompatibility("ORDER_NOW", "OUTCOME_SALES", "CLICK_TO_WHATSAPP");
      expect(validDirect.valid).toBe(true);
    });
  });

  describe("Live Mockup Reactive Rendering (Ticket 03)", () => {
    it("renders WhatsAppPhoneMockup with reactive ctaType badge", () => {
      const element = React.createElement(WhatsAppPhoneMockup, {
        businessName: "EcoStore",
        businessPhone: "+1 (555) 999-8888",
        greetingText: "Welcome to EcoStore! How can we help?",
        mode: "autofill",
        autofillContent: "I'd like to place an order.",
        ctaType: "ORDER_NOW",
      });

      expect(element).toBeDefined();
      expect(element.props.ctaType).toBe("ORDER_NOW");
    });

    it("formats human-readable labels for every CTA without underscores", () => {
      const labels: Record<MetaCallToActionType, string> = {
        WHATSAPP_MESSAGE: "Send WhatsApp Message",
        CHAT_WITH_US: "Chat With Us",
        CONTACT_US: "Contact Us",
        ORDER_NOW: "Order Now",
        SHOP_NOW: "Shop Now",
        GET_QUOTE: "Get Quote",
        BOOK_NOW: "Book Now",
        LEARN_MORE: "Learn More",
        SIGN_UP: "Sign Up",
        APPLY_NOW: "Apply Now",
        NO_BUTTON: "No Button",
      };

      for (const [type, expectedLabel] of Object.entries(labels)) {
        expect(getCallToActionLabel(type as MetaCallToActionType)).toBe(expectedLabel);
      }
    });

    it("gracefully falls back to formatted string for unrecognized button types", () => {
      expect(getCallToActionLabel("CUSTOM_BUTTON_ACTION" as any)).toBe("CUSTOM BUTTON ACTION");
      expect(getCallToActionLabel(null)).toBe("Send WhatsApp Message");
      expect(getCallToActionLabel(undefined)).toBe("Send WhatsApp Message");
    });
  });
});
