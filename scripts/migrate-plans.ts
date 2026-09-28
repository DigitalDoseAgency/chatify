import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables from .env.local and .env
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { client } from "../lib/db";

async function runMigration() {
  console.log("Applying Plans database migrations...");

  // 1. Create Plans Table
  await client`
    CREATE TABLE IF NOT EXISTS "plans" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),

      "name" varchar(100) NOT NULL,
      "slug" varchar(100) UNIQUE NOT NULL,
      "description" text,

      "price" numeric(10,2) NOT NULL DEFAULT 0,
      "currency" varchar(10) NOT NULL DEFAULT 'INR',

      "billing_cycle" varchar(20) NOT NULL DEFAULT 'monthly'
        CHECK ("billing_cycle" in ('monthly', 'yearly', 'one_time')),

      "trial_days" integer NOT NULL DEFAULT 0,

      "max_whatsapp_numbers" integer NOT NULL DEFAULT 1,
      "max_team_members" integer NOT NULL DEFAULT 1,
      "max_contacts" integer NOT NULL DEFAULT 1000,
      "max_campaigns" integer NOT NULL DEFAULT 10,
      "max_messages" integer,

      "features" jsonb NOT NULL DEFAULT '{}'::jsonb,

      "is_active" boolean NOT NULL DEFAULT true,
      "is_public" boolean NOT NULL DEFAULT true,

      "sort_order" integer NOT NULL DEFAULT 0,

      "created_at" timestamp with time zone NOT NULL DEFAULT now(),
      "updated_at" timestamp with time zone NOT NULL DEFAULT now()
    );
  `;

  // 2. Create Indexes
  await client`CREATE UNIQUE INDEX IF NOT EXISTS "plans_slug_idx" ON "plans" ("slug");`;
  await client`CREATE INDEX IF NOT EXISTS "plans_is_active_idx" ON "plans" ("is_active");`;
  await client`CREATE INDEX IF NOT EXISTS "plans_is_public_idx" ON "plans" ("is_public");`;
  await client`CREATE INDEX IF NOT EXISTS "plans_sort_order_idx" ON "plans" ("sort_order");`;

  // 3. Add plan_id column to users table
  await client`
    ALTER TABLE "users" 
    ADD COLUMN IF NOT EXISTS "plan_id" uuid REFERENCES "plans"("id") ON DELETE SET NULL;
  `;
  await client`CREATE INDEX IF NOT EXISTS "users_plan_id_idx" ON "users" ("plan_id");`;

  console.log("✓ Plans table, indexes, and users.plan_id created successfully in database!");
  process.exit(0);
}

runMigration().catch((err) => {
  console.error("Plans migration failed:", err);
  process.exit(1);
});
