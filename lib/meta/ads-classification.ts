/**
 * Client-safe utilities for Meta Ads classification and presentation.
 * This module has ZERO server or database dependencies so it is completely safe
 * to import inside "use client" components without pulling in Node/postgres modules.
 */

export interface AdClassificationInput {
  welcomeMessageType?: string | null;
  welcomeMessageData?: Record<string, unknown> | null;
  objective?: string | null;
  name?: string | null;
  headline?: string | null;
}

/**
 * Determines whether an ad entity represents a Click to WhatsApp campaign
 */
export function isClickToWhatsAppAd(ad: AdClassificationInput): boolean {
  if (ad.welcomeMessageType || ad.welcomeMessageData) {
    return true;
  }
  if (ad.objective === "OUTCOME_ENGAGEMENT") {
    return true;
  }
  const nameLower = (ad.name || "").toLowerCase();
  const headlineLower = (ad.headline || "").toLowerCase();
  if (nameLower.includes("whatsapp") || headlineLower.includes("whatsapp")) {
    return true;
  }
  return false;
}

/**
 * Returns a human-friendly label for Meta marketing objectives
 */
export function getObjectiveLabel(objective?: string | null): string {
  if (!objective) return "General Ad";
  switch (objective) {
    case "OUTCOME_ENGAGEMENT":
      return "WhatsApp Chat";
    case "OUTCOME_LEADS":
      return "Lead Generation";
    case "OUTCOME_SALES":
      return "Catalog & Sales";
    case "OUTCOME_TRAFFIC":
      return "Website Traffic";
    case "OUTCOME_AWARENESS":
      return "Brand Awareness";
    case "OUTCOME_APP_PROMOTION":
      return "App Promotion";
    default:
      return objective.replace("OUTCOME_", "").replace(/_/g, " ");
  }
}

/**
 * Canonical Meta Marketing API v26.0 Call-to-Action ("Add Button") Types
 * Supported across Click-to-WhatsApp and social feed ad creative units.
 */
export type MetaCallToActionType =
  | "WHATSAPP_MESSAGE"
  | "CHAT_WITH_US"
  | "CONTACT_US"
  | "ORDER_NOW"
  | "SHOP_NOW"
  | "GET_QUOTE"
  | "BOOK_NOW"
  | "LEARN_MORE"
  | "SIGN_UP"
  | "APPLY_NOW"
  | "NO_BUTTON";

export const VALID_META_CTA_TYPES: readonly MetaCallToActionType[] = [
  "WHATSAPP_MESSAGE",
  "CHAT_WITH_US",
  "CONTACT_US",
  "ORDER_NOW",
  "SHOP_NOW",
  "GET_QUOTE",
  "BOOK_NOW",
  "LEARN_MORE",
  "SIGN_UP",
  "APPLY_NOW",
  "NO_BUTTON",
] as const;

export interface MetaCallToActionOption {
  type: MetaCallToActionType;
  label: string;
  description: string;
  isWhatsAppDirect: boolean;
  supportedObjectives: string[];
}

export const META_CALL_TO_ACTION_OPTIONS: readonly MetaCallToActionOption[] = [
  {
    type: "WHATSAPP_MESSAGE",
    label: "Send WhatsApp Message",
    description: "Default WhatsApp conversation starter with green WhatsApp badge. Direct 1-on-1 chat in WhatsApp.",
    isWhatsAppDirect: true,
    supportedObjectives: [
      "OUTCOME_ENGAGEMENT",
      "OUTCOME_LEADS",
      "OUTCOME_SALES",
      "OUTCOME_TRAFFIC",
      "OUTCOME_AWARENESS",
    ],
  },
  {
    type: "CHAT_WITH_US",
    label: "Chat With Us",
    description: "Conversational prompt ideal for customer service, consulting, and real-time support.",
    isWhatsAppDirect: true,
    supportedObjectives: [
      "OUTCOME_ENGAGEMENT",
      "OUTCOME_LEADS",
      "OUTCOME_SALES",
    ],
  },
  {
    type: "CONTACT_US",
    label: "Contact Us",
    description: "Direct inquiry prompt for agencies, service businesses, and B2B consultations.",
    isWhatsAppDirect: true,
    supportedObjectives: [
      "OUTCOME_ENGAGEMENT",
      "OUTCOME_LEADS",
      "OUTCOME_TRAFFIC",
    ],
  },
  {
    type: "ORDER_NOW",
    label: "Order Now",
    description: "Direct commerce prompt for restaurants, food delivery, and immediate purchases.",
    isWhatsAppDirect: true,
    supportedObjectives: [
      "OUTCOME_SALES",
      "OUTCOME_ENGAGEMENT",
    ],
  },
  {
    type: "SHOP_NOW",
    label: "Shop Now",
    description: "E-commerce and retail prompt to browse catalogs, collections, and products.",
    isWhatsAppDirect: true,
    supportedObjectives: [
      "OUTCOME_SALES",
      "OUTCOME_ENGAGEMENT",
      "OUTCOME_TRAFFIC",
    ],
  },
  {
    type: "GET_QUOTE",
    label: "Get Quote",
    description: "High-intent lead generation prompt for estimates, custom projects, and pricing.",
    isWhatsAppDirect: true,
    supportedObjectives: [
      "OUTCOME_LEADS",
      "OUTCOME_ENGAGEMENT",
    ],
  },
  {
    type: "BOOK_NOW",
    label: "Book Now",
    description: "Appointment, booking, and reservation prompt for clinics, salons, and hospitality.",
    isWhatsAppDirect: true,
    supportedObjectives: [
      "OUTCOME_LEADS",
      "OUTCOME_SALES",
      "OUTCOME_ENGAGEMENT",
    ],
  },
  {
    type: "LEARN_MORE",
    label: "Learn More",
    description: "Universal discovery prompt; primary default for Website-to-WhatsApp landing pages.",
    isWhatsAppDirect: false,
    supportedObjectives: [
      "OUTCOME_TRAFFIC",
      "OUTCOME_ENGAGEMENT",
      "OUTCOME_AWARENESS",
      "OUTCOME_LEADS",
    ],
  },
  {
    type: "SIGN_UP",
    label: "Sign Up",
    description: "Registration prompt for webinars, events, memberships, newsletters, or courses.",
    isWhatsAppDirect: false,
    supportedObjectives: [
      "OUTCOME_LEADS",
      "OUTCOME_ENGAGEMENT",
      "OUTCOME_TRAFFIC",
    ],
  },
  {
    type: "APPLY_NOW",
    label: "Apply Now",
    description: "High-intent application prompt for jobs, loans, admissions, or programs.",
    isWhatsAppDirect: true,
    supportedObjectives: [
      "OUTCOME_LEADS",
      "OUTCOME_ENGAGEMENT",
    ],
  },
  {
    type: "NO_BUTTON",
    label: "No Button",
    description: "Clean organic-style ad presentation without an action button pill.",
    isWhatsAppDirect: false,
    supportedObjectives: [
      "OUTCOME_AWARENESS",
      "OUTCOME_ENGAGEMENT",
      "OUTCOME_TRAFFIC",
    ],
  },
] as const;

