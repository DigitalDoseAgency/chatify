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
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { plans } from "./plans";

export type SubscriptionStatus =
  | "incomplete"
  | "trialing"
  | "active"
  | "past_due"
  | "unpaid"
  | "canceled"
  | "paused";

export type BillingProvider = "razorpay" | "stripe" | "manual";

/**
 * Billing Customers Table
 * Maps internal tenant user ID to external payment gateway customer ID.
 */
export const billingCustomers = pgTable(
  "billing_customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    provider: varchar("provider", { length: 50 })
      .$type<BillingProvider>()
      .default("razorpay")
      .notNull(),
    providerCustomerId: varchar("provider_customer_id", { length: 255 })
      .notNull()
      .unique(),

    billingEmail: varchar("billing_email", { length: 255 }),
    billingName: varchar("billing_name", { length: 255 }),
    billingPhone: varchar("billing_phone", { length: 50 }),
    taxId: varchar("tax_id", { length: 50 }), // GSTIN / Tax identifier
    currency: varchar("currency", { length: 10 }).default("INR").notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("billing_cust_user_provider_idx").on(table.userId, table.provider),
    index("billing_cust_provider_id_idx").on(table.providerCustomerId),
  ]
);

/**
 * Subscriptions Table
 * Tracks recurring subscription lifecycle, billing cycles, mandate status, and scheduled changes.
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

    provider: varchar("provider", { length: 50 })
      .$type<BillingProvider>()
      .default("razorpay")
      .notNull(),
    providerSubscriptionId: varchar("provider_subscription_id", { length: 255 })
      .notNull()
      .unique(),

    status: varchar("status", { length: 50 })
      .$type<SubscriptionStatus>()
      .default("trialing")
      .notNull(),

    billingCycle: varchar("billing_cycle", { length: 20 })
      .default("monthly")
      .notNull(),

    // Period Boundaries
    currentPeriodStart: timestamp("current_period_start", { withTimezone: true })
      .defaultNow()
      .notNull(),
    currentPeriodEnd: timestamp("current_period_end", { withTimezone: true })
      .notNull(),

    // Cancellation & Trial Tracking
    cancelAtPeriodEnd: boolean("cancel_at_period_end").default(false).notNull(),
    canceledAt: timestamp("canceled_at", { withTimezone: true }),
    trialEndsAt: timestamp("trial_ends_at", { withTimezone: true }),

    // Scheduled Downgrades (staged for cycle rollover)
    scheduledPlanId: uuid("scheduled_plan_id").references(() => plans.id, {
      onDelete: "set null",
    }),

    // Dunning & Grace Period Tracking
    dunningGracePeriodEndsAt: timestamp("dunning_grace_period_ends_at", { withTimezone: true }),
    dunningAttemptCount: integer("dunning_attempt_count").default(0).notNull(),

    // Additional gateway metadata (mandate type, payment method tokens)
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("sub_user_id_idx").on(table.userId),
    index("sub_status_idx").on(table.status),
    index("sub_provider_sub_idx").on(table.providerSubscriptionId),
    index("sub_current_period_end_idx").on(table.currentPeriodEnd),
  ]
);

/**
 * Processed Webhook Events Table
 * Enforces atomic idempotency for incoming payment gateway events.
 */
export const processedWebhookEvents = pgTable(
  "processed_webhook_events",
  {
    id: varchar("id", { length: 255 }).primaryKey(), // Gateway Event ID (e.g. event_xxx or evt_xxx)
    provider: varchar("provider", { length: 50 })
      .$type<BillingProvider>()
      .default("razorpay")
      .notNull(),
    eventType: varchar("event_type", { length: 100 }).notNull(),
    status: varchar("status", { length: 50 }).default("pending").notNull(), // 'pending', 'processed', 'failed'
    errorMessage: text("error_message"),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    processedAt: timestamp("processed_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("webhook_provider_type_idx").on(table.provider, table.eventType),
    index("webhook_status_idx").on(table.status),
  ]
);

/**
 * Invoices Table
 * Maintains a local cached ledger of subscription charges and receipts.
 */
export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    subscriptionId: uuid("subscription_id").references(() => subscriptions.id, {
      onDelete: "set null",
    }),
    providerInvoiceId: varchar("provider_invoice_id", { length: 255 })
      .notNull()
      .unique(),

    amountDue: numeric("amount_due", { precision: 10, scale: 2 }).notNull(),
    amountPaid: numeric("amount_paid", { precision: 10, scale: 2 })
      .default("0")
      .notNull(),
    currency: varchar("currency", { length: 10 }).default("INR").notNull(),
    status: varchar("status", { length: 50 }).default("open").notNull(), // 'paid', 'open', 'void', 'uncollectible'

    hostedInvoiceUrl: text("hosted_invoice_url"),
    invoicePdfUrl: text("invoice_pdf_url"),

    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("invoices_user_id_idx").on(table.userId),
    index("invoices_status_idx").on(table.status),
    index("invoices_provider_id_idx").on(table.providerInvoiceId),
  ]
);

// Inferred TypeScript types
export type BillingCustomer = typeof billingCustomers.$inferSelect;
export type NewBillingCustomer = typeof billingCustomers.$inferInsert;

export type Subscription = typeof subscriptions.$inferSelect;
export type NewSubscription = typeof subscriptions.$inferInsert;

export type ProcessedWebhookEvent = typeof processedWebhookEvents.$inferSelect;
export type NewProcessedWebhookEvent = typeof processedWebhookEvents.$inferInsert;

export type Invoice = typeof invoices.$inferSelect;
export type NewInvoice = typeof invoices.$inferInsert;

/**
 * Plan Activities Table
 * Maintains an audit trail of all plan actions (activations, trials, upgrades, downgrades, cancellations).
 */
export const planActivities = pgTable(
  "plan_activities",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    planId: uuid("plan_id").references(() => plans.id, { onDelete: "set null" }),
    activityType: varchar("activity_type", { length: 50 }).notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    description: text("description"),
    amount: numeric("amount", { precision: 10, scale: 2 }),
    currency: varchar("currency", { length: 10 }).default("INR").notNull(),
    status: varchar("status", { length: 50 }).default("completed").notNull(),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("plan_act_user_id_idx").on(table.userId),
    index("plan_act_activity_type_idx").on(table.activityType),
    index("plan_act_created_at_idx").on(table.createdAt),
  ]
);

export type PlanActivity = typeof planActivities.$inferSelect;
export type NewPlanActivity = typeof planActivities.$inferInsert;
