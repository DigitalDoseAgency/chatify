import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

import { client, db } from "@/lib/db";
import { businessCredentials } from "@/lib/db/schema/business-credentials";
import { eq } from "drizzle-orm";

async function main() {
  try {
    console.log("Checking and applying selected_catalog_id migration...");

    // 1. Add selected_catalog_id column to business_credentials if not exists
    await client`
      ALTER TABLE "business_credentials" 
      ADD COLUMN IF NOT EXISTS "selected_catalog_id" varchar(255);
    `;
    console.log("✓ Column selected_catalog_id added or confirmed.");

    // 2. If catalog_id exists and has data, backfill selected_catalog_id
    await client`
      UPDATE "business_credentials" 
      SET "selected_catalog_id" = "catalog_id" 
      WHERE "selected_catalog_id" IS NULL AND "catalog_id" IS NOT NULL;
    `;
    console.log("✓ Backfilled selected_catalog_id from catalog_id if applicable.");

    // 3. Verify Drizzle query on business_credentials
    const testUserId = "d26446c7-390b-479a-a813-c0212bfe9522";
    const res = await db
      .select()
      .from(businessCredentials)
      .where(eq(businessCredentials.userId, testUserId))
      .limit(1);

    console.log("✓ Successfully executed Drizzle query for user:", testUserId);
    console.log("Query result:", res[0] ? { id: res[0].id, userId: res[0].userId, selectedCatalogId: res[0].selectedCatalogId } : "No record found (clean empty return)");
  } catch (err) {
    console.error("Migration/verification failed:", err);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

main();
