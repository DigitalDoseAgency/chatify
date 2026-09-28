import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { client } from "../lib/db";

async function cleanConversationsAndMessages() {
  console.log("🧹 Starting database cleanup for conversations and messages...");

  try {
    // 1. Get current count of conversations and messages
    const [messagesCountResult] = await client`SELECT COUNT(*)::int as count FROM "messages";`;
    const [conversationsCountResult] = await client`SELECT COUNT(*)::int as count FROM "conversations";`;

    const messageCount = messagesCountResult?.count || 0;
    const conversationCount = conversationsCountResult?.count || 0;

    console.log(`📊 Found ${conversationCount} conversation(s) and ${messageCount} message(s) in the database.`);

    if (conversationCount === 0 && messageCount === 0) {
      console.log("✨ The database is already clean! No conversations or messages to remove.");
      process.exit(0);
    }

    // 2. Delete all records from messages and conversations
    console.log("🗑️  Deleting messages...");
    await client`DELETE FROM "messages";`;

    console.log("🗑️  Deleting conversations...");
    await client`DELETE FROM "conversations";`;

    // 3. Verify deletion
    const [postMessagesCount] = await client`SELECT COUNT(*)::int as count FROM "messages";`;
    const [postConversationsCount] = await client`SELECT COUNT(*)::int as count FROM "conversations";`;

    console.log("\n✅ Cleanup completed successfully!");
    console.log(`   - Deleted ${messageCount} message(s) (Remaining: ${postMessagesCount?.count || 0})`);
    console.log(`   - Deleted ${conversationCount} conversation(s) (Remaining: ${postConversationsCount?.count || 0})`);

    process.exit(0);
  } catch (error) {
    console.error("❌ Cleanup failed:", error);
    process.exit(1);
  }
}

cleanConversationsAndMessages();
