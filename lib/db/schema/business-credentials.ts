import {
  pgTable,
  serial,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";

/**
 * Business Credentials Table Schema
 * Stores Meta WhatsApp Business Cloud API credentials and settings per user.
 */
export const businessCredentials = pgTable(
  "business_credentials",
  {
    // Primary Key (Sequential integer matching PostgreSQL int4 sequence)
    id: serial("id").primaryKey(),

    // User reference (Foreign key to users table with CASCADE on update & delete)
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // WhatsApp Business Account ID (WABA ID - optional if only Meta Ads connected)
    wabaId: varchar("waba_id", { length: 255 }),

    // WhatsApp Phone Number ID (optional if only Meta Ads connected)
    phoneNumberId: varchar("phone_number_id", { length: 255 }),

    // Normalized Display Phone Number (e.g. '+1 555-0100' or '15550100')
    displayPhoneNumber: varchar("display_phone_number", { length: 50 }),

    // Verified Business Name according to Meta WhatsApp Manager
    verifiedName: varchar("verified_name", { length: 255 }),

    // Connection Lifecycle Status ('connected', 'disconnected', 'expired')
    status: varchar("status", { length: 50 }).default("connected").notNull(),

    // Timestamp when connection was temporarily disconnected
    disconnectedAt: timestamp("disconnected_at", { withTimezone: true }),

    // Meta WhatsApp Cloud API Access Token (optional if only Meta Ads connected)
    accessToken: text("access_token"),

    // Cart & Catalog configurations
    isCartEnabled: boolean("is_cart_enabled").default(false).notNull(),
    isCatalogVisible: boolean("is_catalog_visible").default(false).notNull(),
    selectedCatalogId: varchar("selected_catalog_id", { length: 255 }),

    // Message tier / limit assigned by Meta (e.g. 'TIER_1K', 'TIER_10K', 'TIER_UNLIMITED', etc.)
    messageLimitByMeta: varchar("message_limit_by_meta", { length: 50 }),

    // Meta Ads & Conversions API (CAPI) Configurations
    adAccountId: varchar("ad_account_id", { length: 255 }),
    facebookPageId: varchar("facebook_page_id", { length: 255 }),
    metaDatasetId: varchar("meta_dataset_id", { length: 255 }),
    metaAdsAccessToken: text("meta_ads_access_token"),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (table) => [
    uniqueIndex("waba_id_user_id_idx").on(table.wabaId, table.userId),
    index("business_credentials_user_id_idx").on(table.userId),
    index("business_credentials_phone_number_id_idx").on(table.phoneNumberId),
  ],
);

// Inferred TypeScript types
export type BusinessCredential = typeof businessCredentials.$inferSelect;
export type NewBusinessCredential = typeof businessCredentials.$inferInsert;


