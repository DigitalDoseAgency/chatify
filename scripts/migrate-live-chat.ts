import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables from .env.local and .env
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { client } from "../lib/db";

async function runMigration() {
  console.log("Applying Live Chat Settings database migration...");

  await client`
    CREATE TABLE IF NOT EXISTS "live_chat_settings" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      "welcome_enabled" boolean DEFAULT false NOT NULL,
      "welcome_message" text DEFAULT 'Hi! Thanks for connecting. Someone from our team will get in touch soon.' NOT NULL,
      "off_hours_enabled" boolean DEFAULT false NOT NULL,
      "off_hours_message" text DEFAULT 'Hi! Thanks for connecting. Our team is unavailable right now. We''ll be back at 9am tomorrow.' NOT NULL,
      "timezone" varchar(100) DEFAULT 'Asia/Calcutta (+05:30)' NOT NULL,
      "schedules" jsonb DEFAULT '[{"day":"Monday","enabled":true,"startTime":"09:30","endTime":"18:30"},{"day":"Tuesday","enabled":true,"startTime":"09:30","endTime":"18:30"},{"day":"Wednesday","enabled":true,"startTime":"09:30","endTime":"18:30"},{"day":"Thursday","enabled":true,"startTime":"09:30","endTime":"18:30"},{"day":"Friday","enabled":true,"startTime":"09:30","endTime":"18:30"},{"day":"Saturday","enabled":true,"startTime":"10:00","endTime":"16:00"},{"day":"Sunday","enabled":false,"startTime":"10:00","endTime":"14:00"}]'::jsonb NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now()
    );
  `;

  await client`
    CREATE UNIQUE INDEX IF NOT EXISTS "live_chat_settings_user_id_idx" 
    ON "live_chat_settings" ("user_id");
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "live_chat_settings_created_at_idx" 
    ON "live_chat_settings" ("created_at");
  `;

  console.log("✓ Live chat settings table and indexes created successfully in database!");
  process.exit(0);
}

runMigration().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
