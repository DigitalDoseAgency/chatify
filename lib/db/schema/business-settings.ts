import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";

export interface DaySchedule {
  day: string;
  enabled: boolean;
  startTime: string;
  endTime: string;
}

export const DEFAULT_DAYS: DaySchedule[] = [
  { day: "Monday", enabled: true, startTime: "09:30", endTime: "18:30" },
  { day: "Tuesday", enabled: true, startTime: "09:30", endTime: "18:30" },
  { day: "Wednesday", enabled: true, startTime: "09:30", endTime: "18:30" },
  { day: "Thursday", enabled: true, startTime: "09:30", endTime: "18:30" },
  { day: "Friday", enabled: true, startTime: "09:30", endTime: "18:30" },
  { day: "Saturday", enabled: true, startTime: "10:00", endTime: "16:00" },
  { day: "Sunday", enabled: false, startTime: "10:00", endTime: "14:00" },
];

export const DEFAULT_WELCOME_MESSAGE =
  "Hi! Thanks for connecting. Someone from our team will get in touch soon.";

export const DEFAULT_OFF_HOURS_MESSAGE =
  "Hi! Thanks for connecting. Our team is unavailable right now. We'll be back at 9am tomorrow.";

export const DEFAULT_TIMEZONE = "Asia/Calcutta (+05:30)";

/**
 * Business Settings Table Schema
 * Stores automated welcome messages, off-hours auto-replies, and weekly working hours per tenant.
 */
export const businessSettings = pgTable(
  "business_settings",
  {
    id: uuid("id").primaryKey().defaultRandom(),

    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, {
        onDelete: "cascade",
        onUpdate: "cascade",
      }),

    welcomeEnabled: boolean("welcome_enabled").default(false).notNull(),
    welcomeMessage: text("welcome_message")
      .default(DEFAULT_WELCOME_MESSAGE)
      .notNull(),

    offHoursEnabled: boolean("off_hours_enabled").default(false).notNull(),
    offHoursMessage: text("off_hours_message")
      .default(DEFAULT_OFF_HOURS_MESSAGE)
      .notNull(),

    timezone: varchar("timezone", { length: 100 })
      .default(DEFAULT_TIMEZONE)
      .notNull(),

    schedules: jsonb("schedules")
      .$type<DaySchedule[]>()
      .default(DEFAULT_DAYS)
      .notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("business_settings_user_id_idx").on(table.userId),
    index("business_settings_created_at_idx").on(table.createdAt),
  ]
);

export type BusinessSettings = typeof businessSettings.$inferSelect;
export type NewBusinessSettings = typeof businessSettings.$inferInsert;

// Backward-compatible aliases
export const liveChatSettings = businessSettings;
export type LiveChatSettings = BusinessSettings;
export type NewLiveChatSettings = NewBusinessSettings;
