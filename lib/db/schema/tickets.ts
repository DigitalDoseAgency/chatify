import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  boolean,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import {
  ticketStatusEnum,
  ticketPriorityEnum,
  ticketCategoryEnum,
} from "./enums";

/**
 * Support Tickets Table Schema
 * Stores user support tickets for any issue (technical, billing, WhatsApp API, campaigns, etc.)
 */
export const tickets = pgTable(
  "tickets",
  {
    // Primary Key (UUID)
    id: uuid("id").primaryKey().defaultRandom(),

    // Unique Human-Readable Ticket Number / Reference Code (e.g. TCK-2026-AB12)
    ticketNumber: varchar("ticket_number", { length: 50 }).notNull(),

    // User reference (Foreign key to users table with CASCADE on update & delete)
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Issue Subject / Title
    subject: varchar("subject", { length: 255 }).notNull(),

    // Detailed description of the issue
    description: text("description").notNull(),

    // Ticket category / domain
    category: ticketCategoryEnum("category").default("general").notNull(),

    // Ticket priority level ('low', 'medium', 'high', 'urgent')
    priority: ticketPriorityEnum("priority").default("medium").notNull(),

    // Ticket lifecycle status ('open', 'in_progress', 'resolved', 'closed')
    status: ticketStatusEnum("status").default("open").notNull(),

    // Assigned support agent or admin user (nullable)
    assignedTo: uuid("assigned_to").references(() => users.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),

    // Media attachment URLs (screenshots, error logs, documents)
    attachments: jsonb("attachments").$type<string[]>().default([]).notNull(),

    // Optional tag identifier (e.g. 'book demo', 'lead', 'billing')
    tag: varchar("tag", { length: 100 }),

    // Contextual metadata (browser info, error payload, campaign_id, etc.)
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),

    // Resolution notes recorded when the ticket is resolved or closed
    resolutionNotes: text("resolution_notes"),

    // Timestamp when ticket was marked resolved
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),

    // Timestamp when ticket was marked closed
    closedAt: timestamp("closed_at", { withTimezone: true }),

    // Record creation timestamp
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    // Record update timestamp
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("tickets_ticket_number_idx").on(table.ticketNumber),
    index("tickets_user_id_idx").on(table.userId),
    index("tickets_status_idx").on(table.status),
    index("tickets_priority_idx").on(table.priority),
    index("tickets_category_idx").on(table.category),
    index("tickets_assigned_to_idx").on(table.assignedTo),
    index("tickets_created_at_idx").on(table.createdAt),
    index("tickets_tag_idx").on(table.tag),
    index("tickets_user_id_status_idx").on(table.userId, table.status),
  ]
);

/**
 * Support Ticket Messages Table Schema
 * Stores threaded replies and conversation messages for a support ticket.
 */
export const ticketMessages = pgTable(
  "ticket_messages",
  {
    // Primary Key (UUID)
    id: uuid("id").primaryKey().defaultRandom(),

    // Ticket Reference (Foreign key with CASCADE on delete & update)
    ticketId: uuid("ticket_id")
      .notNull()
      .references(() => tickets.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Sender Reference (Foreign key to users table)
    senderId: uuid("sender_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Sender role indicator ('user', 'admin', 'agent')
    senderRole: varchar("sender_role", { length: 50 }).default("user").notNull(),

    // Message body content
    message: text("message").notNull(),

    // File/media attachments for the message
    attachments: jsonb("attachments").$type<string[]>().default([]).notNull(),

    // Whether this is an internal staff-only note
    isInternalNote: boolean("is_internal_note").default(false).notNull(),

    // Record creation timestamp
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    // Record update timestamp
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    index("ticket_messages_ticket_id_idx").on(table.ticketId),
    index("ticket_messages_sender_id_idx").on(table.senderId),
    index("ticket_messages_ticket_id_created_at_idx").on(
      table.ticketId,
      table.createdAt
    ),
  ]
);

// Inferred TypeScript types for queries and mutations
export type Ticket = typeof tickets.$inferSelect;
export type NewTicket = typeof tickets.$inferInsert;

export type TicketMessage = typeof ticketMessages.$inferSelect;
export type NewTicketMessage = typeof ticketMessages.$inferInsert;
