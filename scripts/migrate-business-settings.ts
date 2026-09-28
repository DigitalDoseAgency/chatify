import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables from .env.local and .env
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { client } from "../lib/db";

async function runMigration() {
  console.log("Applying Business Settings database migration...");

  // 1. Check if table live_chat_settings is a base table (not already a view)
  const existingTables = await client`
    SELECT table_name, table_type 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('live_chat_settings', 'business_settings');
  `;

  const isLiveChatBaseTable = existingTables.some(
    (t: any) => t.table_name === "live_chat_settings" && t.table_type === "BASE TABLE"
  );
  const isBusinessSettingsTable = existingTables.some(
    (t: any) => t.table_name === "business_settings" && t.table_type === "BASE TABLE"
  );

  if (isLiveChatBaseTable && !isBusinessSettingsTable) {
    console.log("Renaming live_chat_settings table to business_settings...");
    await client`ALTER TABLE "live_chat_settings" RENAME TO "business_settings";`;
  } else if (!isBusinessSettingsTable) {
    console.log("Creating business_settings table...");
    await client`
      CREATE TABLE IF NOT EXISTS "business_settings" (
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
  }

  // 2. Rename or ensure indexes
  await client`
    ALTER INDEX IF EXISTS "live_chat_settings_user_id_idx" 
    RENAME TO "business_settings_user_id_idx";
  `;
  await client`
    CREATE UNIQUE INDEX IF NOT EXISTS "business_settings_user_id_idx" 
    ON "business_settings" ("user_id");
  `;

  await client`
    ALTER INDEX IF EXISTS "live_chat_settings_created_at_idx" 
    RENAME TO "business_settings_created_at_idx";
  `;
  await client`
    CREATE INDEX IF NOT EXISTS "business_settings_created_at_idx" 
    ON "business_settings" ("created_at");
  `;

  // 3. Create backward-compatible view for live_chat_settings if it's not a base table
  const checkOldTable = await client`
    SELECT table_type 
    FROM information_schema.tables 
    WHERE table_schema = 'public' AND table_name = 'live_chat_settings';
  `;

  if (checkOldTable.length === 0 || checkOldTable[0].table_type === "VIEW") {
    console.log("Ensuring backward-compatible view live_chat_settings...");
    await client`
      CREATE OR REPLACE VIEW "live_chat_settings" AS 
      SELECT * FROM "business_settings";
    `;
  }

  // 4. Verify count
  const countResult = await client`
    SELECT count(*) as count FROM "business_settings";
  `;
  console.log(`✓ Migration complete! Total records in business_settings: ${countResult[0]?.count}`);

  process.exit(0);
}

runMigration().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
