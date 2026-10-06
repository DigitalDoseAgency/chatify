import {
  pgTable,
  varchar,
  text,
  integer,
  boolean,
  timestamp,
  index,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./users";

/**
 * Catalogs Table Schema
 * Stores Meta Product Catalogs owned or connected by tenant workspaces.
 */
export const catalogs = pgTable(
  "catalogs",
  {
    // Meta Catalog ID (e.g. "987654321012345")
    id: varchar("id", { length: 255 }).primaryKey(),

    // Tenant reference (foreign key to users table with CASCADE on delete)
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    // Meta Business Portfolio ID owning the catalog
    businessId: varchar("business_id", { length: 255 }),

    // Display name of the catalog
    name: varchar("name", { length: 255 }).notNull(),

    // Vertical / Category (e.g., 'commerce', 'catalog')
    vertical: varchar("vertical", { length: 100 }).default("commerce"),

    // Total products count reported by Meta
    productCount: integer("product_count").default(0).notNull(),

    // Whether this catalog is currently linked to the tenant's active WABA
    isLinkedToWaba: boolean("is_linked_to_waba").default(false).notNull(),

    // Associated WABA ID if linked
    wabaId: varchar("waba_id", { length: 255 }),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index("catalogs_user_id_idx").on(table.userId),
    index("catalogs_waba_id_idx").on(table.wabaId),
  ]
);

export type Catalog = typeof catalogs.$inferSelect;
export type NewCatalog = typeof catalogs.$inferInsert;
