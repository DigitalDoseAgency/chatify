import { eq, desc, and, or } from "drizzle-orm";
import { db, client } from "../index";
import {
  billingCustomers,
  subscriptions,
  processedWebhookEvents,
  invoices,
  planActivities,
  type BillingCustomer,
  type NewBillingCustomer,
  type Subscription,
  type NewSubscription,
  type Invoice,
  type NewInvoice,
  type PlanActivity,
  type NewPlanActivity,
  type SubscriptionStatus,
  type BillingProvider,
} from "../schema/subscriptions";
import { plans, type Plan } from "../schema/plans";
import { users } from "../schema/users";

let hasEnsuredBillingTables = false;
let ensurePromise: Promise<void> | null = null;

/**
 * Ensures billing tables, columns, and indexes exist in PostgreSQL.
 * Provides self-healing so runtime operations never fail with "relation does not exist".
 * Memoized so it only executes once per server process.
 */
export async function ensureBillingTablesExist(): Promise<void> {
  if (hasEnsuredBillingTables) return;
  if (ensurePromise) return ensurePromise;

  ensurePromise = (async () => {
    try {
    // 1. Extend plans table with Razorpay & trial columns
    await client`
      ALTER TABLE "plans"
      ADD COLUMN IF NOT EXISTS "razorpay_plan_id" varchar(255),
      ADD COLUMN IF NOT EXISTS "is_trial_enabled" boolean NOT NULL DEFAULT true;
    `;
    await client`CREATE UNIQUE INDEX IF NOT EXISTS "plans_razorpay_plan_id_idx" ON "plans" ("razorpay_plan_id") WHERE "razorpay_plan_id" IS NOT NULL;`;

    // 2. Billing Customers Table
    await client`
      CREATE TABLE IF NOT EXISTS "billing_customers" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "provider" varchar(50) NOT NULL DEFAULT 'razorpay',
        "provider_customer_id" varchar(255) NOT NULL UNIQUE,
        "billing_email" varchar(255),
        "billing_name" varchar(255),
        "billing_phone" varchar(50),
        "tax_id" varchar(50),
        "currency" varchar(10) NOT NULL DEFAULT 'INR',
        "created_at" timestamp with time zone NOT NULL DEFAULT now(),
        "updated_at" timestamp with time zone NOT NULL DEFAULT now()
      );
    `;
    await client`CREATE UNIQUE INDEX IF NOT EXISTS "billing_cust_user_provider_idx" ON "billing_customers" ("user_id", "provider");`;
    await client`CREATE INDEX IF NOT EXISTS "billing_cust_provider_id_idx" ON "billing_customers" ("provider_customer_id");`;

    // 3. Subscriptions Table
    await client`
      CREATE TABLE IF NOT EXISTS "subscriptions" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "customer_id" uuid NOT NULL REFERENCES "billing_customers"("id") ON DELETE CASCADE,
        "plan_id" uuid NOT NULL REFERENCES "plans"("id") ON DELETE RESTRICT,
        "provider" varchar(50) NOT NULL DEFAULT 'razorpay',
        "provider_subscription_id" varchar(255) NOT NULL UNIQUE,
        "status" varchar(50) NOT NULL DEFAULT 'trialing',
        "billing_cycle" varchar(20) NOT NULL DEFAULT 'monthly',
        "current_period_start" timestamp with time zone NOT NULL DEFAULT now(),
        "current_period_end" timestamp with time zone NOT NULL,
        "cancel_at_period_end" boolean NOT NULL DEFAULT false,
        "canceled_at" timestamp with time zone,
        "trial_ends_at" timestamp with time zone,
        "scheduled_plan_id" uuid REFERENCES "plans"("id") ON DELETE SET NULL,
        "dunning_grace_period_ends_at" timestamp with time zone,
        "dunning_attempt_count" integer NOT NULL DEFAULT 0,
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" timestamp with time zone NOT NULL DEFAULT now(),
        "updated_at" timestamp with time zone NOT NULL DEFAULT now()
      );
    `;
    await client`ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "dunning_grace_period_ends_at" timestamp with time zone;`;
    await client`ALTER TABLE "subscriptions" ADD COLUMN IF NOT EXISTS "dunning_attempt_count" integer NOT NULL DEFAULT 0;`;
    await client`CREATE INDEX IF NOT EXISTS "sub_user_id_idx" ON "subscriptions" ("user_id");`;
    await client`CREATE INDEX IF NOT EXISTS "sub_status_idx" ON "subscriptions" ("status");`;
    await client`CREATE INDEX IF NOT EXISTS "sub_provider_sub_idx" ON "subscriptions" ("provider_subscription_id");`;
    await client`CREATE INDEX IF NOT EXISTS "sub_current_period_end_idx" ON "subscriptions" ("current_period_end");`;

    // 4. Processed Webhook Events Table
    await client`
      CREATE TABLE IF NOT EXISTS "processed_webhook_events" (
        "id" varchar(255) PRIMARY KEY,
        "provider" varchar(50) NOT NULL DEFAULT 'razorpay',
        "event_type" varchar(100) NOT NULL,
        "status" varchar(50) NOT NULL DEFAULT 'pending',
        "error_message" text,
        "payload" jsonb NOT NULL,
        "processed_at" timestamp with time zone NOT NULL DEFAULT now()
      );
    `;
    await client`CREATE INDEX IF NOT EXISTS "webhook_provider_type_idx" ON "processed_webhook_events" ("provider", "event_type");`;

    // 5. Invoices Table
    await client`
      CREATE TABLE IF NOT EXISTS "invoices" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "subscription_id" uuid REFERENCES "subscriptions"("id") ON DELETE SET NULL,
        "provider_invoice_id" varchar(255) NOT NULL UNIQUE,
        "amount_due" numeric(10,2) NOT NULL,
        "amount_paid" numeric(10,2) NOT NULL DEFAULT 0,
        "currency" varchar(10) NOT NULL DEFAULT 'INR',
        "status" varchar(50) NOT NULL DEFAULT 'open',
        "hosted_invoice_url" text,
        "invoice_pdf_url" text,
        "paid_at" timestamp with time zone,
        "created_at" timestamp with time zone NOT NULL DEFAULT now()
      );
    `;
    await client`CREATE INDEX IF NOT EXISTS "invoices_user_id_idx" ON "invoices" ("user_id");`;
    await client`CREATE INDEX IF NOT EXISTS "invoices_status_idx" ON "invoices" ("status");`;
    await client`CREATE INDEX IF NOT EXISTS "invoices_provider_id_idx" ON "invoices" ("provider_invoice_id");`;

    // 6. Plan Activities Table
    await client`
      CREATE TABLE IF NOT EXISTS "plan_activities" (
        "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
        "plan_id" uuid REFERENCES "plans"("id") ON DELETE SET NULL,
        "activity_type" varchar(50) NOT NULL,
        "title" varchar(255) NOT NULL,
        "description" text,
        "amount" numeric(10,2),
        "currency" varchar(10) NOT NULL DEFAULT 'INR',
        "status" varchar(50) NOT NULL DEFAULT 'completed',
        "metadata" jsonb NOT NULL DEFAULT '{}'::jsonb,
        "created_at" timestamp with time zone NOT NULL DEFAULT now()
      );
    `;
    await client`CREATE INDEX IF NOT EXISTS "plan_act_user_id_idx" ON "plan_activities" ("user_id");`;
    await client`CREATE INDEX IF NOT EXISTS "plan_act_activity_type_idx" ON "plan_activities" ("activity_type");`;
    await client`CREATE INDEX IF NOT EXISTS "plan_act_created_at_idx" ON "plan_activities" ("created_at");`;
      hasEnsuredBillingTables = true;
    } catch (err) {
      console.warn("[ensureBillingTablesExist] Warning ensuring billing schema:", err);
    } finally {
      ensurePromise = null;
    }
  })();

  return ensurePromise;
}

