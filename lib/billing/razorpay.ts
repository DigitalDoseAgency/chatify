import crypto from "crypto";

export interface RazorpayPlanParams {
  name: string;
  description?: string | null;
  price: number | string; // in major units (e.g. 999.00 INR)
  currency?: string;
  billingCycle?: "monthly" | "yearly" | "one_time";
}

export interface RazorpaySubscriptionAddon {
  item: {
    name: string;
    amount: number; // in currency subunits (e.g. 200 paise = ₹2.00)
    currency: string;
    description?: string;
  };
}

export interface RazorpaySubscriptionParams {
  planId: string;
  totalCount?: number;
  quantity?: number;
  customerNotify?: 0 | 1;
  startAt?: number; // epoch timestamp in seconds
  addons?: RazorpaySubscriptionAddon[];
  notes?: Record<string, string>;
}

/**
 * Returns basic auth header for Razorpay API calls
 */
function getAuthHeader(): string | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    return null;
  }
  const token = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  return `Basic ${token}`;
}

/**
 * Creates a Plan entity on Razorpay (POST /v1/plans)
 * Razorpay plans define the recurring billing interval and amount in paise.
 */
export async function createRazorpayPlan(
  params: RazorpayPlanParams
): Promise<{ id: string; [key: string]: unknown } | null> {
  const auth = getAuthHeader();
  if (!auth) {
    console.warn("[createRazorpayPlan] Missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET in environment.");
    return null;
  }

  const numericPrice = typeof params.price === "string" ? parseFloat(params.price) : params.price;
  if (isNaN(numericPrice) || numericPrice <= 0) {
    // Free tiers do not need a Razorpay plan entity
    return null;
  }

  // Convert amount to smallest currency unit (paise for INR)
  const amountInPaise = Math.round(numericPrice * 100);

  // Map billing cycle to Razorpay period and interval
  let period: "monthly" | "yearly" = "monthly";
  let interval = 1;

  if (params.billingCycle === "yearly") {
    period = "yearly";
    interval = 1;
  } else {
    period = "monthly";
    interval = 1;
  }

  const payload = {
    period,
    interval,
    item: {
      name: params.name,
      amount: amountInPaise,
      currency: (params.currency || "INR").toUpperCase(),
      description: params.description || `Subscription to ${params.name}`,
    },
  };

  try {
    const res = await fetch("https://api.razorpay.com/v1/plans", {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      console.error("[createRazorpayPlan] Razorpay API Error:", data.error || data);
      return null;
    }

    return data;
  } catch (err) {
    console.error("[createRazorpayPlan] Network or execution error:", err);
    return null;
  }
}

/**
 * Creates a Subscription on Razorpay (POST /v1/subscriptions)
 * Used for mandate initialization via Checkout.
 */
export async function createRazorpaySubscription(
  params: RazorpaySubscriptionParams
): Promise<{
  id?: string;
  short_url?: string;
  error?: {
    code?: string;
    description?: string;
    field?: string;
    source?: string;
    step?: string;
    reason?: string;
  };
  [key: string]: unknown;
} | null> {
  const auth = getAuthHeader();
  if (!auth) {
    console.warn("[createRazorpaySubscription] Missing credentials.");
    return {
      error: {
        code: "AUTH_MISSING",
        description: "Missing RAZORPAY_KEY_ID or RAZORPAY_KEY_SECRET in environment.",
      },
    };
  }

  const payload: Record<string, unknown> = {
    plan_id: params.planId,
    total_count: params.totalCount || 120, // default up to 10 years for monthly
    quantity: params.quantity || 1,
    customer_notify: params.customerNotify !== undefined ? params.customerNotify : 1,
  };

  if (params.startAt) {
    payload.start_at = params.startAt;
  }

  if (params.addons && params.addons.length > 0) {
    payload.addons = params.addons;
  }

  if (params.notes) {
    payload.notes = params.notes;
  }

  try {
    const res = await fetch("https://api.razorpay.com/v1/subscriptions", {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      console.error("[createRazorpaySubscription] Razorpay API Error:", data.error || data);
      return {
        error: data.error || {
          code: "API_ERROR",
          description: `Razorpay API error (HTTP ${res.status})`,
        },
      };
    }

    return data;
  } catch (err: any) {
    console.error("[createRazorpaySubscription] Network error:", err);
    return {
      error: {
        code: "NETWORK_ERROR",
        description: err?.message || "Network error connecting to Razorpay",
      },
    };
  }
}

/**
 * Validates Razorpay Webhook signature using HMAC-SHA256
 */
export function verifyRazorpayWebhookSignature(
  rawBody: string,
  signature: string,
  secret: string
): boolean {
  if (!rawBody || !signature || !secret) return false;
  try {
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(rawBody)
      .digest("hex");
    const bufA = Buffer.from(expectedSignature);
    const bufB = Buffer.from(signature);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch (err) {
    console.error("[verifyRazorpayWebhookSignature] Signature verification error:", err);
    return false;
  }
}

/**
 * Validates Checkout payment/mandate signature
 * razorpay_payment_id + "|" + razorpay_subscription_id signed with key_secret
 */
export function verifyRazorpayMandateSignature(params: {
  razorpayPaymentId: string;
  razorpaySubscriptionId: string;
  razorpaySignature: string;
  keySecret?: string;
}): boolean {
  const secret = params.keySecret || process.env.RAZORPAY_KEY_SECRET;
  if (!secret || !params.razorpaySignature) return false;

  try {
    const payload = `${params.razorpayPaymentId}|${params.razorpaySubscriptionId}`;
    const expectedSignature = crypto
      .createHmac("sha256", secret)
      .update(payload)
      .digest("hex");
    const bufA = Buffer.from(expectedSignature);
    const bufB = Buffer.from(params.razorpaySignature);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch (err) {
    console.error("[verifyRazorpayMandateSignature] Verification error:", err);
    return false;
  }
}

/**
 * Cancels a subscription on Razorpay (POST /v1/subscriptions/{id}/cancel)
 */
export async function cancelRazorpaySubscription(
  subscriptionId: string,
  cancelAtCycleEnd: boolean = true
): Promise<boolean> {
  const auth = getAuthHeader();
  if (!auth) return false;

  try {
    const res = await fetch(`https://api.razorpay.com/v1/subscriptions/${subscriptionId}/cancel`, {
      method: "POST",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        cancel_at_cycle_end: cancelAtCycleEnd ? 1 : 0,
      }),
    });

    const data = await res.json();
    return res.ok && !data.error;
  } catch (err) {
    console.error("[cancelRazorpaySubscription] Error:", err);
    return false;
  }
}

/**
 * Updates a subscription on Razorpay (PATCH /v1/subscriptions/{id})
 * schedule_change_at can be 'now' (immediate upgrade) or 'cycle_end' (downgrade)
 */
export async function updateRazorpaySubscription(
  subscriptionId: string,
  params: {
    planId: string;
    scheduleChangeAt?: "now" | "cycle_end";
    customerNotify?: 0 | 1;
  }
): Promise<{ id: string; [key: string]: unknown } | null> {
  const auth = getAuthHeader();
  if (!auth) return null;

  try {
    const res = await fetch(`https://api.razorpay.com/v1/subscriptions/${subscriptionId}`, {
      method: "PATCH",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        plan_id: params.planId,
        schedule_change_at: params.scheduleChangeAt || "now",
        customer_notify: params.customerNotify !== undefined ? params.customerNotify : 1,
      }),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      console.error("[updateRazorpaySubscription] Razorpay API Error:", data.error || data);
      return null;
    }

    return data;
  } catch (err) {
    console.error("[updateRazorpaySubscription] Network error:", err);
    return null;
  }
}

/**
 * Fetches subscription details from Razorpay API (GET /v1/subscriptions/{id})
 */
export async function fetchRazorpaySubscription(
  subscriptionId: string
): Promise<{ id: string; status: string; [key: string]: unknown } | null> {
  const auth = getAuthHeader();
  if (!auth) return null;

  try {
    const res = await fetch(`https://api.razorpay.com/v1/subscriptions/${subscriptionId}`, {
      method: "GET",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
      },
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      console.warn("[fetchRazorpaySubscription] API Error:", data.error || data);
      return null;
    }

    return data;
  } catch (err) {
    console.error("[fetchRazorpaySubscription] Network error:", err);
    return null;
  }
}

/**
 * Fetches single payment entity from Razorpay API (GET /v1/payments/{paymentId})
 */
export async function fetchRazorpayPayment(
  paymentId: string
): Promise<{ id: string; amount: number; currency: string; status: string; method?: string; [key: string]: unknown } | null> {
  const auth = getAuthHeader();
  if (!auth) return null;

  try {
    const res = await fetch(`https://api.razorpay.com/v1/payments/${paymentId}`, {
      method: "GET",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
      },
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      console.warn("[fetchRazorpayPayment] API Error:", data.error || data);
      return null;
    }

    return data;
  } catch (err) {
    console.error("[fetchRazorpayPayment] Network error:", err);
    return null;
  }
}

/**
 * Fetches all invoices generated by Razorpay for a subscription (GET /v1/invoices?subscription_id={subscriptionId})
 */
export async function fetchRazorpaySubscriptionInvoices(
  subscriptionId: string
): Promise<Array<{
  id: string;
  payment_id: string | null;
  amount: number;
  amount_paid: number;
  status: string;
  short_url: string | null;
  paid_at: number | null;
  created_at: number;
  [key: string]: unknown;
}>> {
  const auth = getAuthHeader();
  if (!auth) return [];

  try {
    const res = await fetch(`https://api.razorpay.com/v1/invoices?subscription_id=${subscriptionId}`, {
      method: "GET",
      headers: {
        Authorization: auth,
        "Content-Type": "application/json",
      },
    });

    const data = await res.json();
    if (!res.ok || data.error || !Array.isArray(data.items)) {
      return [];
    }

    return data.items;
  } catch (err) {
    console.error("[fetchRazorpaySubscriptionInvoices] Network error:", err);
    return [];
  }
}

/**
 * Synchronizes live invoice records from Razorpay for a subscription into local PostgreSQL
 */
export async function syncSubscriptionInvoicesFromRazorpay(
  rzpSubscriptionId: string,
  userId: string,
  subscriptionId: string
): Promise<number> {
  try {
    const items = await fetchRazorpaySubscriptionInvoices(rzpSubscriptionId);
    if (!items || items.length === 0) return 0;

    const { upsertInvoice } = await import("@/lib/db/queries/subscriptions");
    let syncedCount = 0;

    for (const item of items) {
      const amountPaise = item.amount_paid ?? item.amount ?? 0;
      const amountMajor = (amountPaise / 100).toFixed(2);
      const paidDate = item.paid_at ? new Date(item.paid_at * 1000) : new Date(item.created_at * 1000);

      await upsertInvoice({
        userId,
        subscriptionId,
        providerInvoiceId: item.payment_id || item.id,
        amountDue: amountMajor,
        amountPaid: item.status === "paid" ? amountMajor : "0.00",
        currency: (item.currency as string) || "INR",
        status: item.status === "paid" ? "paid" : "open",
        hostedInvoiceUrl: item.short_url || null,
        paidAt: item.status === "paid" ? paidDate : null,
      });
      syncedCount++;
    }

    return syncedCount;
  } catch (err) {
    console.error("[syncSubscriptionInvoicesFromRazorpay] Error:", err);
    return 0;
  }
}

export {
  buildRazorpayCheckoutOptions,
  type RazorpayCheckoutOptionsParams,
  type RazorpayCheckoutConfig,
} from "./razorpay-client";


