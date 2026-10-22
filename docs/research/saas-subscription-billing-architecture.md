# B2B SaaS Subscription & Billing Architecture: Industry Research & Technical Specification

**Target System:** WhatsApp SaaS Portal (Next.js 16 App Router, PostgreSQL, Drizzle ORM, BullMQ, Socket.IO)  
**Primary Sources:** Official Stripe Billing Documentation, Razorpay Subscriptions & RBI e-Mandate Frameworks, Meta WhatsApp Business Platform API Guides, and Architectural teardowns of industry leaders (Wati, Respond.io, ManyChat, Intercom)  
**Status:** Comprehensive Technical Research & Architecture Specification  

---

## Executive Summary

To scale the WhatsApp SaaS Portal into a commercial enterprise platform, it requires a resilient, multi-tiered subscription and billing engine. In communication-heavy B2B SaaS, billing maintenance is significantly more complex than standard flat-rate SaaS because of the **dual-component monetization model**:

1. **Software Platform Subscription (Recurring Tiers):** Fixed monthly or annual platform fees granting access to UI tooling, analytics, agent seats, contact capacities, phone number quotas, and campaign limits.
2. **Conversation & Messaging Consumption (Usage / Metred):** The underlying per-message or per-conversation utility costs charged by Meta for WhatsApp template categories (Marketing, Utility, Authentication, Service).

This document presents a primary-source investigation into how top industry platforms (**Wati, Respond.io, ManyChat, Intercom**) structure and maintain subscriptions, how billing infrastructure engines (**Stripe Billing, Razorpay Subscriptions, Paddle/Merchant of Record**) handle automated lifecycles, and how to implement this architecture within this repository's PostgreSQL, Drizzle ORM, Next.js Server Components, Server Actions, and BullMQ background workers.

---

## 1. Industry Benchmarking: How Top WhatsApp & Messaging Platforms Bill

Industry leaders in WhatsApp CRM and conversational automation handle subscriptions using distinct approaches tailored to their target markets.

### 1.1 Wati (wati.io) — Official WhatsApp Business Solution Provider (BSP)

