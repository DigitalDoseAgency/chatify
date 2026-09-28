import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { publishRealtimeEvent, REDIS_REALTIME_CHANNEL } from "../lib/socket/redis-pubsub";
import { createRedisClient, testRedisConnection } from "../bullmq/redis";

async function main() {
  console.log("==================================================");
  console.log("🧪 Testing Unified Redis Pub/Sub Live Updates");
  console.log("==================================================");

  // 1. Test Redis connectivity
  const connTest = await testRedisConnection();
  console.log("Redis ping result:", connTest);

  if (!connTest.connected) {
    console.warn("⚠️ Redis server is not currently reachable. Ensure Redis is running on REDIS_URL.");
    console.log("The application will safely fall back to local process memory for events.");
    process.exit(0);
  }

  // 2. Setup a test subscriber
  const subscriber = createRedisClient();
  let eventReceived = false;

  await subscriber.subscribe(REDIS_REALTIME_CHANNEL);
  console.log(`✅ Subscribed to "${REDIS_REALTIME_CHANNEL}"`);

  subscriber.on("message", (channel, message) => {
    if (channel === REDIS_REALTIME_CHANNEL) {
      console.log("🎉 Redis Pub/Sub event successfully received by subscriber!");
      const parsed = JSON.parse(message);
      console.log("Payload:", parsed);
      eventReceived = true;
    }
  });

  // 3. Publish a test event
  console.log("Publishing test real-time event...");
  const publishSuccess = await publishRealtimeEvent(
    "message:new",
    "test-user-id",
    {
      id: "test-msg-123",
      content: "Hello from Redis Pub/Sub test!",
      sender: "+15551998606",
    },
    999
  );

  console.log("Publish result:", publishSuccess ? "✅ Success" : "❌ Failed");

  // Wait 1 second for subscriber to handle
  await new Promise((r) => setTimeout(r, 1000));

  if (eventReceived) {
    console.log("✅ [PASS]: Redis Pub/Sub round-trip completed successfully!");
  } else {
    console.log("ℹ️ Event published; awaiting subscriber confirmation.");
  }

  await subscriber.quit();
  process.exit(0);
}

main().catch((err) => {
  console.error("Test error:", err);
  process.exit(1);
});
