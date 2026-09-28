import "dotenv/config";
import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env.local") });
import postgres from "postgres";

async function addPlanIdToUsers() {
  const client = postgres(process.env.DATABASE_URL!, { prepare: false });

  try {
    console.log("Checking if users.plan_id column exists...");
    const cols = await client`
      SELECT column_name 
      FROM information_schema.columns 
      WHERE table_name = 'users' AND column_name = 'plan_id';
    `;

    if (cols.length === 0) {
      console.log("Adding plan_id column to users table...");
      await client`
        ALTER TABLE "users" 
        ADD COLUMN IF NOT EXISTS "plan_id" uuid REFERENCES "plans"("id") ON DELETE SET NULL;
      `;
      await client`
        CREATE INDEX IF NOT EXISTS "users_plan_id_idx" ON "users" ("plan_id");
      `;
      console.log("✓ Added plan_id column and index to users table!");
    } else {
      console.log("✓ users.plan_id column already exists.");
    }

    process.exit(0);
  } catch (err) {
    console.error("Migration failed:", err);
    process.exit(1);
  }
}

addPlanIdToUsers();