* **Primary Sources:** [Wati Official Pricing](https://www.wati.io/pricing/), [Wati Documentation](https://support.wati.io/)
* **Platform Fee Structure:** Tiered subscriptions (**Growth**, **Pro**, **Business**) billed monthly or annually (with ~25% annual discount).
* **Seat / Agent Model:**
  * *Growth Plan:* Fixed 3 user seats included with **no option** to add more (forces tier upgrade).
  * *Pro & Business Plans:* Base of 5 seats included. Additional seats can be purchased on-demand as monthly add-ons (higher unit cost on Business due to advanced routing algorithms).
* **WhatsApp Conversation Costs:**
  * **Completely decoupled** from the platform subscription fee.
  * Operates on a **Prepaid Cash Wallet** balance within the portal. Tenants must top up their balance with a card or bank transfer before sending outbound campaigns.
  * Wati deducts Meta's official conversation rates plus a small platform markup (~10–20%) per sent template.
* **Automation & AI Limits:** Bundled quota of free monthly chatbot sessions / AI conversations. Once exhausted, automated flows stop or require purchasing add-on session packs.

---

### 1.2 Respond.io — Customer Conversation Management Platform

* **Primary Sources:** [Respond.io Pricing & Terms](https://respond.io/pricing), [Respond.io Billing & Usage Documentation](https://help.respond.io/)
* **Platform Fee Structure:** Tiered plans (**Starter**, **Growth**, **Advanced**, **Enterprise**) ranging from $79 to $349+/mo.
* **The "Monthly Active Contact" (MAC) Metric:**
  * Instead of penalizing businesses for total stored database contacts, Respond.io tracks **Monthly Active Contacts (MAC)**—defined as any unique contact who sends or receives a message during the billing cycle.
  * Base tiers bundle 1,000 MACs. Tenants can dynamically scale their MAC allocation tier directly in settings without switching core plans.
* **Overage Mechanism:**
  * Services **do not stop** when limits are exceeded.
  * Automatically bills on-demand overages in **fixed increments of 100 MACs** ($12–$15 per 100 MACs depending on tier) at cycle end.
* **Channel Pass-Through Policy:**
  * **Zero Markup Policy:** Charges $0 extra on Meta's native WhatsApp conversation fees.
  * Users maintain a channel credit balance or connect direct Meta WABA payment methods.
* **AI Credits:** Bundled monthly credits for AI Summaries and AI Agents. Exceeding the pool triggers auto-refill at $15 per 1,000 credits to avoid conversation dropouts.

---

### 1.3 ManyChat — Chat Marketing & Automation

* **Primary Sources:** [ManyChat Pricing Matrix](https://manychat.com/pricing), [ManyChat Billing Guide](https://support.manychat.com/)
* **Platform Fee Structure:** Granular tiered scaling based strictly on **Total Active Contacts** (250 contacts @ $17/mo, up to 25,000 contacts @ $199/mo).
* **Overage Handling & Cost Controls:**
  * Outbound automation does **not shut down** when the limit is breached; charges per-contact overages ($0.004 to $0.10 per extra contact depending on tier).
  * **Mid-Cycle Upgrade Waiver:** If a customer upgrades their tier mid-cycle, ManyChat waives accrued overage charges for that billing period and rolls usage into the higher plan.
  * **Safety Thresholds:** Customers can set max overage caps under *Settings > Billing* to prevent runaway bills from viral social traffic.
  * Automated email & in-app alerts at 70%, 90%, and 100% quota utilization.

---

### 1.4 Comparative Synthesis Matrix

| Dimension | Wati | Respond.io | ManyChat | Recommended for WhatsApp Portal |
| :--- | :--- | :--- | :--- | :--- |
| **Primary Metric** | Base Tier + Agent Seats | Base Tier + MACs + Seats | Total Active Contacts | **Base Tier + Contacts Quota + Team Seats** |
| **Meta Message Costs** | Prepaid Wallet with Markup | Direct Pass-through or Prepaid Credit | Direct Meta Billing / Twilio | **Dual Option: Direct Meta Card OR Prepaid Wallet** |
| **Overage Strategy** | Hard stop / Must top up | Automatic 100-contact block overage | Per-contact metered overage | **Soft warning at 80/90%, hard stop on new campaigns, graceful on chat** |
| **Seat Expansion** | Paid add-on seats (Pro+) | Paid add-on seats per month | Unlimited / Included | **Base bundle + Paid extra team seats** |
| **Dunning Grace Period** | 7 days grace | 7–14 days grace | 7 days grace | **7 days grace period with persistent banner** |

---

## 2. Subscription Lifecycle & Finite State Machine (FSM)

A production-grade subscription system cannot rely on simple booleans (`is_subscribed: true`). It must model an explicit, deterministic finite state machine backed by webhook synchronization.

### 2.1 State Transition Diagram

```mermaid
stateDiagram-v2
    [*] --> Incomplete: Checkout Started
    Incomplete --> Active: Payment Succeeded (1st Cycle)
    Incomplete --> IncompleteExpired: Payment Incomplete (23h Timeout)
    IncompleteExpired --> [*]

    [*] --> Trialing: Registered with Trial
    Trialing --> Active: Card Added & First Invoice Paid
    Trialing --> Canceled: Trial Ended without Payment

    Active --> Active: Recurring Renewal Succeeded
    Active --> PastDue: Renewal Payment Failed
    Active --> Canceled: Canceled at Period End (Scheduled)
    Active --> Paused: Paused by User or Admin

    PastDue --> Active: Smart Retry / Manual Payment Succeeded
    PastDue --> Unpaid: All Retries Exhausted (Grace Ended)
    PastDue --> Canceled: Dunning Max Threshold Reached

    Unpaid --> Active: Customer Updates Card & Clears Balance
    Unpaid --> Canceled: Final Termination

    Paused --> Active: Resumed
    Canceled --> [*]: Archived / Downgraded to Free
```

### 2.2 Formal State Definitions

According to official Stripe Billing and Razorpay Subscriptions specifications:

1. **`trialing`:**
   * Tenant is actively testing the platform without payment.
   * Full access to tier quotas (`plans.trial_days`).
   * When trial ends, the system automatically attempts the first invoice charge or downgrades to `free`.
2. **`active`:**
   * Account in good standing; all recurring invoices settled.
   * Full entitlement to all features, quotas, and worker queues.
3. **`past_due`:**
   * The recurring charge for the current cycle failed (card declined, expired, insufficient funds, or 3DS authentication required).
   * **Grace Period Window:** Typically 7 to 14 days.
   * Automated smart retries run in the background (e.g. Day 1, Day 3, Day 5, Day 7).
   * **App Behavior:** Global warning banner displayed; existing core services remain operational to prevent disrupting live customer chats.
4. **`unpaid` / `halted`:**
   * All retry attempts have failed and the grace period has elapsed.
   * Subscriptions remain formally open in the payment engine, but automated attempts stop.
   * **App Behavior:** Enter **Graceful Degradation** mode. High-volume marketing broadcasts and outbound CTWA campaigns are locked. Inbound customer messages in live chat remain readable.
5. **`canceled`:**
   * Subscription has been terminated either by the user or automatically after prolonged non-payment.
   * **Immediate vs. Period-End:** Standard cancellation sets `cancel_at_period_end = true`, retaining full access until `current_period_end`. At that point, the status flips to `canceled`.
6. **`paused`:**
   * Billing and quota renewals temporarily halted.

---

## 3. Database Schema Design (PostgreSQL & Drizzle ORM)

Our current schema contains only a single `plans` table and a `users.plan_id` reference. To support enterprise subscription management, we decouple customer billing profiles, recurring subscriptions, add-on line items, invoices, and audit trails.

### 3.1 Relational Architecture

```
┌─────────────────┐       1:1       ┌───────────────────────┐
│     users       ├─────────────────┤    billing_customers   │
└────────┬────────┘                 └───────────┬───────────┘
         │ 1:N (agent invites)                  │ 1:N
         ▼                                      ▼
┌─────────────────┐                 ┌───────────────────────┐
│  team_members   │                 │     subscriptions     │
└─────────────────┘                 └─────┬───────────┬─────┘
                                      1:N │           │ 1:N
                                          ▼           ▼
                         ┌───────────────────────┐ ┌─────────────┐
                         │  subscription_items   │ │  invoices   │
                         └───────────────────────┘ └─────────────┘
```

### 3.2 Drizzle ORM Schema Specification

Here is the production schema designed to integrate seamlessly into this codebase:

```typescript
import {
  pgTable,
  uuid,
  varchar,
  text,
  numeric,
  integer,
  jsonb,
  boolean,
  timestamp,
  uniqueIndex,
  index,
  pgEnum,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
import { users } from "./users";
import { plans } from "./plans";

// 1. Subscription Lifecycle Status Enum
export const subscriptionStatusEnum = pgEnum("subscription_status", [
  "incomplete",
  "incomplete_expired",
  "trialing",
  "active",
  "past_due",
  "unpaid",
  "canceled",
  "paused",
]);

// 2. Billing Provider Enum
export const billingProviderEnum = pgEnum("billing_provider", [
  "stripe",
  "razorpay",
  "paddle",
  "manual",
]);

/**
 * 3. Billing Customers
 * Maps internal tenant user to external payment gateway customer ID.
 */
export const billingCustomers = pgTable(
  "billing_customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: billingProviderEnum("provider").notNull().default("stripe"),
    providerCustomerId: varchar("provider_customer_id", { length: 255 })
      .notNull()
      .unique(),
    
    // Billing details for tax/invoicing
    billingEmail: varchar("billing_email", { length: 255 }),
    billingName: varchar("billing_name", { length: 255 }),
    taxId: varchar("tax_id", { length: 50 }), // GSTIN / VAT ID
    currency: varchar("currency", { length: 10 }).default("INR").notNull(),
    
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("billing_cust_user_provider_idx").on(table.userId, table.provider),
    index("billing_cust_provider_id_idx").on(table.providerCustomerId),
  ]
);

/**
 * 4. Subscriptions
 * Tracks active recurring lifecycle, periods, and cancellation schedules.
 */
export const subscriptions = pgTable(
  "subscriptions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    customerId: uuid("customer_id")
      .notNull()
      .references(() => billingCustomers.id, { onDelete: "cascade" }),
    planId: uuid("plan_id")
      .notNull()
      .references(() => plans.id, { onDelete: "restrict" }),
    
    provider: billingProviderEnum("provider").notNull(),
    providerSubscriptionId: varchar("provider_subscription_id", { length: 255 })
      .notNull()
      .unique(),
    
    status: subscriptionStatusEnum("status").notNull().default("trialing"),
    billingCycle: varchar("billing_cycle", { length: 20 }).default("monthly").notNull(),
    
    // Period Timestamps
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true }).notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true }).notNull(),
    
    // Cancellation tracking
    cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false).notNull(),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),
    
    // Scheduled plan changes (downgrades staged for cycle end)
    scheduledPlanId: uuid("scheduled_plan_id").references(() => plans.id),
    
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("sub_user_id_idx").on(table.userId),
    index("sub_status_idx").on(table.status),
    index("sub_provider_sub_idx").on(table.providerSubscriptionId),
    index("sub_current_period_end_idx").on(table.currentPeriodEnd),
  ]
);

/**
 * 5. Subscription Items / Add-ons
 * Handles variable quantities (extra agent seats, extra WhatsApp numbers).
 */
export const subscriptionItems = pgTable(
  "subscription_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    subscriptionId: uuid("subscription_id")
      .notNull()
      .references(() => subscriptions.id, { onDelete: "cascade" }),
    providerItemId: varchar("provider_item_id", { length: 255 }).notNull(),
    itemType: varchar("item_type", { length: 50 }).notNull(), // 'extra_seat', 'extra_number', 'mac_pack'
    quantity: integer("quantity").default(1).notNull(),
    unitPrice: numeric("unit_price", { precision: 10, scale: 2 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("sub_items_sub_id_idx").on(table.subscriptionId),
  ]
);

/**
 * 6. Processed Webhook Events (Idempotency Table)
 * Guarantees exactly-once processing of gateway notifications.
 */
export const processedWebhookEvents = pgTable(
  "processed_webhook_events",
  {
    id: varchar("id", { length: 255 }).primaryKey(), // provider event ID: evt_xxx or event_xxx
    provider: billingProviderEnum("provider").notNull(),
    eventType: varchar("event_type", { length: 100 }).notNull(),
    status: varchar("status", { length: 50 }).notNull(), // 'processed', 'ignored', 'failed'
    errorMessage: text("error_message"),
    payload: jsonb("payload").notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("webhook_provider_type_idx").on(table.provider, table.eventType),
  ]
);

/**
 * 7. Invoices Table
 * Local cached ledger of paid and open customer invoices.
 */
export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").references(() => subscriptions.id, { onDelete: "set null" }),
    providerInvoiceId: varchar("provider_invoice_id", { length: 255 }).notNull().unique(),
    
    amountDue: numeric("amount_due", { precision: 10, scale: 2 }).notNull(),
    amountPaid: numeric("amount_paid", { precision: 10, scale: 2 }).notNull(),
    currency: varchar("currency", { length: 10 }).default("INR").notNull(),
    status: varchar("status", { length: 50 }).notNull(), // 'paid', 'open', 'void', 'uncollectible'
    
    hostedInvoiceUrl: text("hosted_invoice_url"),
    invoicePdfUrl: text("invoice_pdf_url"),
    
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("invoices_user_id_idx").on(table.userId),
    index("invoices_status_idx").on(table.status),
  ]
);
```

---

## 4. Webhook Processing & Idempotency Pipeline

Payment gateways (Stripe, Razorpay, Paddle) operate under an **at-least-once delivery model**. Due to network retries, parallel webhook delivery, or endpoint timeouts, your webhook handler will receive identical events multiple times. Processing an event twice can lead to duplicate seat allocations, inverted prorations, or conflicting status flips.

### 4.1 The Production Webhook Ingestion Flow

```
                      Inbound Webhook HTTP POST
                                │
                                ▼
               ┌─────────────────────────────────┐
               │  Cryptographic Signature Check  │ ──► [Fail: 400 Bad Request]
               │  (HMAC SHA-256 via Secret Key)  │
               └────────────────┬────────────────┘
                                │ Valid
                                ▼
               ┌─────────────────────────────────┐
               │  Atomic DB Idempotency Insert   │
               │  INSERT INTO processed_webhooks │
               └────────────────┬────────────────┘
                                │
        ┌───────────────────────┴───────────────────────┐
        │ Success                                       │ Duplicate Key Error
        ▼                                               ▼
┌───────────────────────────────┐               ┌───────────────────────────────┐
│  Enqueue Job to BullMQ Queue  │               │   Return Immediate HTTP 200   │
│  (billing-webhook-worker)     │               │   (Already Processed)         │
└───────────────┬───────────────┘               └───────────────────────────────┘
                │
                ▼
┌───────────────────────────────┐
│ Return HTTP 200 Response (<1s)│
└───────────────────────────────┘
```

### 4.2 Webhook Event Mapping Matrix

| Event Name (Stripe / Razorpay) | Internal State Mutation | Business Logic Executed |
| :--- | :--- | :--- |
| `checkout.session.completed` / `subscription.authenticated` | Transition to `active` or `trialing` | Link tenant `billing_customers`, instantiate `subscriptions`, update `users.plan_id`. |
| `invoice.payment_succeeded` / `subscription.charged` | Ensure status is `active` | Update `current_period_start` and `current_period_end`. Clear any active `past_due` banners. Record entry in `invoices`. |
| `invoice.payment_failed` / `subscription.pending` | Transition status to `past_due` | Begin Dunning cycle. Emit real-time notification via Socket.IO to tenant. Keep live chat open. |
| `customer.subscription.updated` / `subscription.updated` | Update `plan_id`, items, cancel flags | Handle mid-cycle upgrades, seat expansion, or schedule flags (`cancel_at_period_end`). |
| `customer.subscription.deleted` / `subscription.halted` / `cancelled` | Transition to `canceled` or `unpaid` | Downgrade `users.plan_id` to free tier. Revoke premium feature access. Trigger email. |

### 4.3 Next.js Route Handler Implementation Pattern

```typescript
// app/api/billing/webhook/stripe/route.ts
import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { stripe } from "@/lib/billing/stripe";
import { db } from "@/lib/db";
import { processedWebhookEvents } from "@/lib/db/schema/subscriptions";
import { billingQueue } from "@/bullmq/billing-queue";

export async function POST(req: NextRequest) {
  const body = await req.text();
  const signature = (await headers()).get("stripe-signature");

  if (!signature) {
    return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  }

  let event;
  try {
    event = stripe.webhooks.constructEvent(
      body,
      signature,
      process.env.STRIPE_WEBHOOK_SECRET!
    );
  } catch (err: any) {
    return NextResponse.json({ error: `Signature verification failed: ${err.message}` }, { status: 400 });
  }

  // 1. Atomic Idempotency Check via Database Insert
  try {
    await db.insert(processedWebhookEvents).values({
      id: event.id,
      provider: "stripe",
      eventType: event.type,
      status: "pending",
      payload: event.data.object,
    });
  } catch (err: any) {
    // Unique violation (23505) means this event was already received and processed
    if (err.code === "23505" || err.message?.includes("unique")) {
      return NextResponse.json({ received: true, duplicate: true }, { status: 200 });
    }
    throw err;
  }

  // 2. Offload state transition processing to BullMQ worker to respond in <500ms
  await billingQueue.add("process-webhook-event", {
    eventId: event.id,
    eventType: event.type,
    data: event.data.object,
  });

  return NextResponse.json({ received: true }, { status: 200 });
}
```

---

## 5. Entitlement Engine & Multi-Tier Quota Enforcement

In a clean architecture, billing concepts (invoices, subscriptions, webhooks) must be completely decoupled from application domain operations (sending campaigns, inviting team agents, registering phone numbers).

The application interacts strictly with an **Entitlement Engine**.

### 5.1 The Three-Layer Enforcement Architecture

```
Layer 1: UI Layer (React 19 Components)
 ├── Render disabled buttons with tooltips ("Upgrade to Pro for more contacts")
 ├── Visual progress meters (e.g. 850 / 1,000 contacts used)
 └── Display dunning alerts when status is "past_due"

Layer 2: Edge & Server Actions / Route Handlers (Next.js 16)
 ├── Route guards asserting active plan status before executing mutations
 └── Centralized `assertQuota(tenantId, 'maxContacts')` throwing typed `QuotaExceededError`

Layer 3: Distributed Background Queues (BullMQ Worker)
 ├── Campaign queue worker validates quota before pulling batch chunks
 └── Halts dispatch if tenant quota is breached during an active run
```

### 5.2 Implementation: Entitlement Service Module

```typescript
// lib/billing/entitlements.ts
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema/users";
import { plans, type Plan } from "@/lib/db/schema/plans";
import { subscriptions } from "@/lib/db/schema/subscriptions";
import { contacts } from "@/lib/db/schema/contacts";
import { campaigns } from "@/lib/db/schema/campaigns";
import { teamMembers } from "@/lib/db/schema/team-members";
import { eq, count, sql } from "drizzle-orm";

export class QuotaExceededError extends Error {
  constructor(public resource: string, public current: number, public limit: number) {
    super(`Quota exceeded for ${resource}: ${current}/${limit}. Please upgrade your plan.`);
    this.name = "QuotaExceededError";
  }
}

export class SubscriptionSuspendedError extends Error {
  constructor(public status: string) {
    super(`Account action blocked because subscription is ${status}.`);
    this.name = "SubscriptionSuspendedError";
  }
}

/**
 * Fetches the active entitlement envelope for a tenant.
 */
export async function getTenantEntitlements(userId: string) {
  const [sub] = await db
    .select({
      subscription: subscriptions,
      plan: plans,
    })
    .from(subscriptions)
    .innerJoin(plans, eq(subscriptions.planId, plans.id))
    .where(eq(subscriptions.userId, userId))
    .limit(1);

  // Fallback to free default plan if no subscription record exists
  if (!sub) {
    const [userWithPlan] = await db
      .select({ plan: plans })
      .from(users)
      .leftJoin(plans, eq(users.planId, plans.id))
      .where(eq(users.id, userId));

    return {
      status: "active" as const,
      plan: userWithPlan?.plan || null,
      isDegraded: false,
    };
  }

  const isDegraded = sub.subscription.status === "unpaid" || sub.subscription.status === "canceled";

  return {
    status: sub.subscription.status,
    plan: sub.plan,
    isDegraded,
  };
}

/**
 * Asserts whether a tenant has capacity to add a resource.
 */
export async function assertCanAddContacts(userId: string, countToAdd: number = 1): Promise<void> {
  const { status, plan, isDegraded } = await getTenantEntitlements(userId);
  if (isDegraded) throw new SubscriptionSuspendedError(status);
  if (!plan) return; // Unlimited or unconfigured

  const [{ currentCount }] = await db
    .select({ currentCount: count() })
    .from(contacts)
    .where(eq(contacts.userId, userId));

  if (currentCount + countToAdd > plan.maxContacts) {
    throw new QuotaExceededError("contacts", currentCount + countToAdd, plan.maxContacts);
  }
}

/**
 * Asserts whether a tenant can launch an outbound marketing broadcast.
 */
export async function assertCanDispatchCampaign(userId: string, messageCount: number): Promise<void> {
  const { status, plan, isDegraded } = await getTenantEntitlements(userId);
  if (isDegraded) throw new SubscriptionSuspendedError(status);
  if (!plan) return;

  // 1. Check campaign count for billing month
  const [{ campaignCount }] = await db
    .select({ campaignCount: count() })
    .from(campaigns)
    .where(eq(campaigns.userId, userId));

  if (campaignCount >= plan.maxCampaigns) {
    throw new QuotaExceededError("campaigns", campaignCount + 1, plan.maxCampaigns);
  }

  // 2. Check message throughput quota if capped
  if (plan.maxMessages && messageCount > plan.maxMessages) {
    throw new QuotaExceededError("messages", messageCount, plan.maxMessages);
  }
}
```

---

## 6. Upgrades, Downgrades, Prorations & Resource Overflow

Changing plans mid-cycle introduces significant state edge cases that must be governed by strict business rules.

### 6.1 Upgrades (Immediate)
* **Rule:** Upgrades always take effect **immediately**.
* **Proration:**
  * Stripe / Razorpay automatically calculates the unused time on the previous plan and credits it against the new plan's cost.
  * The net difference is charged immediately.
* **Quota Updates:** New limits (`maxContacts`, `maxTeamMembers`, `maxCampaigns`) unlock instantly in the database.

### 6.2 Downgrades (Scheduled for Period End)
* **Rule:** Downgrades are **staged** to take effect at the conclusion of the current billing cycle (`current_period_end`).
* **Rationale:** The tenant has already paid for the full term under the higher tier.
* **Database State:** Set `subscriptions.scheduled_plan_id = newPlanId`. When the period rolls over, the webhook triggers the actual tier switch.

### 6.3 The "Resource Overflow" Dilemma
What happens if a tenant has **5 agent seats** and **8,000 contacts** on the Pro Plan, and downgrades to the Starter Plan (which allows only **2 agent seats** and **1,000 contacts**)?

Top SaaS platforms follow one of two patterns:

1. **Pre-Requisite Cleanup Pattern (Recommended for Seats/Numbers):**
   * The UI blocks scheduling the downgrade until the tenant manually deactivates extra agent seats and unlinks extra phone numbers.
   * *"You currently have 5 active agents. Please reduce your team to 2 agents before confirming your downgrade to Starter."*
2. **Grandfathered Read-Only Pattern (Recommended for Contacts):**
   * Existing contacts are not deleted (deleting customer data causes irreversible trust damage).
   * The tenant is flagged as `over_quota: true`.
   * **Mutation Freeze:** Creating *new* contacts or importing CSVs is blocked until the list size is brought below the 1,000 contact ceiling, or the tenant upgrades again.

---

## 7. Dunning Management & Graceful Degradation

**Involuntary churn** (failed payments due to card expiry, bank blocks, or transient network errors) accounts for 20% to 40% of all SaaS cancellations. Immediate account lockout alienates customers and damages their active WhatsApp customer conversations.

### 7.1 The Three-Stage Dunning Strategy

```
Day 0: Initial Failure
 ├── Gateway fires `invoice.payment_failed`
 ├── Subscription moves to `past_due`
 ├── Smart Retries scheduled automatically
 └── Subdued warning banner appears on tenant dashboard

Day 3: Second Failure
 ├── System dispatches transactional email with direct hosted invoice/card update link
 └── High-priority alert banner rendered in DashboardLayout

Day 7: Final Retry & Grace Period Expiry
 ├── Subscription moves to `unpaid`
 ├── Enter "Graceful Degradation" (Soft Suspension)
 └── Outbound marketing locked; inbound customer conversations preserved

Day 14+: Termination
 ├── Subscription transitions to `canceled`
 └── Downgrade to Free / Inactive tier
```

### 7.2 Graceful Degradation Matrix for WhatsApp SaaS

| Feature Area | During Grace Period (`past_due`) | During Soft Suspension (`unpaid`) | After Cancellation (`canceled`) |
| :--- | :--- | :--- | :--- |
| **Live Chat Inbox** | Full read & write access | Full read & write access (Preserves CX) | Read-only |
| **Inbound Webhooks** | Processed normally | Processed normally | Bypassed or queued |
| **Broadcasting & Campaigns** | Allowed | **Blocked** (Campaign creation locked) | **Blocked** |
| **CTWA Ads Orchestration** | Allowed | **Paused** (Ad creation disabled) | **Paused** |
| **Chatbot / Flow Automation**| Active | Active | Disabled |
| **Team Management** | Cannot invite new seats | Cannot invite new seats | Locked to 1 user |
| **Billing Portal** | Accessible | Accessible | Accessible |

---

## 8. Payment Gateway Selection: Stripe vs. Razorpay vs. Merchant of Record (MoR)

Because the existing database defaults to `currency: 'INR'`, and WhatsApp marketing has massive adoption across India, Southeast Asia, EMEA, and the Americas, gateway selection involves specific regulatory requirements.

### 8.1 Comparative Analysis

| Feature | Stripe Billing | Razorpay Subscriptions | Paddle / Lemon Squeezy (MoR) |
| :--- | :--- | :--- | :--- |
| **Best For** | Global B2B SaaS, US/EU/UK | India & Domestic INR Billing | Global SaaS wanting hands-off tax |
| **Recurring Mandates (India)**| Limited support for Indian cards | **Native UPI Autopay & Card e-Mandates** | Limited India conversion |
| **Customer Portal** | **Turnkey Hosted Portal** (zero code) | Custom UI required | Turnkey Hosted Customer Portal |
| **Regulatory Burden** | Merchant is liable for local tax | Merchant is liable for GST in India | **MoR handles all global VAT/sales tax** |
| **Webhook Quality** | Flawless developer tooling & CLI | Good webhook suite | Good webhook suite |
| **Developer API** | Best-in-class SDK | Mature Node.js SDK | Modern REST API |

### 8.2 India Regulatory Compliance (RBI e-Mandates & UPI Autopay)

If billing Indian customers in INR:
1. **Additional Factor of Authentication (AFA):** The Reserve Bank of India (RBI) mandates that every recurring payment arrangement must undergo 2-factor authentication (OTP) during the first setup transaction.
2. **Pre-Debit Notifications:** The gateway must dispatch an SMS/email notification to the cardholder at least **24 hours prior** to every automated recurring debit.
3. **Upper Transaction Limits:** Recurring transactions up to **₹15,000** can be processed automatically without an additional OTP. Charges exceeding ₹15,000 require an OTP on each renewal cycle.
4. **UPI Autopay Superiority:** Indian credit/debit card recurring mandates suffer from high bank failure rates. **UPI Autopay (NPCI)** provides 80–90%+ authorization success rates and is the preferred billing rail for Indian SaaS.

### 8.3 Recommended Architecture: The Gateway Abstraction Adapter

To avoid vendor lock-in, define a polymorphic interface:

```typescript
// lib/billing/types.ts
export interface BillingGateway {
  createCustomer(user: { id: string; email: string; name: string }): Promise<string>;
  createCheckoutSession(params: {
    customerId: string;
    planId: string;
    billingCycle: "monthly" | "yearly";
    successUrl: string;
    cancelUrl: string;
  }): Promise<{ checkoutUrl: string }>;
  createPortalSession(customerId: string, returnUrl: string): Promise<{ portalUrl: string }>;
  cancelSubscription(subscriptionId: string, atPeriodEnd: boolean): Promise<void>;
  verifyWebhookSignature(rawBody: string, signature: string): boolean;
}
```

---

## 9. WhatsApp Messaging Costs: The Dual Billing Model

Unlike standard software where server computation is the sole operational cost, WhatsApp messaging incurs direct per-message fees from Meta.

Meta categorizes messages into:
* **Marketing:** Conversational marketing broadcasts and promotions.
* **Utility:** Order updates, shipping confirmations, billing receipts.
* **Authentication:** OTPs, verification codes.
* **Service:** Inbound customer support inquiries (24-hour service window).

### Two Operating Models for the WhatsApp SaaS Portal:

#### Model A: Bring-Your-Own-Payment-Method (Direct Meta Billing)
* **Mechanism:** The tenant inputs their own corporate credit card directly inside **Meta Business Manager (Payment Methods)**.
* **Advantage:** Zero financial liability for the SaaS platform. If the tenant sends 500,000 broadcast messages, Meta bills their card directly. The SaaS platform only charges for its monthly subscription tier.
* **Fit:** Ideal for mid-market and enterprise businesses.

#### Model B: Platform Prepaid Credit Wallet (Reseller / BSP Model)
* **Mechanism:** The platform maintains a prepaid wallet table (`billing_wallets`). Tenants deposit funds (e.g. ₹5,000 or $100). As marketing campaigns run, the BullMQ worker deducts Meta's conversation cost (plus an optional 5–15% margin) from their local wallet.
* **Advantage:** Lower barrier to entry for small businesses without international credit cards; unlocks messaging markup revenue.
* **Fit:** Ideal for self-serve SMBs and agencies.

---

## 10. Concrete Implementation Roadmap for This Codebase

Here is the step-by-step technical implementation path to introduce full subscription maintenance into this repository:

```
┌────────────────────────────────────────────────────────┐
│ Phase 1: Database Migration                            │
│  - Run migration script creating `billing_customers`,  │
│    `subscriptions`, `processed_webhook_events`,       │
│    `invoices`, and `subscription_items`.               │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│ Phase 2: Gateway Integration & Webhook Ingestion       │
│  - Add Stripe SDK (`stripe`) and/or Razorpay SDK.     │
│  - Implement `/api/billing/webhook` with HMAC checks   │
│    and atomic DB idempotency inserts.                  │
│  - Create BullMQ billing worker queue.                 │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│ Phase 3: Entitlement & Quota Service Layer             │
│  - Create `lib/billing/entitlements.ts`.               │
│  - Attach quota checks to contact import, agent invite,│
│    and campaign dispatch in `scripts/worker.ts`.       │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│ Phase 4: Customer Portal & Upgrade UI Overhaul         │
│  - Upgrade `components/plans/UserPlansClient.tsx` to   │
│    initiate hosted checkout instead of dummy column    │
│    updates.                                            │
│  - Add "Manage Billing" button linking to Stripe       │
│    Customer Portal (invoices, card updates).           │
└──────────────────────────┬─────────────────────────────┘
                           │
                           ▼
┌────────────────────────────────────────────────────────┐
│ Phase 5: Dunning Interceptor & Graceful Degradation    │
│  - Inject persistent alert banner in `DashboardLayout` │
│    when `subscription.status === 'past_due'`.          │
│  - Block campaign dispatches when status is `unpaid`.  │
└────────────────────────────────────────────────────────┘
```

---

## 11. Primary Source Citations & References

1. **Stripe Billing Documentation:**
   * Subscription Object & Status Machine: [Stripe API Reference — Subscriptions](https://docs.stripe.com/api/subscriptions)
   * Subscription Lifecycle & Dunning: [Stripe Docs — How Subscriptions Work](https://docs.stripe.com/billing/subscriptions/overview)
   * Webhook Signature Verification & Idempotency: [Stripe Docs — Webhooks](https://docs.stripe.com/webhooks)
   * Customer Portal Configuration API: [Stripe Docs — Customer Portal](https://docs.stripe.com/customer-management)
2. **Razorpay Subscriptions & Compliance:**
   * Razorpay Subscriptions Overview: [Razorpay Subscriptions Guide](https://razorpay.com/docs/subscriptions/)
   * RBI Directive on e-Mandates & Card Tokenisation: [Razorpay Tokenisation & Mandates](https://razorpay.com/docs/payments/cards/tokenisation/)
   * UPI Autopay Architecture: [Razorpay UPI Autopay Documentation](https://razorpay.com/docs/payments/upi/autopay/)
3. **Meta WhatsApp Business Platform Documentation:**
   * Meta Cloud API Conversation-Based Pricing: [Meta for Developers — WhatsApp Pricing](https://developers.facebook.com/docs/whatsapp/pricing/)
   * Graph API v26.0 Business Management: [Meta Graph API Documentation](https://developers.facebook.com/docs/graph-api/)
4. **Industry Platforms Examined:**
   * Wati Pricing Architecture & Add-on Seats: [Wati Official Pricing](https://www.wati.io/pricing/)
   * Respond.io Monthly Active Contacts (MAC) & Overages: [Respond.io Terms & Billing](https://respond.io/pricing)
   * ManyChat Active Contacts & Threshold Limits: [ManyChat Billing Specifications](https://manychat.com/pricing)
