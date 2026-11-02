import {
  pgTable,
  uuid,
  varchar,
  text,
  timestamp,
  jsonb,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";

export type EmailDeliveryStatus = "sent" | "failed";
export type EmailCategory =
  | "plan_expiry"
  | "subscription_alert"
  | "ticket_reply"
  | "adhoc"
  | "system";

/**
 * Email Dispatch Audit Logs Table
 * Records every outbound email attempt, recipient, status, and diagnostics.
 */
export const emailLogs = pgTable(
  "email_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    // Recipient information
    recipientEmail: varchar("recipient_email", { length: 255 }).notNull(),
    recipientUserId: uuid("recipient_user_id").references(() => users.id, {
      onDelete: "set null",
    }),

    // Operator who initiated manual send (null for automated background jobs)
    senderAdminId: uuid("sender_admin_id").references(() => users.id, {
      onDelete: "set null",
    }),

    category: varchar("category", { length: 50 })
      .$type<EmailCategory>()
      .notNull(),

    // Specific lifecycle milestone (e.g., '3_days_before', '1_day_before', 'expired', 'manual')
    milestone: varchar("milestone", { length: 50 }),

    subject: varchar("subject", { length: 255 }).notNull(),

    // Status & Error Diagnostics
    status: varchar("status", { length: 50 })
      .$type<EmailDeliveryStatus>()
      .default("sent")
      .notNull(),
    errorMessage: text("error_message"),

    // Contextual payload (e.g. { subscriptionId, planName, expiryDate, ticketId })
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),

    sentAt: timestamp("sent_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("email_logs_recipient_email_idx").on(table.recipientEmail),
    index("email_logs_recipient_user_id_idx").on(table.recipientUserId),
    index("email_logs_status_idx").on(table.status),
    index("email_logs_category_idx").on(table.category),
    index("email_logs_milestone_idx").on(table.milestone),
    index("email_logs_created_at_idx").on(table.createdAt),
  ]
);

export type EmailLog = typeof emailLogs.$inferSelect;
export type NewEmailLog = typeof emailLogs.$inferInsert;
