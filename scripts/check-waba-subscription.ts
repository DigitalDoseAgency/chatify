import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { getWabaSubscriptions, subscribeWabaToApp } from "../lib/meta/client";
import { db, businessCredentials } from "../lib/db";

async function main() {
  console.log("==================================================");
  console.log("🔍 Checking WhatsApp Business Webhook Subscription");
  console.log("==================================================");

  // Read credentials from DB or notes
  const [cred] = await db.select().from(businessCredentials).limit(1);

  const wabaId = cred?.wabaId || process.env.WHATSAPP_BUSINESS_ACCOUNT_ID || "4482102432109357";
  const accessToken = cred?.accessToken || process.env.META_SYSTEM_USER_TOKEN;

  if (!wabaId || !accessToken) {
    console.warn("⚠️ No WABA ID or Access Token found in database or environment.");
    console.log("When credentials are saved via OAuth or manual setup, subscribeWabaToApp() is called automatically.");
    process.exit(0);
  }

  console.log(`Checking subscriptions for WABA ID: ${wabaId}...`);
  const subs = await getWabaSubscriptions(wabaId, accessToken);
  console.log("Current subscriptions response:", subs);

  if (subs.success && Array.isArray(subs.data) && subs.data.length > 0) {
    console.log("✅ WABA is currently subscribed to webhooks!");
  } else {
    console.log("ℹ️ WABA is not yet subscribed. Attempting subscription now...");
    const subResult = await subscribeWabaToApp(wabaId, accessToken);
    console.log("Subscription result:", subResult);
  }

  process.exit(0);
}

main().catch((err) => {
  console.error("Error checking WABA subscription:", err);
  process.exit(1);
});
