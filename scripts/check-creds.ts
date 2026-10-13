import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });

import { db } from "@/lib/db";
import { businessCredentials } from "@/lib/db/schema";

async function main() {
  try {
    const creds = await db.select().from(businessCredentials);
    console.log("Credentials count:", creds.length);
    for (const c of creds) {
      console.log({
        id: c.id,
        userId: c.userId,
        wabaId: c.wabaId,
        phoneNumberId: c.phoneNumberId,
        hasAccessToken: Boolean(c.accessToken),
        tokenPreview: c.accessToken ? `${c.accessToken.slice(0, 15)}...` : null,
      });
    }
  } catch (err) {
    console.error("Error reading credentials:", err);
  } finally {
    process.exit(0);
  }
}

main();
