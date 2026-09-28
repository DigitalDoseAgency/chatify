import { z } from "zod";

/**
 * Supported ISO 3166-1 alpha-2 country codes type
 */
export type CountryCode = string;

/**
 * Phone number validation and normalization utility (Zero-dependency pure TypeScript)
 */
export interface NormalizedPhoneResult {
  isValid: boolean;
  e164: string; // e.g. "+919876543210"
  digitsOnly: string; // e.g. "919876543210"
}

// Common international dial codes
const DIAL_CODES: Record<string, string> = {
  IN: "91",
  US: "1",
  CA: "1",
  GB: "44",
  UK: "44",
  AE: "971",
  SA: "966",
  AU: "61",
  SG: "65",
  MY: "60",
  ID: "62",
  DE: "49",
  FR: "33",
  IT: "39",
  ES: "34",
  BR: "55",
  ZA: "27",
  PK: "92",
  BD: "880",
  NG: "234",
  KE: "254",
  PH: "63",
};

/**
 * Normalize and validate phone numbers into standard E.164 without external libraries.
 * Handles international prefixes (+, 00), domestic prefixes (0), standard national lengths,
 * and valid ITU-T E.164 structure (7 to 15 digits).
 */
export function normalizePhoneNumber(
  rawPhone: string | null | undefined,
  defaultCountry: CountryCode = "IN",
): NormalizedPhoneResult {
  if (!rawPhone || typeof rawPhone !== "string") {
    return { isValid: false, e164: "", digitsOnly: "" };
  }

  const trimmed = rawPhone.trim();
  if (!trimmed) {
    return { isValid: false, e164: "", digitsOnly: "" };
  }

  // Check if starts with explicit '+' or international '00'
  const hasLeadingPlus = trimmed.startsWith("+");
  const hasLeading00 = trimmed.startsWith("00");

  // Extract digits only
  let digits = trimmed.replace(/\D/g, "");

  if (hasLeading00) {
    digits = digits.slice(2);
  }

  if (!digits) {
    return { isValid: false, e164: "", digitsOnly: "" };
  }

  const defaultDialCode = DIAL_CODES[defaultCountry.toUpperCase()] || "91";

  // If phone had explicit '+' or '00', keep digits as-is with country code
  if (hasLeadingPlus || hasLeading00) {
    const isValid = digits.length >= 7 && digits.length <= 15;
    return {
      isValid,
      e164: isValid ? `+${digits}` : "",
      digitsOnly: digits,
    };
  }

  // If no leading '+' was provided:
  // 1. Remove single leading trunk prefix '0' (e.g. 09876543210 -> 9876543210)
  if (digits.startsWith("0") && digits.length > 10) {
    digits = digits.slice(1);
  }

  // 2. If 10 digits (standard Indian / US national number):
  if (digits.length === 10) {
    digits = `${defaultDialCode}${digits}`;
  } else if (digits.length < 7 || digits.length > 15) {
    return {
      isValid: false,
      e164: "",
      digitsOnly: digits,
    };
  }

  // Valid E.164 ITU-T standards: 7 to 15 digits, cannot be all identical digits
  const isAllSame = /^(\d)\1+$/.test(digits);
  const isValid = digits.length >= 7 && digits.length <= 15 && !isAllSame;

  return {
    isValid,
    e164: isValid ? `+${digits}` : "",
    digitsOnly: digits,
  };
}

/**
 * Sanitize strings to protect against CSV / Spreadsheet Formula Injection (=, +, -, @, \t, \r)
 */
export function sanitizeCsvField(val: unknown): string {
  if (val === null || val === undefined) return "";
  let str = String(val).trim();
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return str;
}

// ============================================================================
// ZOD SCHEMAS
// ============================================================================

export const contactGenderEnum = z
  .enum(["male", "female", "other"])
  .nullable()
  .optional();

export const createContactSchema = z.object({
  name: z.string().trim().max(255).optional().nullable(),
  phoneNumber: z
    .string()
    .trim()
    .min(5, "Phone number is required")
    .max(30, "Phone number is too long"),
  category: z.string().trim().max(255).optional().nullable().or(z.literal("")),
  age: z
    .union([
      z.number().int().min(0).max(150),
      z.string().regex(/^\d+$/).transform(Number),
    ])
    .optional()
    .nullable()
    .or(z.literal("")),
  gender: contactGenderEnum,
  location: z.string().trim().max(255).optional().nullable().or(z.literal("")),
  company: z.string().trim().max(255).optional().nullable().or(z.literal("")),
});

export const updateContactSchema = createContactSchema.partial();

export const contactsQuerySchema = z.object({
  page: z
    .union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
    .optional()
    .default(1)
    .refine((v) => v >= 1, "Page must be >= 1"),
  pageSize: z
    .union([z.number(), z.string().regex(/^\d+$/).transform(Number)])
    .optional()
    .default(20)
    .refine((v) => v >= 1 && v <= 100, "Page size must be between 1 and 100"),
  search: z.string().trim().optional(),
  category: z.string().trim().optional(),
  gender: z.enum(["male", "female", "other", "all"]).optional(),
  sortField: z
    .enum(["createdAt", "name", "phoneNumber"])
    .optional()
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).optional().default("desc"),
});

export const bulkDeleteSchema = z.object({
  ids: z
    .array(z.string().uuid("Invalid contact ID"))
    .min(1, "At least one ID is required"),
});

export const bulkUpdateSchema = z.object({
  ids: z
    .array(z.string().uuid("Invalid contact ID"))
    .min(1, "At least one ID is required"),
  category: z.string().trim().max(255).optional(),
});

export type CreateContactInput = z.infer<typeof createContactSchema>;
export type UpdateContactInput = z.infer<typeof updateContactSchema>;
export type ContactsQueryInput = z.infer<typeof contactsQuerySchema>;
export type BulkDeleteInput = z.infer<typeof bulkDeleteSchema>;
export type BulkUpdateInput = z.infer<typeof bulkUpdateSchema>;
