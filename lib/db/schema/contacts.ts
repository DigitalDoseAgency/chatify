import {
  pgTable,
  uuid,
  varchar,
  integer,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { genderEnum } from "./enums";

/**
 * Contacts Table Schema
 * Stores audience phone numbers, names, and demographics per user.
 */
export const contacts = pgTable(
  "contacts",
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

    // Contact Name
    name: varchar("name", { length: 255 }),

    // Phone Number (only phone_number column)
    phoneNumber: varchar("phone_number", { length: 30 }).notNull(),

    // Categorization & Demographics
    category: varchar("category", { length: 255 }),
    age: integer("age"),
    gender: genderEnum("gender"),
    location: varchar("location", { length: 255 }),
    company: varchar("company", { length: 255 }),

    // Record Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).$onUpdate(
      () => new Date(),
    ),
  },
  (table) => [
    index("contacts_user_id_idx").on(table.userId),
    index("contacts_user_id_phone_number_idx").on(table.userId, table.phoneNumber),
    index("contacts_user_id_category_idx").on(table.userId, table.category),
    index("contacts_user_id_created_at_idx").on(table.userId, table.createdAt),
  ],
);

// Inferred TypeScript types
export type Contact = typeof contacts.$inferSelect;
export type NewContact = typeof contacts.$inferInsert;