/**
 * Get billing customer record by user ID and provider
 */
export async function getBillingCustomerByUserId(
  userId: string,
  provider: BillingProvider = "razorpay"
): Promise<BillingCustomer | null> {
  try {
    const [customer] = await db
      .select()
      .from(billingCustomers)
      .where(and(eq(billingCustomers.userId, userId), eq(billingCustomers.provider, provider)))
      .limit(1);
    return customer || null;
  } catch (err) {
    console.error("[getBillingCustomerByUserId] Error:", err);
    return null;
  }
}

/**
 * Upsert billing customer record
 */
export async function upsertBillingCustomer(data: NewBillingCustomer): Promise<BillingCustomer> {
  const existing = await getBillingCustomerByUserId(data.userId, data.provider);
  if (existing) {
    const [updated] = await db
      .update(billingCustomers)
      .set({
        providerCustomerId: data.providerCustomerId,
        billingEmail: data.billingEmail ?? existing.billingEmail,
        billingName: data.billingName ?? existing.billingName,
        billingPhone: data.billingPhone ?? existing.billingPhone,
        taxId: data.taxId ?? existing.taxId,
        currency: data.currency ?? existing.currency,
        updatedAt: new Date(),
      })
      .where(eq(billingCustomers.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db.insert(billingCustomers).values(data).returning();
  return created;
}

/**
 * Fetch tenant subscription joined with plan details
 */
export async function getSubscriptionByUserId(userId: string): Promise<{
  subscription: Subscription | null;
  plan: Plan | null;
}> {
  try {
    const results = await db
      .select({
        subscription: subscriptions,
        plan: plans,
      })
      .from(subscriptions)
      .innerJoin(plans, eq(subscriptions.planId, plans.id))
      .where(eq(subscriptions.userId, userId))
      .orderBy(desc(subscriptions.createdAt))
      .limit(1);

    if (results.length > 0) {
      return {
        subscription: results[0].subscription,
        plan: results[0].plan,
      };
    }

    return { subscription: null, plan: null };
  } catch (err) {
    console.error("[getSubscriptionByUserId] Error:", err);
    return { subscription: null, plan: null };
  }
}

/**
 * Fetch subscription by external gateway subscription ID (e.g., sub_xxx)
 */
export async function getSubscriptionByExternalId(
  providerSubscriptionId: string
): Promise<Subscription | null> {
  try {
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.providerSubscriptionId, providerSubscriptionId))
      .limit(1);
    return sub || null;
  } catch (err) {
    console.error("[getSubscriptionByExternalId] Error:", err);
    return null;
  }
}

/**
 * Create or update subscription record
 */
export async function upsertSubscription(data: NewSubscription): Promise<Subscription> {
  const existing = await getSubscriptionByExternalId(data.providerSubscriptionId);
  if (existing) {
    const [updated] = await db
      .update(subscriptions)
      .set({
        planId: data.planId,
        status: data.status,
        billingCycle: data.billingCycle,
        currentPeriodStart: data.currentPeriodStart,
        currentPeriodEnd: data.currentPeriodEnd,
        cancelAtPeriodEnd: data.cancelAtPeriodEnd,
        canceledAt: data.canceledAt ?? existing.canceledAt,
        trialEndsAt: data.trialEndsAt ?? existing.trialEndsAt,
        scheduledPlanId: data.scheduledPlanId ?? existing.scheduledPlanId,
        metadata: data.metadata ?? existing.metadata,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db.insert(subscriptions).values(data).returning();
  return created;
}

/**
 * Update existing subscription record by ID
 */
export async function updateSubscription(
  id: string,
  data: Partial<NewSubscription>
): Promise<Subscription | null> {
  try {
    const [updated] = await db
      .update(subscriptions)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, id))
      .returning();
    return updated || null;
  } catch (err) {
    console.error("[updateSubscription] Error:", err);
    return null;
  }
}

/**
 * Cancel a scheduled downgrade staged for cycle end
 */
export async function cancelScheduledDowngrade(userId: string): Promise<boolean> {
  try {
    const subData = await getSubscriptionByUserId(userId);
    const sub = subData.subscription;
    if (!sub || !sub.scheduledPlanId) return false;

    await db
      .update(subscriptions)
      .set({
        scheduledPlanId: null,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, sub.id));
    return true;
  } catch (err) {
    console.error("[cancelScheduledDowngrade] Error:", err);
    return false;
  }
}

/**
 * Update cancel_at_period_end on user's active subscription (for self-service cancellation or reactivation)
 */
export async function setSubscriptionCancelAtPeriodEnd(
  userId: string,
  cancelAtPeriodEnd: boolean = true
): Promise<Subscription | null> {
  try {
    const subData = await getSubscriptionByUserId(userId);
    const sub = subData.subscription;
    if (!sub) return null;

    const [updated] = await db
      .update(subscriptions)
      .set({
        cancelAtPeriodEnd,
        canceledAt: cancelAtPeriodEnd ? new Date() : null,
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, sub.id))
      .returning();

    return updated || null;
  } catch (err) {
    console.error("[setSubscriptionCancelAtPeriodEnd] Error:", err);
    return null;
  }
}



/**
 * Record and deduplicate webhook event atomically
 */
export async function recordWebhookEvent(data: {
  id: string;
  provider: BillingProvider;
  eventType: string;
  status: "pending" | "processed" | "failed";
  payload: Record<string, unknown>;
  errorMessage?: string;
}): Promise<boolean> {
  try {
    await db.insert(processedWebhookEvents).values({
      id: data.id,
      provider: data.provider,
      eventType: data.eventType,
      status: data.status,
      payload: data.payload,
      errorMessage: data.errorMessage,
    });
    return true; // Successfully inserted (first time seen)
  } catch (err: any) {
    // Unique violation error means already processed
    if (err?.code === "23505" || String(err).includes("unique")) {
      return false; // Duplicate
    }
    throw err;
  }
}

/**
 * Fetch all invoices for a tenant ordered by creation date descending
 */
export async function getUserInvoices(userId: string): Promise<Invoice[]> {
  try {
    return await db
      .select()
      .from(invoices)
      .where(eq(invoices.userId, userId))
      .orderBy(desc(invoices.createdAt));
  } catch (err) {
    console.error("[getUserInvoices] Error:", err);
    return [];
  }
}

/**
 * Fetch a single invoice by its internal UUID or provider invoice ID
 */
export async function getInvoiceById(invoiceId: string): Promise<Invoice | null> {
  try {
    const [inv] = await db
      .select()
      .from(invoices)
      .where(or(eq(invoices.id, invoiceId), eq(invoices.providerInvoiceId, invoiceId)))
      .limit(1);
    return inv || null;
  } catch (err) {
    console.error("[getInvoiceById] Error:", err);
    return null;
  }
}

/**
 * Fetch an invoice with full context (customer, plan, subscription)
 */
export async function getInvoiceWithDetails(invoiceId: string) {
  try {
    const inv = await getInvoiceById(invoiceId);
    if (!inv) return null;

    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        phoneNumber: users.phoneNumber,
        role: users.role,
        planId: users.planId,
      })
      .from(users)
      .where(eq(users.id, inv.userId))
      .limit(1);

    let sub: Subscription | null = null;
    if (inv.subscriptionId) {
      const [foundSub] = await db
        .select()
        .from(subscriptions)
        .where(eq(subscriptions.id, inv.subscriptionId))
        .limit(1);
      sub = foundSub || null;
    }

    let plan: Plan | null = null;
    const planIdToLookup = sub?.planId || user?.planId;
    if (planIdToLookup) {
      const [foundPlan] = await db
        .select()
        .from(plans)
        .where(eq(plans.id, planIdToLookup))
        .limit(1);
      plan = foundPlan || null;
    }

    return {
      invoice: inv,
      user: user || null,
      subscription: sub,
      plan: plan || null,
    };
  } catch (err) {
    console.error("[getInvoiceWithDetails] Error:", err);
    return null;
  }
}

