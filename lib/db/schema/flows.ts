import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { flowStatusEnum } from "./enums";

/**
 * Flows Table Schema
 * Stores chatbot automation workflows and interactive message flows per user.
 */
export const flows = pgTable(
  "flows",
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

    // Flow name
    name: varchar("name", { length: 255 }).notNull(),

    // Flow description
    description: varchar("description", { length: 255 }),

    // Flow status ('active', 'inactive')
    status: flowStatusEnum("status").default("active").notNull(),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (table) => [
    // Composite index on user_id, name, status matching user_id_flow_name_status_idx
    index("user_id_flow_name_status_idx").on(
      table.userId,
      table.name,
      table.status,
    ),
    // Performance index for user lookups
    index("flows_user_id_idx").on(table.userId),
  ],
);

// Inferred TypeScript types
export type Flow = typeof flows.$inferSelect;
export type NewFlow = typeof flows.$inferInsert;
