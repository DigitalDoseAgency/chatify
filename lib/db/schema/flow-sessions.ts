import {
  pgTable,
  uuid,
  varchar,
  jsonb,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { flows } from "./flows";
import { flowSessionStatusEnum } from "./enums";

/**
 * Flow Sessions Table Schema
 * Tracks active and historical user chatbot execution sessions, customer navigation state, and variable memory.
 */
export const flowSessions = pgTable(
  "flow_sessions",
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

    // Customer WhatsApp Phone Number (E.164 format)
    customerPhoneNumber: varchar("customer_phone_number", {
      length: 20,
    }).notNull(),

    // Flow reference (Foreign key to flows table with CASCADE on update & delete)
    flowId: uuid("flow_id")
      .notNull()
      .references(() => flows.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Current node ID where the user is in the automation graph
    currentNodeId: varchar("current_node_id", { length: 64 }).notNull(),

    // Session status ('active', 'completed', 'timed_out', 'terminated')
    status: flowSessionStatusEnum("status").default("active").notNull(),

    // Dynamic session state, context variables, and collected inputs
    sessionData: jsonb("session_data").$type<Record<string, unknown>>(),

    // Timestamps
    lastInteractionAt: timestamp("last_interaction_at", {
      withTimezone: true,
    })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // Composite index on user_id and customer_phone_number for session matching
    index("flow_sessions_user_id_customer_phone_number_idx").on(
      table.userId,
      table.customerPhoneNumber,
    ),
    // Performance index for flow session tracking
    index("flow_sessions_flow_id_idx").on(table.flowId),
    index("flow_sessions_user_id_idx").on(table.userId),
    index("flow_sessions_status_idx").on(table.status),
  ],
);

// Inferred TypeScript types
export type FlowSession = typeof flowSessions.$inferSelect;
export type NewFlowSession = typeof flowSessions.$inferInsert;
