import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables from .env.local and .env
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { testRedisConnection } from "../bullmq/redis";
import { createCampaignWorker } from "../bullmq/worker";
import { createCampaignQueueEvents } from "../bullmq/events";
import { createBillingWorker } from "../bullmq/billing-worker";
import {
  createPlanExpiryWorker,
  setupPlanExpiryCron,
} from "../bullmq/plan-expiry-worker";

/**
 * Polls Redis connection with exponential backoff during container/daemon startup.
 * Prevents crash loops when Redis and worker services start concurrently.
 */
async function waitForRedis(maxAttempts = 10, initialDelayMs = 1500): Promise<boolean> {
  let delay = initialDelayMs;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    console.log(`🔌 [Attempt ${attempt}/${maxAttempts}] Testing Redis connection...`);
    const redisTest = await testRedisConnection();
    if (redisTest.connected) {
      console.log(`✅ Redis connected successfully (${redisTest.latencyMs}ms latency)`);
      return true;
    }
    console.warn(`⚠️ Redis not reachable yet (${redisTest.error}). Retrying in ${Math.round(delay / 1000)}s...`);
    if (attempt < maxAttempts) {
      await new Promise((res) => setTimeout(res, delay));
      delay = Math.min(delay * 1.5, 10000);
    }
  }
  return false;
}

async function startWorker() {
  console.log("==================================================");
  console.log("🚀 Starting WhatsApp Campaign BullMQ Worker Service");
  console.log("==================================================");

  // 1. Check Redis Connection with Resilience Retry
  const isRedisReady = await waitForRedis();
  if (!isRedisReady) {
    console.error("❌ Fatal: Unable to establish connection to Redis after retries.");
    console.error("👉 Please ensure Redis is running and REDIS_URL is configured in your environment.");
    process.exit(1);
  }

  // 2. Initialize Workers and Events Listener
  const campaignWorker = createCampaignWorker();
  const billingWorker = createBillingWorker();
  const planExpiryWorker = createPlanExpiryWorker();
  const events = createCampaignQueueEvents();

  // Register Daily Plan Expiry Cron (09:00 AM)
  await setupPlanExpiryCron();

  console.log("📡 Workers are active and waiting for campaign broadcast, billing jobs, and daily plan expiry cron...");

  // 3. Graceful Shutdown Handler
  let isShuttingDown = false;
  const shutdown = async (signal: string) => {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`\n🛑 Received ${signal}. Gracefully shutting down worker...`);

    const forceExitTimeout = setTimeout(() => {
      console.error("⚠️ Force exiting worker after 15s timeout.");
      process.exit(1);
    }, 15000);

    try {
      await campaignWorker.close();
      await billingWorker.close();
      await planExpiryWorker.close();
      await events.close();
      clearTimeout(forceExitTimeout);
      console.log("✅ Workers and queue event listeners closed cleanly.");
      process.exit(0);
    } catch (err) {
      clearTimeout(forceExitTimeout);
      console.error("❌ Error during worker shutdown:", err);
      process.exit(1);
    }
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  process.on("unhandledRejection", (reason) => {
    console.error("[Worker Unhandled Rejection]:", reason);
  });

  process.on("uncaughtException", (err) => {
    console.error("[Worker Uncaught Exception]:", err);
    shutdown("UNCAUGHT_EXCEPTION");
  });
}

startWorker().catch((err) => {
  console.error("Fatal error starting worker:", err);
  process.exit(1);
});
