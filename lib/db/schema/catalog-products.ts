import {
  pgTable,
  varchar,
  text,
  numeric,
  timestamp,
  index,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { catalogs } from "./catalogs";

/**
 * Catalog Products Table Schema
 * Stores cached product inventory items from connected Meta Product Catalogs.
 */
export const catalogProducts = pgTable(
  "catalog_products",
  {
    // Meta Product Item ID (e.g. "100203040506070")
    id: varchar("id", { length: 255 }).primaryKey(),

    // Reference to parent catalog
    catalogId: varchar("catalog_id", { length: 255 })
      .notNull()
      .references(() => catalogs.id, { onDelete: "cascade" }),

    // Tenant reference
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    // Merchant SKU / Retailer ID (Unique within the catalog)
    retailerId: varchar("retailer_id", { length: 255 }).notNull(),

    // Product Title
    name: text("name").notNull(),

    // Product Description
    description: text("description"),

    // Price string or numeric value
    price: numeric("price", { precision: 12, scale: 2 }).notNull(),

    // ISO 4217 Currency Code (e.g. "USD", "INR", "AED")
    currency: varchar("currency", { length: 10 }).notNull(),

    // Primary product image HTTPS URL
    imageUrl: text("image_url").notNull(),

    // Product detail page / website URL
    url: text("url"),

    // Stock availability ('in stock', 'out of stock', 'preorder', etc.)
    availability: varchar("availability", { length: 50 }).default("in stock").notNull(),

    // Product condition ('new', 'refurbished', 'used', etc.)
    condition: varchar("condition", { length: 50 }).default("new").notNull(),

    // Brand or manufacturer name
    brand: varchar("brand", { length: 255 }),

    // Category
    category: varchar("category", { length: 255 }),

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
    index("catalog_products_catalog_id_idx").on(table.catalogId),
    index("catalog_products_user_id_idx").on(table.userId),
    index("catalog_products_retailer_id_idx").on(table.retailerId),
  ]
);

export type CatalogProduct = typeof catalogProducts.$inferSelect;
export type NewCatalogProduct = typeof catalogProducts.$inferInsert;
