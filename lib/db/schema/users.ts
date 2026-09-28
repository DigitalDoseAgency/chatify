import {
  pgTable,
  uuid,
  varchar,
  text,
  jsonb,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { userRoleEnum, userStatusEnum } from "./enums";
import { plans } from "./plans";

export const DEFAULT_OPT_OUT_KEYWORDS: string[] = [
  "STOP",
  "UNSUBSCRIBE",
  "CANCEL",
  "OPT OUT",
  "QUIT",
];

export const DEFAULT_OPT_OUT_MESSAGE =
  "You have been successfully unsubscribed and will no longer receive messages from us. If you ever need assistance or wish to reconnect in the future, please feel free to message us anytime. Have a wonderful day!";

/**
 * Users Table Schema
 */
export const users = pgTable(
  "users",
  {
    // Primary Key (UUID)
    id: uuid("id").primaryKey().defaultRandom(),

    // User details
    username: varchar("username", { length: 255 }).notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    phoneNumber: varchar("phone_number", { length: 50 }),
    password: varchar("password", { length: 255 }).notNull(),

    // Role and Status Enums
    role: userRoleEnum("role").default("user").notNull(),
    status: userStatusEnum("status").default("active").notNull(),

    // Subscription plan reference (Foreign key to plans table)
    planId: uuid("plan_id").references(() => plans.id, {
      onDelete: "set null",
      onUpdate: "cascade",
    }),

    // Opt-out keywords (case-insensitive triggers)
    optOutKeywords: jsonb("opt_out_keywords")
      .$type<string[]>()
      .default(DEFAULT_OPT_OUT_KEYWORDS),

    // Outbound professional opt-out confirmation message
    optOutMessage: text("opt_out_message").default(DEFAULT_OPT_OUT_MESSAGE),

    // Timestamps
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .$onUpdate(() => new Date()),
  },
  (table) => [
    uniqueIndex("users_email_idx").on(table.email),
    index("users_username_idx").on(table.username),
    index("users_phone_number_idx").on(table.phoneNumber),
    index("users_role_idx").on(table.role),
    index("users_status_idx").on(table.status),
    index("users_plan_id_idx").on(table.planId),
  ],
);

// Inferred TypeScript types
export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;

// Type Aliases for compatibility
export type Profile = User;
export type NewProfile = NewUser;