/**
 * Insert or update an invoice record
 */
export async function upsertInvoice(data: NewInvoice): Promise<Invoice> {
  const [existing] = await db
    .select()
    .from(invoices)
    .where(eq(invoices.providerInvoiceId, data.providerInvoiceId))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(invoices)
      .set({
        amountDue: data.amountDue,
        amountPaid: data.amountPaid,
        status: data.status,
        hostedInvoiceUrl: data.hostedInvoiceUrl ?? existing.hostedInvoiceUrl,
        invoicePdfUrl: data.invoicePdfUrl ?? existing.invoicePdfUrl,
        paidAt: data.paidAt ?? existing.paidAt,
      })
      .where(eq(invoices.id, existing.id))
      .returning();
    return updated;
  }

  const [created] = await db.insert(invoices).values(data).returning();
  return created;
}

export interface MandatePaymentDetail {
  paymentId: string | null;
  amount: number;
  currency: string;
  authorizedAt: string | null;
  status: "paid" | "pending" | "not_applicable";
  description: string;
  isVerificationCharge: boolean;
}

export interface FullPaymentDetail {
  paymentId: string | null;
  amount: number;
  currency: string;
  paidAt: string | null;
  status: "paid" | "pending" | "failed";
  description: string;
  invoiceId?: string | null;
  receiptUrl?: string | null;
  isFullPayment: boolean;
}

