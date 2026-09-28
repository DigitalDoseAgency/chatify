import {
  pgTable,
  varchar,
  uuid,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { flows } from "./flows";

/**
 * Flow Edges Table Schema
 * Stores graph connection edges between nodes in an automation flow canvas.
 */
export const flowEdges = pgTable(
  "flow_edges",
  {
    // Primary Key (Canvas edge identifier string)
    id: varchar("id", { length: 128 }).primaryKey(),

    // Flow reference (Foreign key to flows table with CASCADE on update & delete)
    flowId: uuid("flow_id")
      .notNull()
      .references(() => flows.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Source node identifier
    sourceNodeId: varchar("source_node_id", { length: 64 }).notNull(),

    // Target node identifier
    targetNodeId: varchar("target_node_id", { length: 64 }).notNull(),

    // Source connector handle identifier (e.g. 'source-1', 'true', 'false', 'default')
    sourceHandle: varchar("source_handle", { length: 64 }).notNull(),

    // Conditional routing criteria (e.g. 'default', 'button_reply', 'keyword_match', 'exact')
    conditionType: varchar("condition_type", { length: 64 }).default("default"),

    // Value matching condition for edge traversal
    conditionValue: varchar("condition_value", { length: 64 }).default(""),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // Composite index on flow_id and source_node_id
    index("flow_edges_flow_id_source_node_id_idx").on(
      table.flowId,
      table.sourceNodeId,
    ),
    // Performance index for flow queries
    index("flow_edges_flow_id_idx").on(table.flowId),
  ],
);

// Inferred TypeScript types
export type FlowEdge = typeof flowEdges.$inferSelect;
export type NewFlowEdge = typeof flowEdges.$inferInsert;
