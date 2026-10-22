/**
 * Platform Refund & Cancellation Policy Definitions & Helpers
 * DigitalDose / Chatify WhatsApp Business Platform SaaS
 */

export const REFUND_POLICY_CONFIG = {
  platformName: "Chatify",
  entityName: "DigitalDose Agency",
  supportEmail: "info@digitaldose.in",
  satisfactionGuaranteeDays: 7,
  mandateVerificationFeePaise: 200, // ₹2.00 refundable authorization
  processingTimeframeDays: "5 to 7 business days",
  gateway: "Razorpay",
  governingRegulation: "Reserve Bank of India (RBI) e-Mandate Framework",
} as const;

export type RefundExemptionCode =
  | "meta_usage_charges"
  | "tos_violation"
  | "outside_window";

/**
 * Checks whether an initial paid subscription charge falls within the 7-day refund window.
 */
export function isEligibleForInitialRefund(
  subscriptionCreatedAt: Date | string,
  now: Date = new Date(),
): boolean {
  const createdMs =
    typeof subscriptionCreatedAt === "string"
      ? new Date(subscriptionCreatedAt).getTime()
      : subscriptionCreatedAt.getTime();
  const nowMs = now.getTime();
  const diffDays = (nowMs - createdMs) / (1000 * 60 * 60 * 24);

  return diffDays <= REFUND_POLICY_CONFIG.satisfactionGuaranteeDays;
}

/**
 * Returns canonical explanation for non-refundable charges.
 */
export function getRefundExemptionReason(code: RefundExemptionCode): string {
  switch (code) {
    case "meta_usage_charges":
      return "Meta WhatsApp Conversation charges are billed directly by Meta Platforms, Inc. under the WhatsApp Business Terms of Service. Chatify acts solely as an API interface with zero markup and cannot issue refunds for Meta consumption fees.";
    case "tos_violation":
      return "Accounts suspended or terminated due to violations of the Meta Commerce Policy, WhatsApp Business Messaging Policy (such as spam, unsolicited broadcasts, or illegal goods) are strictly ineligible for refunds.";
    case "outside_window":
      return "The request was submitted outside our standard 7-day window following the initial billing charge.";
    default:
      return "This charge is non-refundable under platform policy.";
  }
}

/**
 * Formats an amount in paise to Indian Rupee (INR) string.
 */
export function formatRefundAmountPaise(amountInPaise: number): string {
  const rupees = amountInPaise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(rupees);
}