export interface AdminSubscriptionDetail {
  subscription: Subscription;
  user: {
    id: string;
    username: string;
    email: string | null;
    phoneNumber: string | null;
    role: string;
    planId: string | null;
  } | null;
  plan: Plan | null;
  customer: BillingCustomer | null;
  scheduledPlan: {
    id: string;
    name: string;
    price: string;
    billingCycle: string;
  } | null;
  invoicesCount: number;
  invoices: Invoice[];
  totalPaid: number;
  mandatePayment: MandatePaymentDetail | null;
  fullPayment: FullPaymentDetail | null;
  subscribedAt: string;
}

/**
 * Resolves subscription payment breakdown: accurately computes whole plan payment (e.g. ₹999 / ₹2499)
 * vs ₹2.00 mandate verification fee, self-heals historical mislabelled invoices, and calculates total revenue collected.
 */
export async function resolveSubscriptionPaymentBreakdown(params: {
  sub: Subscription;
  plan: Plan | null;
  userInvoices: Invoice[];
}): Promise<{
  invoices: Invoice[];
  totalPaid: number;
  mandatePayment: MandatePaymentDetail | null;
  fullPayment: FullPaymentDetail | null;
}> {
  const { sub, plan, userInvoices } = params;
  const meta = (sub.metadata as Record<string, any>) || {};
  const lastPaymentId = meta.lastPaymentId || meta.paymentId || null;
  const authorizedAt =
    meta.authorizedAt || meta.activatedAt || (sub.createdAt ? sub.createdAt.toISOString() : null);

  const planPriceNum = plan ? parseFloat(plan.price) || 0 : 0;
  const isFreePlan = planPriceNum === 0;

  // Determine whether this subscription was created as a direct full payment or a free trial
  const isInTrial = sub.status === "trialing" || Boolean(sub.trialEndsAt && new Date(sub.trialEndsAt) > new Date());
  const isDirectFullPayment =
    !isInTrial &&
    planPriceNum > 0 &&
    (meta.isFullPayment === true || meta.trialDays === 0 || sub.status === "active" || sub.trialEndsAt === null);

  // Self-heal: If an invoice was mistakenly stored as 2.00 for a direct full payment subscription,
  // update it to the true plan price in memory and DB
  for (const inv of userInvoices) {
    const invAmt = parseFloat(inv.amountPaid || "0");
    if (
      isDirectFullPayment &&
      invAmt <= 5.0 &&
      planPriceNum > 5.0 &&
      (inv.providerInvoiceId === lastPaymentId || inv.subscriptionId === sub.id)
    ) {
      inv.amountDue = planPriceNum.toFixed(2);
      inv.amountPaid = planPriceNum.toFixed(2);
      if (meta.providerInvoiceId && !inv.hostedInvoiceUrl) {
        inv.hostedInvoiceUrl = meta.hostedInvoiceUrl || null;
      }
      try {
        await db
          .update(invoices)
          .set({
            amountDue: planPriceNum.toFixed(2),
            amountPaid: planPriceNum.toFixed(2),
            hostedInvoiceUrl: meta.hostedInvoiceUrl ?? inv.hostedInvoiceUrl,
          })
          .where(eq(invoices.id, inv.id));
      } catch {
        // ignore concurrent db write
      }
    }
  }

  // Find full payment invoice (> 5.00 INR)
  const fullInv = userInvoices.find(
    (inv) => inv.status === "paid" && parseFloat(inv.amountPaid || "0") > 5.0
  );

  // Find mandate verification invoice (<= 5.00 INR)
  const mandateInv = userInvoices.find(
    (inv) => inv.status === "paid" && parseFloat(inv.amountPaid || "0") <= 5.0
  );

  let fullPayment: FullPaymentDetail | null = null;
  if (fullInv) {
    fullPayment = {
      paymentId: fullInv.providerInvoiceId,
      amount: parseFloat(fullInv.amountPaid || "0"),
      currency: fullInv.currency || "INR",
      paidAt: fullInv.paidAt
        ? fullInv.paidAt.toISOString()
        : authorizedAt
        ? String(authorizedAt)
        : new Date().toISOString(),
      status: "paid",
      description: `Full Subscription Payment (${plan?.name || "Plan"})`,
      invoiceId: fullInv.id,
      receiptUrl: fullInv.hostedInvoiceUrl,
      isFullPayment: true,
    };
  } else if (isDirectFullPayment && !isFreePlan) {
    fullPayment = {
      paymentId: lastPaymentId || `pay_${sub.providerSubscriptionId}`,
      amount: planPriceNum,
      currency: plan?.currency || "INR",
      paidAt: authorizedAt ? String(authorizedAt) : new Date().toISOString(),
      status: "paid",
      description: `Full Subscription Payment (${plan?.name || "Plan"})`,
      invoiceId: null,
      receiptUrl: meta.hostedInvoiceUrl || null,
      isFullPayment: true,
    };

    // Synthesize full payment invoice into userInvoices if not present
    const fullInvObj: Invoice = {
      id: `full-inv-${sub.id}`,
      userId: sub.userId,
      subscriptionId: sub.id,
      providerInvoiceId: fullPayment.paymentId || `pay_${sub.providerSubscriptionId}`,
      amountDue: planPriceNum.toFixed(2),
      amountPaid: planPriceNum.toFixed(2),
      currency: plan?.currency || "INR",
      status: "paid",
      hostedInvoiceUrl: fullPayment.receiptUrl || null,
      invoicePdfUrl: null,
      paidAt: authorizedAt ? new Date(authorizedAt) : sub.createdAt,
      createdAt: sub.createdAt,
    };
    userInvoices.unshift(fullInvObj);

    if (lastPaymentId) {
      try {
        await db
          .insert(invoices)
          .values({
            userId: sub.userId,
            subscriptionId: sub.id,
            providerInvoiceId: lastPaymentId,
            amountDue: planPriceNum.toFixed(2),
            amountPaid: planPriceNum.toFixed(2),
            currency: plan?.currency || "INR",
            status: "paid",
            hostedInvoiceUrl: meta.hostedInvoiceUrl || null,
            paidAt: authorizedAt ? new Date(authorizedAt) : sub.createdAt,
            createdAt: sub.createdAt,
          })
          .onConflictDoNothing();
      } catch {
        // ignore duplicate
      }
    }
  }

  let mandatePayment: MandatePaymentDetail | null = null;
  if (mandateInv) {
    mandatePayment = {
      paymentId: mandateInv.providerInvoiceId,
      amount: parseFloat(mandateInv.amountPaid || "2.00"),
      currency: mandateInv.currency || "INR",
      authorizedAt: mandateInv.paidAt
        ? mandateInv.paidAt.toISOString()
        : authorizedAt
        ? String(authorizedAt)
        : new Date().toISOString(),
      status: "paid",
      description: "₹2.00 Refundable Mandate Authorization Fee (UPI Autopay / Tokenized Card)",
      isVerificationCharge: true,
    };
  } else if (isInTrial || (sub.status === "trialing" && lastPaymentId) || meta.isFreeTrial) {
    mandatePayment = {
      paymentId: lastPaymentId || "Auto-Mandate Authorized",
      amount: 2.0,
      currency: "INR",
      authorizedAt: authorizedAt ? String(authorizedAt) : new Date().toISOString(),
      status: "paid",
      description: "₹2.00 Refundable Mandate Authorization Fee (UPI Autopay / Tokenized Card)",
      isVerificationCharge: true,
    };

    // Synthesize mandate invoice into userInvoices if not present
    const mandatePaymentRef = lastPaymentId || `mandate_${sub.providerSubscriptionId}`;
    const hasMandate = userInvoices.some((i) => i.providerInvoiceId === mandatePaymentRef);
    if (!hasMandate) {
      const mandateInvObj: Invoice = {
        id: `mandate-inv-${sub.id}`,
        userId: sub.userId,
        subscriptionId: sub.id,
        providerInvoiceId: mandatePaymentRef,
        amountDue: "2.00",
        amountPaid: "2.00",
        currency: "INR",
        status: "paid",
        hostedInvoiceUrl: null,
        invoicePdfUrl: null,
        paidAt: authorizedAt ? new Date(authorizedAt) : sub.createdAt,
        createdAt: sub.createdAt,
      };
      userInvoices.push(mandateInvObj);
    }
  }

  // Calculate totalPaid strictly from paid invoices, or fallback to sum of fullPayment + mandatePayment
  let totalPaid = 0;
  for (const inv of userInvoices) {
    if (inv.status === "paid") {
      totalPaid += parseFloat(inv.amountPaid || "0");
    }
  }
  if (totalPaid === 0) {
    if (fullPayment && fullPayment.status === "paid") {
      totalPaid += fullPayment.amount;
    }
    if (mandatePayment && mandatePayment.status === "paid") {
      totalPaid += mandatePayment.amount;
    }
  }

  return {
    invoices: userInvoices,
    totalPaid: Math.round(totalPaid * 100) / 100,
    mandatePayment,
    fullPayment,
  };
}

