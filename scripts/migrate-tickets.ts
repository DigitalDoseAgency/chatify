import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables from .env.local and .env
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { client } from "../lib/db";

async function runMigration() {
  console.log("Applying Support Tickets database migrations...");

  // 1. Create Enums idempotently
  await client`
    DO $$ BEGIN
      CREATE TYPE "ticket_status" AS ENUM('open', 'in_progress', 'resolved', 'closed');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;
  `;

  await client`
    DO $$ BEGIN
      CREATE TYPE "ticket_priority" AS ENUM('low', 'medium', 'high', 'urgent');
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;
  `;

  await client`
    DO $$ BEGIN
      CREATE TYPE "ticket_category" AS ENUM(
        'general',
        'technical',
        'billing',
        'account',
        'whatsapp_api',
        'campaign',
        'feature_request',
        'other'
      );
    EXCEPTION
      WHEN duplicate_object THEN null;
    END $$;
  `;

  // 2. Create Tickets Table
  await client`
    CREATE TABLE IF NOT EXISTS "tickets" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "ticket_number" varchar(50) NOT NULL,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      "subject" varchar(255) NOT NULL,
      "description" text NOT NULL,
      "category" "ticket_category" DEFAULT 'general' NOT NULL,
      "priority" "ticket_priority" DEFAULT 'medium' NOT NULL,
      "status" "ticket_status" DEFAULT 'open' NOT NULL,
      "assigned_to" uuid REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE,
      "attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "metadata" jsonb,
      "resolution_notes" text,
      "resolved_at" timestamp with time zone,
      "closed_at" timestamp with time zone,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now()
    );
  `;

  // 3. Create Ticket Messages Table
  await client`
    CREATE TABLE IF NOT EXISTS "ticket_messages" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "ticket_id" uuid NOT NULL REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      "sender_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      "sender_role" varchar(50) DEFAULT 'user' NOT NULL,
      "message" text NOT NULL,
      "attachments" jsonb DEFAULT '[]'::jsonb NOT NULL,
      "is_internal_note" boolean DEFAULT false NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now()
    );
  `;

  // 4. Create Indexes
  await client`CREATE UNIQUE INDEX IF NOT EXISTS "tickets_ticket_number_idx" ON "tickets" ("ticket_number");`;
  await client`CREATE INDEX IF NOT EXISTS "tickets_user_id_idx" ON "tickets" ("user_id");`;
  await client`CREATE INDEX IF NOT EXISTS "tickets_status_idx" ON "tickets" ("status");`;
  await client`CREATE INDEX IF NOT EXISTS "tickets_priority_idx" ON "tickets" ("priority");`;
  await client`CREATE INDEX IF NOT EXISTS "tickets_category_idx" ON "tickets" ("category");`;
  await client`CREATE INDEX IF NOT EXISTS "tickets_assigned_to_idx" ON "tickets" ("assigned_to");`;
  await client`CREATE INDEX IF NOT EXISTS "tickets_created_at_idx" ON "tickets" ("created_at");`;
  await client`CREATE INDEX IF NOT EXISTS "tickets_user_id_status_idx" ON "tickets" ("user_id", "status");`;

  await client`CREATE INDEX IF NOT EXISTS "ticket_messages_ticket_id_idx" ON "ticket_messages" ("ticket_id");`;
  await client`CREATE INDEX IF NOT EXISTS "ticket_messages_sender_id_idx" ON "ticket_messages" ("sender_id");`;
  await client`CREATE INDEX IF NOT EXISTS "ticket_messages_ticket_id_created_at_idx" ON "ticket_messages" ("ticket_id", "created_at");`;

  console.log("✓ Support tickets tables and indexes created successfully in database!");
  process.exit(0);
}

runMigration().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
