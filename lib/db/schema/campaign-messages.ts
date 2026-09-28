import {
  pgTable,
  uuid,
  varchar,
  integer,
  text,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { campaigns } from "./campaigns";
import { campaignMessageStatusEnum } from "./enums";

/**
 * Campaign Messages Table Schema
 * Tracks individual outbound WhatsApp messages sent during a campaign broadcast,
 * including delivery lifecycle timestamps, customer demographics, and error diagnostics.
 */
export const campaignMessages = pgTable(
  "campaign_messages",
  {
    // Primary Key (Unique UUID with gen_random_uuid default)
    id: uuid("id").primaryKey().defaultRandom(),

    // Campaign Reference (Foreign key to campaigns table with CASCADE on update & delete)
    campaignId: uuid("campaign_id").references(() => campaigns.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),

    // Recipient WhatsApp phone number in E.164 format
    customerPhoneNumber: varchar("customer_phone_number", {
      length: 20,
    }).notNull(),

    // Delivery lifecycle status ('pending', 'sent', 'delivered', 'read', 'opted_out', 'failed')
    status: campaignMessageStatusEnum("status").default("pending").notNull(),

    // Customer demographic snapshot at time of broadcast (e.g. { age, gender, category, city })
    demographics: jsonb("demographics").$type<Record<string, unknown>>(),

    // Delivery lifecycle timestamps (UTC with timezone support)
    sentAt: timestamp("sent_at", { withTimezone: true }),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    readAt: timestamp("read_at", { withTimezone: true }),
    optedOutAt: timestamp("opted_out_at", { withTimezone: true }),
    failedAt: timestamp("failed_at", { withTimezone: true }),

    // Meta WhatsApp Cloud API Message ID (wamid.HBg...)
    metaMessageId: varchar("meta_message_id", { length: 255 }),

    // Number of retry attempts made for this message
    retryCount: integer("retry_count").default(0).notNull(),

    // Error details / diagnostics returned from Meta API or dispatch worker
    errorMessage: text("error_message"),

    // Audit timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (table) => [
    // Composite index for fast campaign delivery status analytics and queue worker filtering
    index("campaign_messages_campaign_id_status_idx").on(
      table.campaignId,
      table.status,
    ),
    // Performance indexes for recipient and campaign lookups
    index("campaign_messages_campaign_id_idx").on(table.campaignId),
    index("campaign_messages_customer_phone_number_idx").on(
      table.customerPhoneNumber,
    ),
    index("campaign_messages_status_idx").on(table.status),
  ],
);

// Inferred TypeScript types for queries and mutations
export type CampaignMessage = typeof campaignMessages.$inferSelect;
export type NewCampaignMessage = typeof campaignMessages.$inferInsert;