/**
 * Fetches all subscriptions with tenant user, plan, customer, scheduled plan, full invoices,
 * total amount paid, whole plan payment, and ₹2 mandate payment details for the admin portal.
 */
export async function getAllSubscriptionsForAdmin(): Promise<AdminSubscriptionDetail[]> {
  try {
    await ensureBillingTablesExist();

    const subsList = await db
      .select()
      .from(subscriptions)
      .orderBy(desc(subscriptions.createdAt));

    if (subsList.length === 0) return [];

    const details: AdminSubscriptionDetail[] = [];

    for (const sub of subsList) {
      const [user] = await db
        .select({
          id: users.id,
          username: users.username,
          email: users.email,
          phoneNumber: users.phoneNumber,
          role: users.role,
          planId: users.planId,
        })
        .from(users)
        .where(eq(users.id, sub.userId))
        .limit(1);

      const [plan] = await db
        .select()
        .from(plans)
        .where(eq(plans.id, sub.planId))
        .limit(1);

      const [customer] = await db
        .select()
        .from(billingCustomers)
        .where(eq(billingCustomers.id, sub.customerId))
        .limit(1);

      let scheduledPlan = null;
      if (sub.scheduledPlanId) {
        const [sp] = await db
          .select({
            id: plans.id,
            name: plans.name,
            price: plans.price,
            billingCycle: plans.billingCycle,
          })
          .from(plans)
          .where(eq(plans.id, sub.scheduledPlanId))
          .limit(1);
        scheduledPlan = sp || null;
      }

      // Fetch user invoices
      const userInvoices = await db
        .select()
        .from(invoices)
        .where(or(eq(invoices.subscriptionId, sub.id), eq(invoices.userId, sub.userId)))
        .orderBy(desc(invoices.createdAt));

      const breakdown = await resolveSubscriptionPaymentBreakdown({
        sub,
        plan: plan || null,
        userInvoices,
      });

      details.push({
        subscription: sub,
        user: user || null,
        plan: plan || null,
        customer: customer || null,
        scheduledPlan,
        invoicesCount: breakdown.invoices.length,
        invoices: breakdown.invoices,
        totalPaid: breakdown.totalPaid,
        mandatePayment: breakdown.mandatePayment,
        fullPayment: breakdown.fullPayment,
        subscribedAt: sub.createdAt ? new Date(sub.createdAt).toISOString() : new Date().toISOString(),
      });
    }

    return details;
  } catch (err) {
    console.error("[getAllSubscriptionsForAdmin] Error:", err);
    return [];
  }
}

