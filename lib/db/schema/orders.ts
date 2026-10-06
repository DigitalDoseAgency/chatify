import {
  pgTable,
  serial,
  integer,
  varchar,
  text,
  numeric,
  timestamp,
  jsonb,
  index,
  uuid,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { conversations } from "./conversations";
import { contacts } from "./contacts";

export interface OrderItem {
  product_retailer_id: string;
  quantity: number;
  item_price: number;
  currency: string;
  name?: string;
  image_url?: string;
}

/**
 * WhatsApp Orders Table Schema
 * Stores incoming customer-submitted shopping carts from WhatsApp Cloud API.
 */
export const whatsappOrders = pgTable(
  "whatsapp_orders",
  {
    id: serial("id").primaryKey(),

    // Tenant ID
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),

    // Linked Conversation thread
    conversationId: integer("conversation_id").references(
      () => conversations.id,
      { onDelete: "set null" }
    ),

    // Linked Contact record
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),

    // Inbound Meta Message ID (wamid)
    wamid: varchar("wamid", { length: 255 }).notNull().unique(),

    // Customer Phone Number
    customerPhone: varchar("customer_phone", { length: 50 }).notNull(),

    // Customer Name (from WhatsApp profile or Contact)
    customerName: text("customer_name"),

    // Meta Catalog ID
    catalogId: varchar("catalog_id", { length: 255 }).notNull(),

    // Array of cart line items
    items: jsonb("items").$type<OrderItem[]>().notNull(),

    // Total quantity of items in order
    itemCount: integer("item_count").default(1).notNull(),

    // Customer-provided note / special instructions
    customerNote: text("customer_note"),

    // Computed total order value
    totalAmount: numeric("total_amount", { precision: 12, scale: 2 }).notNull(),

    // ISO Currency code (e.g. USD, INR, EUR)
    currency: varchar("currency", { length: 10 }).default("USD").notNull(),

    // Fulfillment status: pending | confirmed | fulfilled | cancelled
    status: varchar("status", { length: 50 }).default("pending").notNull(),

    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => [
    index("idx_whatsapp_orders_user_id").on(table.userId),
    index("idx_whatsapp_orders_status").on(table.userId, table.status),
    index("idx_whatsapp_orders_phone").on(table.userId, table.customerPhone),
    index("idx_whatsapp_orders_created_at").on(table.userId, table.createdAt),
  ]
);

export type WhatsAppOrder = typeof whatsappOrders.$inferSelect;
export type NewWhatsAppOrder = typeof whatsappOrders.$inferInsert;
