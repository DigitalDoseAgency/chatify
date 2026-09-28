/**
 * WhatsApp Business Profile Validation according to Meta Cloud API specifications
 */

export const META_VERTICALS = [
  "UNDEFINED",
  "OTHER",
  "AUTO",
  "BEAUTY",
  "APPAREL",
  "EDU",
  "ENTERTAIN",
  "EVENT_PLAN",
  "FINANCE",
  "GROCERY",
  "GOVT",
  "HOTEL",
  "HEALTH",
  "NONPROFIT",
  "PROF_SERVICES",
  "RETAIL",
  "TRAVEL",
  "RESTAURANT",
  "NOT_A_BIZ",
] as const;

export type MetaVertical = (typeof META_VERTICALS)[number];

export const VERTICAL_LABELS: Record<MetaVertical, string> = {
  UNDEFINED: "Select Category",
  OTHER: "Other",
  AUTO: "Automotive",
  BEAUTY: "Beauty, Cosmetic & Personal Care",
  APPAREL: "Clothing & Apparel",
  EDU: "Education",
  ENTERTAIN: "Entertainment",
  EVENT_PLAN: "Event Planning & Service",
  FINANCE: "Finance & Banking",
  GROCERY: "Grocery & Convenience Store",
  GOVT: "Public & Government Service",
  HOTEL: "Hotel & Lodging",
  HEALTH: "Medical & Health",
  NONPROFIT: "Nonprofit Organization",
  PROF_SERVICES: "Professional Services",
  RETAIL: "Retail & Shopping",
  TRAVEL: "Travel & Transportation",
  RESTAURANT: "Restaurant & Food",
  NOT_A_BIZ: "Not a Business",
};

export interface ProfileInputValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
  sanitized: {
    about?: string;
    description?: string;
    address?: string;
    email?: string;
    vertical?: MetaVertical;
    websites?: string[];
  };
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export function validateProfileInput(
  input: Record<string, unknown>,
): ProfileInputValidationResult {
  const errors: Record<string, string> = {};
  const sanitized: ProfileInputValidationResult["sanitized"] = {};

  // 1. About (max 139 chars)
  if (input.about !== undefined && input.about !== null) {
    const aboutStr = String(input.about).trim();
    if (aboutStr.length > 139) {
      errors.about = "About text must be 139 characters or less.";
    } else {
      sanitized.about = aboutStr;
    }
  }

  // 2. Description (max 512 chars)
  if (input.description !== undefined && input.description !== null) {
    const descStr = String(input.description).trim();
    if (descStr.length > 512) {
      errors.description = "Description must be 512 characters or less.";
    } else {
      sanitized.description = descStr;
    }
  }

  // 3. Address (max 256 chars)
  if (input.address !== undefined && input.address !== null) {
    const addrStr = String(input.address).trim();
    if (addrStr.length > 256) {
      errors.address = "Address must be 256 characters or less.";
    } else {
      sanitized.address = addrStr;
    }
  }

  // 4. Email (max 128 chars, valid format if not empty)
  if (input.email !== undefined && input.email !== null) {
    const emailStr = String(input.email).trim();
    if (emailStr.length > 0) {
      if (emailStr.length > 128) {
        errors.email = "Email must be 128 characters or less.";
      } else if (!EMAIL_REGEX.test(emailStr)) {
        errors.email = "Please provide a valid email address.";
      } else {
        sanitized.email = emailStr;
      }
    } else {
      sanitized.email = "";
    }
  }

  // 5. Vertical (must be in META_VERTICALS)
  if (input.vertical !== undefined && input.vertical !== null) {
    const vertStr = String(input.vertical).trim().toUpperCase();
    if (vertStr.length > 0) {
      if (!META_VERTICALS.includes(vertStr as MetaVertical)) {
        errors.vertical = "Invalid business category.";
      } else {
        sanitized.vertical = vertStr as MetaVertical;
      }
    }
  }

  // 6. Websites (array of up to 2 items, each max 256 chars, valid URLs)
  if (input.websites !== undefined && input.websites !== null) {
    if (!Array.isArray(input.websites)) {
      errors.websites = "Websites must be an array of URLs.";
    } else {
      const cleanedWebsites: string[] = [];
      const rawList = input.websites as unknown[];

      if (rawList.length > 2) {
        errors.websites = "Meta supports a maximum of 2 websites.";
      } else {
        for (let i = 0; i < rawList.length; i++) {
          let urlStr = String(rawList[i] || "").trim();
          if (!urlStr) continue;

          // Auto-prepend https:// if missing protocol
          if (!urlStr.startsWith("http://") && !urlStr.startsWith("https://")) {
            urlStr = `https://${urlStr}`;
          }

          if (urlStr.length > 256) {
            errors.websites = `Website ${i + 1} exceeds 256 characters.`;
            break;
          }

          if (!URL_REGEX.test(urlStr)) {
            errors.websites = `Website "${rawList[i]}" is not a valid URL.`;
            break;
          }

          cleanedWebsites.push(urlStr);
        }
      }

      if (!errors.websites) {
        sanitized.websites = cleanedWebsites;
      }
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized,
  };
}

export const ALLOWED_IMAGE_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
];

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateProfilePictureFile(
  mimeType: string,
  sizeBytes: number,
): { isValid: boolean; error?: string } {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(mimeType.toLowerCase())) {
    return {
      isValid: false,
      error: "Only JPG and PNG image formats are supported by Meta WhatsApp Cloud API.",
    };
  }

  if (sizeBytes > MAX_IMAGE_SIZE_BYTES) {
    return {
      isValid: false,
      error: "Image file size exceeds the 5MB maximum limit.",
    };
  }

  if (sizeBytes < 100) {
    return {
      isValid: false,
      error: "Image file is empty or corrupted.",
    };
  }

  return { isValid: true };
}

