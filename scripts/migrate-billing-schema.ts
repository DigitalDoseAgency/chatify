import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables from .env.local and .env
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { ensureBillingTablesExist } from "../lib/db/queries/subscriptions";

async function runMigration() {
  console.log("Applying Billing & Subscriptions database migrations...");

  await ensureBillingTablesExist();

  console.log("✓ Billing tables (billing_customers, subscriptions, processed_webhook_events, invoices) and plans extensions created successfully!");
  process.exit(0);
}

runMigration().catch((err) => {
  console.error("Billing migration failed:", err);
  process.exit(1);
});