/**
 * Fetches comprehensive subscription, plan, and payment details for a specific user for admin inspection.
 */
export async function getUserSubscriptionDetailsForAdmin(
  userId: string
): Promise<AdminSubscriptionDetail | null> {
  try {
    await ensureBillingTablesExist();

    // Check for existing subscription record
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId))
      .orderBy(desc(subscriptions.createdAt))
      .limit(1);

    const [user] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        phoneNumber: users.phoneNumber,
        role: users.role,
        planId: users.planId,
      })
      .from(users)
      .where(eq(users.id, userId))
      .limit(1);

    if (!user) return null;

    const targetPlanId = sub?.planId || user.planId;
    let plan: Plan | null = null;
    if (targetPlanId) {
      const [p] = await db.select().from(plans).where(eq(plans.id, targetPlanId)).limit(1);
      plan = p || null;
    }

    let customer: BillingCustomer | null = null;
    if (sub?.customerId) {
      const [c] = await db
        .select()
        .from(billingCustomers)
        .where(eq(billingCustomers.id, sub.customerId))
        .limit(1);
      customer = c || null;
    } else {
      customer = await getBillingCustomerByUserId(userId);
    }

    let scheduledPlan = null;
    if (sub?.scheduledPlanId) {
      const [sp] = await db
        .select({
          id: plans.id,
          name: plans.name,
          price: plans.price,
          billingCycle: plans.billingCycle,
        })
        .from(plans)
        .where(eq(plans.id, sub.scheduledPlanId))
        .limit(1);
      scheduledPlan = sp || null;
    }

    // Fetch user invoices
    const userInvoices = await db
      .select()
      .from(invoices)
      .where(eq(invoices.userId, userId))
      .orderBy(desc(invoices.createdAt));

    if (sub) {
      const breakdown = await resolveSubscriptionPaymentBreakdown({
        sub,
        plan: plan || null,
        userInvoices,
      });

      return {
        subscription: sub,
        user,
        plan,
        customer,
        scheduledPlan,
        invoicesCount: breakdown.invoices.length,
        invoices: breakdown.invoices,
        totalPaid: breakdown.totalPaid,
        mandatePayment: breakdown.mandatePayment,
        fullPayment: breakdown.fullPayment,
        subscribedAt: sub.createdAt ? new Date(sub.createdAt).toISOString() : new Date().toISOString(),
      };
    }

    // If no explicit subscription but user has a plan assigned
    if (plan) {
      const fallbackSub: Subscription = {
        id: `sub-assigned-${user.id}`,
        userId: user.id,
        customerId: customer?.id || `cust_${user.id.slice(0, 8)}`,
        planId: plan.id,
        provider: "manual",
        providerSubscriptionId: `sub_assigned_${user.id.slice(0, 8)}`,
        status: "active",
        billingCycle: plan.billingCycle,
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 30 * 86400 * 1000),
        cancelAtPeriodEnd: false,
        canceledAt: null,
        trialEndsAt: null,
        scheduledPlanId: null,
        dunningGracePeriodEndsAt: null,
        dunningAttemptCount: 0,
        metadata: {},
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      let totalPaid = 0;
      for (const inv of userInvoices) {
        if (inv.status === "paid") {
          totalPaid += parseFloat(inv.amountPaid || "0");
        }
      }

      return {
        subscription: fallbackSub,
        user,
        plan,
        customer,
        scheduledPlan: null,
        invoicesCount: userInvoices.length,
        invoices: userInvoices,
        totalPaid: Math.round(totalPaid * 100) / 100,
        mandatePayment: null,
        fullPayment: null,
        subscribedAt: new Date().toISOString(),
      };
    }

    return null;
  } catch (err) {
    console.error("[getUserSubscriptionDetailsForAdmin] Error:", err);
    return null;
  }
}

/**
 * Admin action: Extend a tenant's free trial by additional days
 */
