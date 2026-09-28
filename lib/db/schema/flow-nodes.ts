import {
  pgTable,
  varchar,
  uuid,
  real,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { flows } from "./flows";

/**
 * Flow Nodes Table Schema
 * Stores visual canvas node elements, coordinates, types, and configured content for automation flows.
 */
export const flowNodes = pgTable(
  "flow_nodes",
  {
    // Primary Key (Canvas node identifier string)
    id: varchar("id", { length: 64 }).primaryKey(),

    // Flow reference (Foreign key to flows table with CASCADE on update & delete)
    flowId: uuid("flow_id")
      .notNull()
      .references(() => flows.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Node Type (e.g. 'trigger', 'send_message', 'condition', 'input', etc.)
    nodeType: varchar("node_type", { length: 50 }).notNull(),

    // Canvas position coordinates
    posX: real("pos_x").default(0).notNull(),
    posY: real("pos_y").default(0).notNull(),

    // Node payload / configuration details
    content: jsonb("content").$type<Record<string, unknown>>().notNull(),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // Composite index on flow_id and node_type
    index("flow_nodes_flow_id_node_type_idx").on(
      table.flowId,
      table.nodeType,
    ),
    // Performance index for flow queries
    index("flow_nodes_flow_id_idx").on(table.flowId),
  ],
);

// Inferred TypeScript types
export type FlowNode = typeof flowNodes.$inferSelect;
export type NewFlowNode = typeof flowNodes.$inferInsert;
