import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { campaignStatusEnum, campaignGenderEnum } from "./enums";

/**
 * Campaigns Table Schema
 * Stores broadcast WhatsApp marketing campaigns, audience targeting criteria,
 * daily dispatch limits, schedules, and WhatsApp Cloud API template data.
 */
export const campaigns = pgTable(
  "campaigns",
  {
    // Primary Key (UUID)
    id: uuid("id").primaryKey().defaultRandom(),

    // Campaign Name
    name: varchar("name", { length: 255 }).notNull(),

    // User reference (Foreign key to users table with CASCADE on update & delete)
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Campaign lifecycle status ('pending', 'active', 'inactive', 'failed', 'completed')
    status: campaignStatusEnum("status").default("pending").notNull(),

    // Target audience category filters (e.g. array of category tags/names)
    category: jsonb("category").$type<string[] | Record<string, unknown>>(),

    // Target age range filter (e.g. "18-25", "25-45")
    ageRange: varchar("age_range", { length: 15 }),

    // Target gender filter ('male', 'female', 'other', 'all')
    gender: campaignGenderEnum("gender").default("all").notNull(),

    // Daily message sending rate limit
    dailyLimit: integer("daily_limit").default(250).notNull(),

    // Scheduled dispatch timestamp
    scheduledAt: timestamp("scheduled_at", { withTimezone: true }),

    // List of opt-out keyword triggers (e.g. ["STOP", "UNSUBSCRIBE"])
    optOutKeywords: jsonb("opt_out_keywords").$type<string[]>(),

    // Meta WhatsApp Cloud API template payload / configuration details
    whatsappTemplateData: jsonb("whatsapp_template_data").$type<
      Record<string, unknown>
    >(),

    // Dynamic variable mapping for WhatsApp template components
    whatsappTemplateVariables: jsonb("whatsapp_template_variables").$type<
      Record<string, unknown> | Array<Record<string, unknown>>
    >(),

    // Timestamps with timezone support
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (table) => [
    // Composite index for fast filtering by user, campaign name, and status
    index("campaigns_user_id_name_status_idx").on(
      table.userId,
      table.name,
      table.status,
    ),
    // Performance indexes for relational lookups and status filtering
    index("campaigns_user_id_idx").on(table.userId),
    index("campaigns_status_idx").on(table.status),
  ],
);

// Inferred TypeScript types for queries and mutations
export type Campaign = typeof campaigns.$inferSelect;
export type NewCampaign = typeof campaigns.$inferInsert;