export async function adminExtendTrial(
  subscriptionId: string,
  additionalDays: number
): Promise<Subscription | null> {
  try {
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.id, subscriptionId))
      .limit(1);

    if (!sub) return null;

    const baseDate =
      sub.trialEndsAt && new Date(sub.trialEndsAt) > new Date()
        ? new Date(sub.trialEndsAt)
        : new Date();

    const newTrialEnd = new Date(baseDate.getTime() + additionalDays * 86400 * 1000);

    const updatePayload: Partial<NewSubscription> = {
      trialEndsAt: newTrialEnd,
      status: "trialing",
      updatedAt: new Date(),
    };

    if (new Date(sub.currentPeriodEnd) < newTrialEnd) {
      updatePayload.currentPeriodEnd = newTrialEnd;
    }

    const [updated] = await db
      .update(subscriptions)
      .set(updatePayload)
      .where(eq(subscriptions.id, subscriptionId))
      .returning();

    // Record administrative plan activity
    try {
      await recordPlanActivity({
        userId: sub.userId,
        planId: sub.planId,
        activityType: "trial_started",
        title: `Free Trial Extended (+${additionalDays} ${additionalDays === 1 ? "Day" : "Days"})`,
        description: `Administrator extended free trial by ${additionalDays} custom days. New trial expiry: ${newTrialEnd.toLocaleDateString()}.`,
        amount: "0.00",
        currency: "INR",
        status: "active",
        metadata: {
          additionalDays,
          newTrialEnd: newTrialEnd.toISOString(),
          extendedAt: new Date().toISOString(),
        },
      });
    } catch {
      // ignore
    }

    return updated || null;
  } catch (err) {
    console.error("[adminExtendTrial] Error:", err);
    return null;
  }
}

/**
 * Admin action: Override / change tenant plan directly
 */
export async function adminOverridePlan(
  userId: string,
  subscriptionId: string | null,
  targetPlanId: string
): Promise<boolean> {
  try {
    // 1. Update user record
    await db.update(users).set({ planId: targetPlanId }).where(eq(users.id, userId));

    // 2. Update subscription if exists
    if (subscriptionId) {
      await db
        .update(subscriptions)
        .set({
          planId: targetPlanId,
          status: "active",
          scheduledPlanId: null,
          updatedAt: new Date(),
        })
        .where(eq(subscriptions.id, subscriptionId));
    }
    return true;
  } catch (err) {
    console.error("[adminOverridePlan] Error:", err);
    return false;
  }
}

/**
 * Admin action: Cancel subscription (immediately or at period end)
 */
export async function adminCancelSubscription(
  subscriptionId: string,
  immediately: boolean = false
): Promise<Subscription | null> {
  try {
    const [sub] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.id, subscriptionId))
      .limit(1);

    if (!sub) return null;

    // Call Razorpay cancellation if active
    const { cancelRazorpaySubscription } = await import("@/lib/billing/razorpay");
    await cancelRazorpaySubscription(sub.providerSubscriptionId, !immediately);

    const updatePayload: Partial<NewSubscription> = {
      canceledAt: new Date(),
      cancelAtPeriodEnd: !immediately,
      status: immediately ? "canceled" : sub.status,
      updatedAt: new Date(),
    };

    const [updated] = await db
      .update(subscriptions)
      .set(updatePayload)
      .where(eq(subscriptions.id, subscriptionId))
      .returning();

    return updated || null;
  } catch (err) {
    console.error("[adminCancelSubscription] Error:", err);
    return null;
  }
}

/**
 * Admin action: Reactivate a pending-cancellation subscription
 */
export async function adminReactivateSubscription(
  subscriptionId: string
): Promise<Subscription | null> {
  try {
    const [updated] = await db
      .update(subscriptions)
      .set({
        cancelAtPeriodEnd: false,
        canceledAt: null,
        status: "active",
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, subscriptionId))
      .returning();

    return updated || null;
  } catch (err) {
    console.error("[adminReactivateSubscription] Error:", err);
    return null;
  }
}

/**
 * Admin action: Reset / grant grace period for a past_due tenant
 */
export async function adminResetDunning(
  subscriptionId: string,
  graceDays: number = 7
): Promise<Subscription | null> {
  try {
    const newGraceEnd = new Date(Date.now() + graceDays * 86400 * 1000);
    const [updated] = await db
      .update(subscriptions)
      .set({
        dunningGracePeriodEndsAt: newGraceEnd,
        dunningAttemptCount: 0,
        status: "past_due",
        updatedAt: new Date(),
      })
      .where(eq(subscriptions.id, subscriptionId))
      .returning();

    return updated || null;
  } catch (err) {
    console.error("[adminResetDunning] Error:", err);
    return null;
  }
}

/**
 * Record a plan or billing lifecycle activity
 */
export async function recordPlanActivity(data: NewPlanActivity): Promise<PlanActivity | null> {
  try {
    await ensureBillingTablesExist();
    const [created] = await db.insert(planActivities).values(data).returning();
    return created || null;
  } catch (err) {
    console.error("[recordPlanActivity] Error recording activity:", err);
    return null;
  }
}

/**
 * Fetch all plan and billing activities for a user, synthesized with subscription and invoice history
 */
