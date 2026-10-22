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
  check,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export type BillingCycle = "monthly" | "yearly" | "one_time";

/**
 * Plans Table Schema
 * Stores subscription tiers, messaging limits, and quotas for WhatsApp portal tenants.
 */
export const plans = pgTable(
  "plans",
  {
    // Primary Key (UUID)
    id: uuid("id").primaryKey().defaultRandom(),

    // Plan naming & slug
    name: varchar("name", { length: 100 }).notNull(),
    slug: varchar("slug", { length: 100 }).notNull().unique(),
    description: text("description"),

    // Pricing & Currency
    price: numeric("price", { precision: 10, scale: 2 }).default("0").notNull(),
    currency: varchar("currency", { length: 10 }).default("INR").notNull(),

    // Billing Cycle ('monthly', 'yearly', 'one_time')
    billingCycle: varchar("billing_cycle", { length: 20 })
      .$type<BillingCycle>()
      .default("monthly")
      .notNull(),

    // Trial duration in days & toggle
    isTrialEnabled: boolean("is_trial_enabled").default(true).notNull(),
    trialDays: integer("trial_days").default(7).notNull(),

    // Razorpay Integration
    razorpayPlanId: varchar("razorpay_plan_id", { length: 255 }).unique(),

    // Quotas & Resource Capacities
    maxWhatsappNumbers: integer("max_whatsapp_numbers").default(1).notNull(),
    maxTeamMembers: integer("max_team_members").default(1).notNull(),
    maxContacts: integer("max_contacts").default(1000).notNull(),
    maxCampaigns: integer("max_campaigns").default(10).notNull(),
    maxMessages: integer("max_messages"),

    // Extended features & metadata stored as JSONB
    features: jsonb("features")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),

    // Status & Visibility Flags
    isActive: boolean("is_active").default(true).notNull(),
    isPublic: boolean("is_public").default(true).notNull(),

    // Display sort ordering
    sortOrder: integer("sort_order").default(0).notNull(),

    // Timestamps with Timezone
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("plans_slug_idx").on(table.slug),
    index("plans_is_active_idx").on(table.isActive),
    index("plans_is_public_idx").on(table.isPublic),
    index("plans_sort_order_idx").on(table.sortOrder),
    check(
      "plans_billing_cycle_check",
      sql`${table.billingCycle} in ('monthly', 'yearly', 'one_time')`
    ),
  ]
);

// Inferred TypeScript types
export type Plan = typeof plans.$inferSelect;
export type NewPlan = typeof plans.$inferInsert;
