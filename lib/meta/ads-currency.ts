/**
 * Meta Ads Currency & Budget Localization Helper
 *
 * Provides utilities to format monetary amounts according to the Meta Ad Account's
 * configured currency (e.g. INR ₹, USD $, EUR €, GBP £, AED, CAD, AUD, etc.)
 * rather than hardcoding USD ($).
 */

export interface CurrencyFormatOptions {
  showCode?: boolean; // Appends currency code, e.g. "₹500.00 INR"
  minimumFractionDigits?: number;
  maximumFractionDigits?: number;
}

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
  AED: "AED ",
  CAD: "CA$",
  AUD: "AU$",
  SGD: "S$",
  JPY: "¥",
  BRL: "R$",
  NZD: "NZ$",
  SAR: "SAR ",
  QAR: "QAR ",
  KWD: "KWD ",
  OMR: "OMR ",
  BHD: "BHD ",
  PKR: "Rs ",
  BDT: "৳",
  LKR: "Rs ",
  MYR: "RM ",
  THB: "฿",
  IDR: "Rp ",
  PHP: "₱",
  VND: "₫",
  ZAR: "R ",
};

/**
 * Returns the currency symbol for an ISO 4217 code (e.g. INR -> ₹, USD -> $)
 */
export function getCurrencySymbol(currency?: string | null): string {
  if (!currency) return "₹";
  const normalized = currency.trim().toUpperCase();
  return CURRENCY_SYMBOLS[normalized] || (normalized === "USD" ? "$" : `${normalized} `);
}

/**
 * Formats a monetary amount given in major currency units (e.g. 500 Rupees or 20 Dollars)
 */
export function formatCurrencyAmount(
  amount: number | string | null | undefined,
  currency?: string | null,
  options?: CurrencyFormatOptions
): string {
  const num = typeof amount === "string" ? parseFloat(amount) : (amount ?? 0);
  const safeNum = isNaN(num) ? 0 : num;
  const symbol = getCurrencySymbol(currency);
  const minDec = options?.minimumFractionDigits ?? 2;
  const maxDec = options?.maximumFractionDigits ?? 2;

  const formattedNumber = safeNum.toLocaleString("en-US", {
    minimumFractionDigits: minDec,
    maximumFractionDigits: maxDec,
  });

  const base = `${symbol}${formattedNumber}`;
  if (options?.showCode && currency) {
    return `${base} ${currency.trim().toUpperCase()}`;
  }
  return base;
}

/**
 * Formats a daily budget stored in the smallest currency unit (cents or paise)
 * into a localized currency string.
 *
 * In Meta Marketing API, daily_budget is always stored in integer smallest units:
 * - INR: 50000 paise -> ₹500.00
 * - USD: 2000 cents -> $20.00
 */
export function formatBudgetFromCents(
  centsOrPaise: number | null | undefined,
  currency?: string | null,
  options?: CurrencyFormatOptions
): string {
  if (centsOrPaise === null || centsOrPaise === undefined || isNaN(centsOrPaise)) {
    return "—";
  }

  const normalizedCurr = (currency || "INR").trim().toUpperCase();
  const isZeroDecimal = ["JPY", "KRW", "CLP", "VND", "PYG"].includes(normalizedCurr);
  const majorAmount = isZeroDecimal ? centsOrPaise : centsOrPaise / 100;

  return formatCurrencyAmount(majorAmount, normalizedCurr, options);
}

/**
 * Converts a major currency unit amount (e.g. 500 Rupees or 20 Dollars)
 * into Meta's smallest integer unit (e.g. 50000 paise or 2000 cents).
 */
export function convertMajorToSmallestUnit(
  amount: number | string | null | undefined,
  currency?: string | null
): number {
  const num = typeof amount === "string" ? parseFloat(amount) : (amount ?? 0);
  const safeNum = isNaN(num) || num < 0 ? 0 : num;
  const normalizedCurr = (currency || "INR").trim().toUpperCase();
  const isZeroDecimal = ["JPY", "KRW", "CLP", "VND", "PYG"].includes(normalizedCurr);
  return isZeroDecimal ? Math.round(safeNum) : Math.round(safeNum * 100);
}

/**
 * Converts Meta's smallest integer unit (cents/paise) back into a standard major unit decimal number.
 */
export function convertSmallestToMajorUnit(
  centsOrPaise: number | null | undefined,
  currency?: string | null
): number {
  if (centsOrPaise === null || centsOrPaise === undefined || isNaN(centsOrPaise)) {
    return 0;
  }
  const normalizedCurr = (currency || "INR").trim().toUpperCase();
  const isZeroDecimal = ["JPY", "KRW", "CLP", "VND", "PYG"].includes(normalizedCurr);
  return isZeroDecimal ? centsOrPaise : centsOrPaise / 100;
}


/**
 * Resolves the primary currency from an array of MetaAd entities.
 * Defaults to "INR" if no currency is found.
 */
export function resolvePrimaryCurrency(
  ads?: Array<{ currency?: string | null }>,
  fallback = "INR"
): string {
  if (!ads || ads.length === 0) return fallback;
  // Look for any non-USD currency first (e.g. INR)
  const nonUsd = ads.find((ad) => ad && ad.currency && ad.currency.trim().length > 0 && ad.currency.trim().toUpperCase() !== "USD");
  if (nonUsd?.currency) return nonUsd.currency.trim().toUpperCase();
  const found = ads.find((ad) => ad && ad.currency && ad.currency.trim().length > 0);
  return (found?.currency || fallback).trim().toUpperCase();
}

/**
 * Calculates estimated messaging fee savings under Meta's 72-hour zero-fee conversation window
 * based on regional conversation pricing cards (~₹4.50/convo in India, ~$0.05/convo in USD).
 */
export function calculateEstimatedConversationSavings(
  totalConversations: number,
  currency?: string | null
): number {
  const norm = (currency || "INR").trim().toUpperCase();
  const perConvoRate = norm === "INR" ? 4.5 : 0.05;
  return Number((totalConversations * perConvoRate).toFixed(2));
}