export async function getUserPlanActivities(userId: string): Promise<PlanActivity[]> {
  try {
    await ensureBillingTablesExist();

    // 1. Fetch explicitly recorded activities
    const recorded = await db
      .select()
      .from(planActivities)
      .where(eq(planActivities.userId, userId))
      .orderBy(desc(planActivities.createdAt));

    // 2. Fetch existing subscription, invoices, and user plan to ensure complete payment history
    const synthesized: PlanActivity[] = [...recorded];
    const recordedIds = new Set(recorded.map((r) => r.id));
    const recordedInvoiceIds = new Set(
      recorded
        .map((r) => (r.metadata as Record<string, unknown> | null)?.invoiceId)
        .filter(Boolean) as string[]
    );

    const [subData, userInvoices, userRow] = await Promise.all([
      getSubscriptionByUserId(userId),
      getUserInvoices(userId),
      db.select({ planId: users.planId }).from(users).where(eq(users.id, userId)).limit(1),
    ]);

    const sub = subData.subscription;
    const currentPlan = subData.plan;

    // Add Invoices as payment activities if not already recorded
    for (const inv of userInvoices) {
      if (!recordedIds.has(inv.id) && !recordedInvoiceIds.has(inv.id)) {
        const isPaid = inv.status === "paid";
        const amt = parseFloat(inv.amountPaid || inv.amountDue || "0").toLocaleString("en-IN", {
          minimumFractionDigits: 2,
        });

        synthesized.push({
          id: inv.id,
          userId,
          planId: sub?.planId || null,
          activityType: "invoice_paid",
          title: isPaid
            ? `Payment Received (₹${amt})`
            : `Invoice Generated (${inv.providerInvoiceId.slice(0, 16)})`,
          description: isPaid
            ? `Successful payment of ₹${amt} ${inv.currency || "INR"} for ${currentPlan?.name || "Subscription"} via Razorpay.`
            : `Invoice awaiting settlement for ₹${amt} ${inv.currency || "INR"}.`,
          amount: inv.amountPaid || inv.amountDue,
          currency: inv.currency || "INR",
          status: inv.status,
          metadata: {
            invoiceId: inv.id,
            providerInvoiceId: inv.providerInvoiceId,
            hostedUrl: inv.hostedInvoiceUrl,
            pdfUrl: inv.invoicePdfUrl,
          },
          createdAt: inv.paidAt || inv.createdAt,
        });
      }
    }

    // Add Subscription events if not already recorded
    const hasSubOrTrialEvent = recorded.some(
      (r) => r.activityType === "plan_subscribed" || r.activityType === "trial_started"
    );

    if (sub && !hasSubOrTrialEvent) {
      if (sub.cancelAtPeriodEnd) {
        synthesized.push({
          id: `cancel-${sub.id}`,
          userId,
          planId: sub.planId,
          activityType: "subscription_cancelled",
          title: "Subscription Cancellation Scheduled",
          description: `Auto-renewal disabled. Access to ${currentPlan?.name || "plan"} remains active until ${new Date(sub.currentPeriodEnd).toLocaleDateString()}.`,
          amount: null,
          currency: "INR",
          status: "scheduled",
          metadata: { currentPeriodEnd: sub.currentPeriodEnd },
          createdAt: sub.canceledAt || sub.updatedAt,
        });
      }

      if (sub.scheduledPlanId) {
        synthesized.push({
          id: `downgrade-${sub.id}`,
          userId,
          planId: sub.scheduledPlanId,
          activityType: "downgrade_scheduled",
          title: "Plan Downgrade Scheduled",
          description: `Downgrade scheduled for end of cycle (${new Date(sub.currentPeriodEnd).toLocaleDateString()}). Current entitlements active until renewal.`,
          amount: null,
          currency: "INR",
          status: "pending",
          metadata: { scheduledPlanId: sub.scheduledPlanId },
          createdAt: sub.updatedAt,
        });
      }

      if (sub.status === "trialing" || sub.trialEndsAt) {
        const trialEndDateStr = sub.trialEndsAt
          ? new Date(sub.trialEndsAt).toLocaleDateString()
          : "7 days";
        synthesized.push({
          id: `trial-${sub.id}`,
          userId,
          planId: sub.planId,
          activityType: "trial_started",
          title: `Free Trial Activated (${currentPlan?.name || "Free Trial"})`,
          description: `Complimentary evaluation started with full platform capabilities. Valid through ${trialEndDateStr}.`,
          amount: "0.00",
          currency: "INR",
          status: "active",
          metadata: { trialEndsAt: sub.trialEndsAt },
          createdAt: sub.createdAt,
        });
      } else if (sub.status === "active") {
        synthesized.push({
          id: `sub-${sub.id}`,
          userId,
          planId: sub.planId,
          activityType: "plan_subscribed",
          title: `Subscribed to ${currentPlan?.name || "Plan"}`,
          description: `Active recurring billing at ₹${currentPlan?.price || "0.00"} / ${currentPlan?.billingCycle || "monthly"}.`,
          amount: currentPlan?.price || "0.00",
          currency: currentPlan?.currency || "INR",
          status: "active",
          metadata: { providerSubscriptionId: sub.providerSubscriptionId },
          createdAt: sub.createdAt,
        });
      }
    } else if (userRow[0]?.planId && currentPlan) {
      synthesized.push({
        id: `plan-init-${userId}`,
        userId,
        planId: currentPlan.id,
        activityType: "plan_subscribed",
        title: `Assigned to ${currentPlan.name}`,
        description: `Plan access configured with live capacity quotas.`,
        amount: currentPlan.price,
        currency: currentPlan.currency,
        status: "active",
        metadata: {},
        createdAt: new Date(),
      });
    }

    // Sort by createdAt descending
    return synthesized.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  } catch (err) {
    console.error("[getUserPlanActivities] Error fetching activities:", err);
    return [];
  }
}


