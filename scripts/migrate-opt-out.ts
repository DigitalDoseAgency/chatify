import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables from .env.local and .env
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { client } from "../lib/db";

async function runMigration() {
  console.log("Applying Opt-Out Keywords database migration to users table...");

  await client`
    ALTER TABLE "users" 
    ADD COLUMN IF NOT EXISTS "opt_out_keywords" jsonb DEFAULT '["STOP", "UNSUBSCRIBE", "CANCEL", "OPT OUT", "QUIT"]'::jsonb;
  `;

  await client`
    ALTER TABLE "users" 
    ADD COLUMN IF NOT EXISTS "opt_out_message" text DEFAULT 'You have been successfully unsubscribed and will no longer receive messages from us. If you ever need assistance or wish to reconnect in the future, please feel free to message us anytime. Have a wonderful day!';
  `;

  // Backfill any existing users where column is null
  await client`
    UPDATE "users" 
    SET "opt_out_keywords" = '["STOP", "UNSUBSCRIBE", "CANCEL", "OPT OUT", "QUIT"]'::jsonb 
    WHERE "opt_out_keywords" IS NULL;
  `;

  await client`
    UPDATE "users" 
    SET "opt_out_message" = 'You have been successfully unsubscribed and will no longer receive messages from us. If you ever need assistance or wish to reconnect in the future, please feel free to message us anytime. Have a wonderful day!' 
    WHERE "opt_out_message" IS NULL;
  `;

  console.log("✓ Successfully added opt_out_keywords and opt_out_message columns to users table!");
  process.exit(0);
}

runMigration().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
