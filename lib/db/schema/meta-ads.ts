import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";

/**
 * Meta Ads Table Schema
 * Stores Click to WhatsApp (CTWA) ad campaigns, ad sets, creatives, daily budgets,
 * status, copy, welcome experiences, and telemetry insights.
 */
export const metaAds = pgTable(
  "meta_ads",
  {
    // Primary Key (UUID)
    id: uuid("id").primaryKey().defaultRandom(),

    // User reference (Foreign key to users table with CASCADE on update & delete)
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Meta Identifiers across the Marketing API hierarchy
    metaCampaignId: varchar("meta_campaign_id", { length: 255 }).notNull(),
    metaAdSetId: varchar("meta_ad_set_id", { length: 255 }).notNull(),
    metaCreativeId: varchar("meta_creative_id", { length: 255 }).notNull(),
    metaAdId: varchar("meta_ad_id", { length: 255 }).notNull(),

    // Ad Details
    name: varchar("name", { length: 255 }).notNull(),
    objective: varchar("objective", { length: 50 }).notNull(), // 'OUTCOME_ENGAGEMENT', 'OUTCOME_LEADS', etc.
    status: varchar("status", { length: 50 }).default("PAUSED").notNull(), // 'ACTIVE', 'PAUSED', 'ARCHIVED'
    dailyBudget: integer("daily_budget"), // In account currency smallest unit (cents/paise)
    currency: varchar("currency", { length: 10 }).default("USD").notNull(),

    // Creative Content
    headline: text("headline"),
    primaryText: text("primary_text"),
    mediaUrl: text("media_url"),
    mediaType: varchar("media_type", { length: 20 }).default("image").notNull(), // 'image' | 'video'
    imageHash: varchar("image_hash", { length: 255 }),

    // WhatsApp Greeting & Icebreakers Experience
    welcomeMessageType: varchar("welcome_message_type", { length: 50 }).default("autofill"), // 'autofill' | 'ice_breakers'
    welcomeMessageData: jsonb("welcome_message_data").$type<Record<string, unknown>>(),

    // Performance Telemetry & Diagnostics from Meta Marketing API
    cachedInsights: jsonb("cached_insights").$type<{
      impressions?: number;
      reach?: number;
      spend?: number;
      cpc?: number;
      cpm?: number;
      ctr?: number;
      clicks?: number;
      inlineLinkClicks?: number;
      costPerInlineLinkClick?: number;
      frequency?: number;
      conversationsStarted?: number;
      costPerConversation?: number;
      results?: number;
      costPerResult?: number;
      resultType?: string;
      optimizationGoal?: string;
      lastSyncedAt?: string;
      ctaType?: string;
      qualityRanking?: string;
      engagementRateRanking?: string;
      conversionRateRanking?: string;
      previewShareableLink?: string;
      issuesInfo?: Array<{
        error_code?: number;
        error_message?: string;
        error_summary?: string;
        error_type?: string;
      }>;
      adReviewFeedback?: Record<string, unknown>;
      targeting?: Record<string, any>;
      destinationType?: string;
      bidStrategy?: string;
      billingEvent?: string;
      pacingType?: string[];
      startTime?: string;
      endTime?: string;
      buyingType?: string;
      specialAdCategories?: string[];
      budgetRemaining?: string | number;
      lifetimeBudget?: string | number;
      promotedObject?: Record<string, any>;
      adSetName?: string;
      campaignName?: string;
      creativeName?: string;
      linkUrl?: string;
      rawAdSnapshot?: Record<string, any>;
    }>(),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (table) => [
    index("meta_ads_user_id_idx").on(table.userId),
    index("meta_ads_meta_ad_id_idx").on(table.metaAdId),
    index("meta_ads_user_id_status_idx").on(table.userId, table.status),
  ],
);

// Inferred TypeScript types
export type MetaAd = typeof metaAds.$inferSelect;
export type NewMetaAd = typeof metaAds.$inferInsert;
