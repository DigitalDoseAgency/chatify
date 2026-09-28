import {
  pgTable,
  uuid,
  varchar,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./users";

/**
 * Agents Table Schema
 */
export const agents = pgTable(
  "agents",
  {
    // Primary Key (UUID)
    id: uuid("id").primaryKey().defaultRandom(),

    // User reference (Foreign key to users table)
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Agent Details
    name: varchar("name", { length: 255 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    password: varchar("password", { length: 255 }).notNull(),
    phoneNumber: varchar("phone_number", { length: 50 }),

    // Permissions (stored as JSON array of permission strings)
    permissions: jsonb("permissions").default([]).notNull(),

    // Status (e.g. active, inactive)
    status: varchar("status", { length: 50 }).default("active").notNull(),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date()
    ),
  },
  (table) => [
    index("agents_user_id_idx").on(table.userId),
    uniqueIndex("agents_email_idx").on(table.email),
    index("agents_status_idx").on(table.status),
    index("agents_created_at_idx").on(table.createdAt),
  ]
);

// Inferred TypeScript types
export type Agent = typeof agents.$inferSelect;
export type NewAgent = typeof agents.$inferInsert;
