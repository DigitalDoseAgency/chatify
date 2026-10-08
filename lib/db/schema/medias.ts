import {
  pgTable,
  uuid,
  varchar,
  bigint,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { users } from "./users";

/**
 * Medias Table Schema
 * Stores uploaded media metadata (images, documents, audio, videos) associated with users.
 */
export const medias = pgTable(
  "medias",
  {
    // Primary Key (UUID with defaultRandom for Postgres / Supabase)
    id: uuid("id").primaryKey().defaultRandom(),

    // User reference (Foreign key to users table with CASCADE on update & delete)
    userId: uuid("user_id").references(() => users.id, {
      onDelete: "cascade",
      onUpdate: "cascade",
    }),

    // Original or stored filename
    filename: varchar("filename", { length: 255 }).notNull(),

    // Media MIME type (e.g., 'image/jpeg', 'application/pdf', 'video/mp4')
    mimeType: varchar("mime_type", { length: 50 }).notNull(),

    // File size in bytes (bigint mapped to number)
    sizeInBytes: bigint("size_in_bytes", { mode: "number" }).notNull(),

    // Timestamp with timezone support
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    // Composite index on user_id and filename
    index("medias_user_id_filename_idx").on(table.userId, table.filename),
    // Performance index for single user lookups
    index("medias_user_id_idx").on(table.userId),
  ],
);

// Inferred TypeScript types for queries and mutations
export type Media = typeof medias.$inferSelect;
export type NewMedia = typeof medias.$inferInsert;
