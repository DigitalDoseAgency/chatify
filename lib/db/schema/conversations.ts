import {
  pgTable,
  bigserial,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  index,
  integer,
  boolean,
} from "drizzle-orm/pg-core";
import { users } from "./users";
import { conversationStatusEnum, conversationSentByEnum } from "./enums";

/**
 * Conversations Table Schema
 * Stores one-on-one WhatsApp conversation history, messages, delivery states, and metadata.
 */
export const conversations = pgTable(
  "conversations",
  {
    // Primary Key (Auto-incrementing 64-bit integer)
    id: bigserial("id", { mode: "number" }).primaryKey(),

    // User reference (Foreign key to users table with CASCADE on update & delete)
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    // Customer WhatsApp phone number
    customerPhoneNumber: varchar("customer_phone_number", {
      length: 20,
    }).notNull(),

    // Message body content
    message: text("message").notNull(),

    // Conversation lifecycle status ('open', 'closed')
    status: conversationStatusEnum("status").default("open").notNull(),

    // Meta WhatsApp Message ID (wamid...)
    whatsappMessageId: varchar("whatsapp_message_id", { length: 128 }),

    // WhatsApp Message Type (e.g. 'text', 'image', 'document', 'audio', etc.)
    whatsappMessageType: varchar("whatsapp_message_type", {
      length: 30,
    }).default("text"),

    // Context / Contextual reply parent message ID
    replyToMessageId: varchar("reply_to_message_id", { length: 128 }),

    // Media attachment URL if message includes media
    mediaUrl: text("media_url"),

    // Custom metadata / payload stored as JSONB for Supabase / PostgreSQL optimization
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),

    // Sender type ('user', 'customer', 'bot', 'campaign')
    sentBy: conversationSentByEnum("sent_by").default("campaign").notNull(),

    // Unread count for conversation inbox
    unreadCount: integer("unread_count").default(0).notNull(),

    // Timestamp of the latest message activity
    lastMessageAt: timestamp("last_message_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    // Timestamp when message was sent
    sentAt: timestamp("sent_at", { withTimezone: true })
      .defaultNow()
      .notNull(),

    // Timestamp when message was read by recipient
    readAt: timestamp("read_at", { withTimezone: true }),

    // Click to WhatsApp (CTWA) Ad Referral & Attribution
    referralSourceId: varchar("referral_source_id", { length: 255 }),
    referralSourceType: varchar("referral_source_type", { length: 50 }),
    referralSourceUrl: text("referral_source_url"),
    referralHeadline: text("referral_headline"),
    referralBody: text("referral_body"),
    referralMediaType: varchar("referral_media_type", { length: 50 }),
    referralImageUrl: text("referral_image_url"),
    referralVideoUrl: text("referral_video_url"),
    ctwaClid: text("ctwa_clid"),
    isFreeWindowActive: boolean("is_free_window_active").default(false),
    freeWindowExpiresAt: timestamp("free_window_expires_at", { withTimezone: true }),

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
    index("conversations_user_id_customer_phone_number_idx").on(
      table.userId,
      table.customerPhoneNumber,
    ),
    index("conversations_user_phone_created_idx").on(
      table.userId,
      table.customerPhoneNumber,
      table.createdAt,
    ),
    index("conversations_user_id_last_message_at_idx").on(
      table.userId,
      table.lastMessageAt,
    ),
    index("conversations_user_id_status_idx").on(
      table.userId,
      table.status,
    ),
    index("conversations_customer_phone_idx").on(
      table.customerPhoneNumber,
    ),
    index("conversations_whatsapp_msg_id_idx").on(
      table.whatsappMessageId,
    ),
    index("conversations_reply_to_msg_id_idx").on(
      table.replyToMessageId,
    ),
  ],
);

// Inferred TypeScript types for queries and mutations
export type Conversation = typeof conversations.$inferSelect;
export type NewConversation = typeof conversations.$inferInsert;