/**
 * Type guard for MetaCallToActionType
 */
export function isValidCallToActionType(type: unknown): type is MetaCallToActionType {
  return typeof type === "string" && (VALID_META_CTA_TYPES as readonly string[]).includes(type);
}

/**
 * Returns human-readable label for a CTA type
 */
export function getCallToActionLabel(type?: string | null): string {
  if (!type) return "Send WhatsApp Message";
  const found = META_CALL_TO_ACTION_OPTIONS.find((opt) => opt.type === type);
  return found ? found.label : type.replace(/_/g, " ");
}

/**
 * Resolves the recommended default CTA button for a given objective and modality
 */
export function getDefaultCallToAction(
  objective?: string | null,
  conversionModality?: string | null
): MetaCallToActionType {
  if (conversionModality === "WEBSITE_TO_WHATSAPP") {
    return "LEARN_MORE";
  }
  if (objective === "OUTCOME_SALES") {
    return "ORDER_NOW";
  }
  if (objective === "OUTCOME_LEADS") {
    return "GET_QUOTE";
  }
  if (objective === "OUTCOME_TRAFFIC") {
    return "LEARN_MORE";
  }
  return "WHATSAPP_MESSAGE";
}

/**
 * Returns supported CTA options for a given objective and modality,
 * sorting objective-compatible options to the top.
 */
export function getSupportedCallToActions(
  objective?: string | null,
  conversionModality?: string | null
): MetaCallToActionOption[] {
  const isWebsite = conversionModality === "WEBSITE_TO_WHATSAPP";
  const currentObjective = objective || (isWebsite ? "OUTCOME_TRAFFIC" : "OUTCOME_ENGAGEMENT");

  return META_CALL_TO_ACTION_OPTIONS.filter((opt) => {
    // For Website to WhatsApp, WHATSAPP_MESSAGE cannot direct to a website link with app_destination: WHATSAPP
    if (isWebsite && opt.type === "WHATSAPP_MESSAGE") {
      return false;
    }
    return true;
  }).sort((a, b) => {
    const aSupports = a.supportedObjectives.includes(currentObjective);
    const bSupports = b.supportedObjectives.includes(currentObjective);
    if (aSupports && !bSupports) return -1;
    if (!aSupports && bSupports) return 1;
    return 0;
  });
}

/**
 * Validates whether a CTA button is compatible with the given modality and objective
 */
export function validateCallToActionCompatibility(
  ctaType: string,
  objective?: string | null,
  conversionModality?: string | null
): { valid: boolean; reason?: string } {
  if (!isValidCallToActionType(ctaType)) {
    return {
      valid: false,
      reason: `Invalid call to action type "${ctaType}". Supported types are: ${VALID_META_CTA_TYPES.join(", ")}`,
    };
  }

  const isWebsite = conversionModality === "WEBSITE_TO_WHATSAPP";
  if (isWebsite && ctaType === "WHATSAPP_MESSAGE") {
    return {
      valid: false,
      reason:
        'The "Send WhatsApp Message" (WHATSAPP_MESSAGE) button requires a direct WhatsApp destination and cannot be used with Website-to-WhatsApp campaigns. Please select "Learn More", "Contact Us", or another website-compatible button.',
    };
  }

  return { valid: true };
}
