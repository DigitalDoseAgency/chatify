import "dotenv/config";
import { config } from "dotenv";
import { resolve } from "path";
config({ path: resolve(process.cwd(), ".env.local") });
import postgres from "postgres";

const client = postgres(process.env.DATABASE_URL!, { prepare: false });

async function checkDb() {
  const credentials = await client`
    SELECT id, user_id, waba_id, phone_number_id, message_limit_by_meta
    FROM business_credentials;
  `;
  console.log("Credentials in DB:", credentials);


  const usrs = await client`
    SELECT id, username, email, role, status
    FROM users;
  `;
  console.log("Users in DB:", usrs);

  process.exit(0);
}

checkDb().catch(console.error);