/**
 * Validates a proposed WhatsApp Business display name according to Meta guidelines.
 * - Length: 2 to 100 characters.
 * - Must not be solely punctuation or symbols.
 * - Must not contain URLs.
 */
export function validateDisplayName(name: unknown): {
  isValid: boolean;
  sanitized: string;
  error?: string;
} {
  if (typeof name !== "string") {
    return { isValid: false, sanitized: "", error: "Display name must be a text string." };
  }

  const trimmed = name.trim();

  if (trimmed.length < 2) {
    return {
      isValid: false,
      sanitized: trimmed,
      error: "Display name must be at least 2 characters long.",
    };
  }

  if (trimmed.length > 100) {
    return {
      isValid: false,
      sanitized: trimmed,
      error: "Display name cannot exceed 100 characters.",
    };
  }

  // Check if contains URLs
  if (/https?:\/\/|www\./i.test(trimmed)) {
    return {
      isValid: false,
      sanitized: trimmed,
      error: "Display name must not contain website URLs or domain names.",
    };
  }

  // Must contain at least one letter or alphanumeric character
  if (!/[a-zA-Z0-9\u00C0-\u024F\u1E00-\u1EFF\u0600-\u06FF\u0900-\u097F\u4E00-\u9FFF]/i.test(trimmed)) {
    return {
      isValid: false,
      sanitized: trimmed,
      error: "Display name must contain alphanumeric business lettering.",
    };
  }

  return { isValid: true, sanitized: trimmed };
}

/**
 * Validates the 6-digit two-factor registration PIN required by Meta after display name approval.
 */
export function validateTwoFactorPin(pin: unknown): {
  isValid: boolean;
  sanitized: string;
  error?: string;
} {
  if (typeof pin !== "string" && typeof pin !== "number") {
    return { isValid: false, sanitized: "", error: "PIN must be a 6-digit number." };
  }

  const pinStr = String(pin).trim();

  if (!/^\d{6}$/.test(pinStr)) {
    return {
      isValid: false,
      sanitized: pinStr,
      error: "Registration PIN must be exactly 6 numeric digits.",
    };
  }

  return { isValid: true, sanitized: pinStr };
}

