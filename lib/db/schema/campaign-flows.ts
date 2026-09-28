import {
  pgTable,
  uuid,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { campaigns } from "./campaigns";

/**
 * Campaign Flows Table Schema
 * Junction / mapping table linking broadcast marketing campaigns to interactive automation chatbot flows.
 */
export const campaignFlows = pgTable(
  "campaign_flows",
  {
    // Primary Key (UUID)
    id: uuid("id").primaryKey().defaultRandom(),

    // Campaign Reference (Foreign key to campaigns table with CASCADE on update & delete)
    campaignId: uuid("campaign_id")
      .notNull()
      .references(() => campaigns.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Automation Flow Reference (UUID identifier for associated flow)
    flowId: uuid("flow_id").notNull(),

    // Timestamp with timezone support
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // Composite index for fast lookups by campaign_id and flow_id
    index("campaign_flows_campaign_id_flow_id_idx").on(
      table.campaignId,
      table.flowId,
    ),
    // Performance indexes for single column queries
    index("campaign_flows_campaign_id_idx").on(table.campaignId),
    index("campaign_flows_flow_id_idx").on(table.flowId),
  ],
);

// Inferred TypeScript types for queries and mutations
export type CampaignFlow = typeof campaignFlows.$inferSelect;
export type NewCampaignFlow = typeof campaignFlows.$inferInsert;
