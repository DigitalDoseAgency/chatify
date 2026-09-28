import { config } from "dotenv";
import { resolve } from "path";

// Load environment
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import {
  db,
  conversations,
  messages,
  users,
  getOrCreateConversation,
  createMessage,
  getMessageByMetaId,
  updateMessageStatus,
  getMessagesByConversationId,
  resetConversationUnread,
} from "../lib/db";
import {
  isCustomerServiceWindowActive,
  verifyMetaWebhookSignature,
} from "../lib/meta/whatsapp-messaging";
import { cleanPhoneNumber } from "../lib/meta/constants";
import { eq } from "drizzle-orm";

async function verifyAll() {
  console.log("==================================================");
  console.log("🧪 WhatsApp Live Messaging Module Verification");
  console.log("==================================================");

  let passed = 0;
  let failed = 0;

  function assert(name: string, condition: boolean, extra?: any) {
    if (condition) {
      console.log(`✅ [PASS]: ${name}`);
      passed++;
    } else {
      console.error(`❌ [FAIL]: ${name}`, extra || "");
      failed++;
    }
  }

  // 1. Check Phone Number Cleaning
  const cleaned = cleanPhoneNumber("+1 (555) 199-8606");
  assert("cleanPhoneNumber strips non-digits", cleaned === "15551998606", cleaned);

  // 2. Customer Service Window (24h)
  const now = new Date();
  const windowActive = isCustomerServiceWindowActive(now);
  assert("isCustomerServiceWindowActive returns true for recent message", windowActive.isActive);

  const thirtyHoursAgo = new Date(Date.now() - 30 * 60 * 60 * 1000);
  const windowExpired = isCustomerServiceWindowActive(thirtyHoursAgo);
  assert("isCustomerServiceWindowActive returns false for 30h old message", !windowExpired.isActive);

  // 3. Webhook HMAC-SHA256 Signature Verification
  const crypto = await import("crypto");
  const secret = "test_secret_123";
  const body = JSON.stringify({ test: "data" });
  const sig = crypto.createHmac("sha256", secret).update(body).digest("hex");
  const sigHeader = `sha256=${sig}`;

  const isSigValid = verifyMetaWebhookSignature(body, sigHeader, secret);
  assert("verifyMetaWebhookSignature validates correct signature", isSigValid);

  const isSigInvalid = verifyMetaWebhookSignature(body, "sha256=invalid_hash", secret);
  assert("verifyMetaWebhookSignature rejects invalid signature", !isSigInvalid);

  // 4. Database Persistence & Isolation
  // Find a test user to perform non-destructive thread test
  const [testUser] = await db.select().from(users).limit(1);

  if (testUser) {
    const testPhone = "9999999999";
    const conv = await getOrCreateConversation(testUser.id, testPhone, "Verification test thread");
    assert("getOrCreateConversation returns valid conversation", Boolean(conv?.id));

    // Test message creation
    const testWamid = `test_wamid_${Date.now()}`;
    const testMsg = await createMessage({
      conversationId: conv.id,
      businessId: testUser.id,
      direction: "inbound",
      messageType: "text",
      content: "Hello from verification script",
      metaMessageId: testWamid,
      status: "delivered",
    });
    assert("createMessage inserts message successfully", Boolean(testMsg?.id));

    // Test Idempotency lookup
    const foundMsg = await getMessageByMetaId(testWamid);
    assert("getMessageByMetaId retrieves existing message by wamid", foundMsg?.id === testMsg?.id);

    // Test Message Status Update
    const updated = await updateMessageStatus(testWamid, "read");
    assert("updateMessageStatus transitions status to read", updated?.status === "read");

    // Test Conversation Messages Query
    const list = await getMessagesByConversationId(conv.id, testUser.id);
    assert("getMessagesByConversationId returns conversation messages", list.some((m) => m.id === testMsg.id));

    // Test Mark As Read
    const resetSuccess = await resetConversationUnread(conv.id, testUser.id);
    assert("resetConversationUnread sets unread_count = 0", resetSuccess);

    // Clean up test message and thread
    await db.delete(messages).where(eq(messages.id, testMsg.id));
    await db.delete(conversations).where(eq(conversations.id, conv.id));
    console.log("🧹 Cleaned up test database records.");
  } else {
    console.warn("⚠️ No user found in database to run live DB tests (run after seeding/signup)");
  }

  console.log("==================================================");
  console.log(`Results: ${passed} passed, ${failed} failed.`);
  console.log("==================================================");

  process.exit(failed > 0 ? 1 : 0);
}

verifyAll().catch((err) => {
  console.error("Verification encountered fatal error:", err);
  process.exit(1);
});
