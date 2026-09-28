import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables from .env.local
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { client } from "../lib/db";

async function runMigration() {
  console.log("Applying Live Chat database migrations...");

  // 1. Add missing columns to conversations table idempotently
  await client`
    ALTER TABLE "conversations" 
    ADD COLUMN IF NOT EXISTS "unread_count" integer DEFAULT 0 NOT NULL;
  `;

  await client`
    ALTER TABLE "conversations" 
    ADD COLUMN IF NOT EXISTS "assigned_to" uuid REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  `;

  await client`
    ALTER TABLE "conversations" 
    ADD COLUMN IF NOT EXISTS "last_message_at" timestamp with time zone DEFAULT now() NOT NULL;
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "conversations_user_id_last_message_at_idx" 
    ON "conversations" ("user_id", "last_message_at");
  `;

  // 2. Add any missing columns to messages table
  await client`
    ALTER TABLE "messages" 
    ADD COLUMN IF NOT EXISTS "whatsapp_message_id" varchar(255);
  `;

  await client`
    ALTER TABLE "messages" 
    ADD COLUMN IF NOT EXISTS "meta_message_id" varchar(255);
  `;

  await client`
    ALTER TABLE "messages" 
    ADD COLUMN IF NOT EXISTS "media_url" text;
  `;

  await client`
    ALTER TABLE "messages" 
    ADD COLUMN IF NOT EXISTS "media_mime_type" varchar(100);
  `;

  await client`
    ALTER TABLE "messages" 
    ADD COLUMN IF NOT EXISTS "error_code" varchar(100);
  `;

  await client`
    ALTER TABLE "messages" 
    ADD COLUMN IF NOT EXISTS "error_message" text;
  `;

  // Sync meta_message_id with whatsapp_message_id if either was set
  await client`
    UPDATE "messages" 
    SET "meta_message_id" = "whatsapp_message_id" 
    WHERE "meta_message_id" IS NULL AND "whatsapp_message_id" IS NOT NULL;
  `;

  // 3. Create indexes
  await client`
    CREATE INDEX IF NOT EXISTS "messages_conversation_id_created_at_idx" 
    ON "messages" ("conversation_id", "created_at");
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "messages_business_id_created_at_idx" 
    ON "messages" ("business_id", "created_at");
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "messages_contact_id_idx" 
    ON "messages" ("contact_id");
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "messages_whatsapp_message_id_idx" 
    ON "messages" ("whatsapp_message_id");
  `;

  await client`
    CREATE UNIQUE INDEX IF NOT EXISTS "messages_meta_message_id_idx" 
    ON "messages" ("meta_message_id");
  `;

  console.log("✅ Live Chat database migrations applied successfully!");
  process.exit(0);
}

runMigration().catch((err) => {
  console.error("❌ Migration failed:", err);
  process.exit(1);
});
