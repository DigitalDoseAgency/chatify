import { config } from "dotenv";
import { resolve } from "path";

// Load environment variables from .env.local and .env
config({ path: resolve(process.cwd(), ".env.local") });
config({ path: resolve(process.cwd(), ".env") });

import { client } from "../lib/db";

async function runMigration() {
  console.log("Applying Catalog & Orders database migration...");

  // 1. Catalogs Table
  await client`
    CREATE TABLE IF NOT EXISTS "catalogs" (
      "id" varchar(255) PRIMARY KEY,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      "business_id" varchar(255),
      "name" varchar(255) NOT NULL,
      "vertical" varchar(100) DEFAULT 'commerce',
      "product_count" integer DEFAULT 0 NOT NULL,
      "is_linked_to_waba" boolean DEFAULT false NOT NULL,
      "waba_id" varchar(255),
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "catalogs_user_id_idx" 
    ON "catalogs" ("user_id");
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "catalogs_waba_id_idx" 
    ON "catalogs" ("waba_id");
  `;
  console.log("✓ Catalogs table and indexes created.");

  // 2. Catalog Products Table
  await client`
    CREATE TABLE IF NOT EXISTS "catalog_products" (
      "id" varchar(255) PRIMARY KEY,
      "catalog_id" varchar(255) NOT NULL REFERENCES "catalogs"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      "retailer_id" varchar(255) NOT NULL,
      "name" text NOT NULL,
      "description" text,
      "price" numeric(12, 2) NOT NULL,
      "currency" varchar(10) NOT NULL,
      "image_url" text NOT NULL,
      "url" text,
      "availability" varchar(50) DEFAULT 'in stock' NOT NULL,
      "condition" varchar(50) DEFAULT 'new' NOT NULL,
      "brand" varchar(255),
      "category" varchar(255),
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp with time zone DEFAULT now() NOT NULL
    );
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "catalog_products_catalog_id_idx" 
    ON "catalog_products" ("catalog_id");
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "catalog_products_user_id_idx" 
    ON "catalog_products" ("user_id");
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "catalog_products_retailer_id_idx" 
    ON "catalog_products" ("retailer_id");
  `;
  console.log("✓ Catalog Products table and indexes created.");

  // 3. WhatsApp Orders Table
  await client`
    CREATE TABLE IF NOT EXISTS "whatsapp_orders" (
      "id" serial PRIMARY KEY,
      "user_id" uuid NOT NULL REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
      "conversation_id" integer REFERENCES "conversations"("id") ON DELETE SET NULL,
      "contact_id" uuid REFERENCES "contacts"("id") ON DELETE SET NULL,
      "wamid" varchar(255) NOT NULL UNIQUE,
      "customer_phone" varchar(50) NOT NULL,
      "customer_name" text,
      "catalog_id" varchar(255) NOT NULL,
      "items" jsonb NOT NULL,
      "item_count" integer DEFAULT 1 NOT NULL,
      "customer_note" text,
      "total_amount" numeric(12, 2) NOT NULL,
      "currency" varchar(10) DEFAULT 'USD' NOT NULL,
      "status" varchar(50) DEFAULT 'pending' NOT NULL,
      "created_at" timestamp without time zone DEFAULT now() NOT NULL,
      "updated_at" timestamp without time zone DEFAULT now() NOT NULL
    );
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "idx_whatsapp_orders_user_id" 
    ON "whatsapp_orders" ("user_id");
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "idx_whatsapp_orders_status" 
    ON "whatsapp_orders" ("user_id", "status");
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "idx_whatsapp_orders_phone" 
    ON "whatsapp_orders" ("user_id", "customer_phone");
  `;

  await client`
    CREATE INDEX IF NOT EXISTS "idx_whatsapp_orders_created_at" 
    ON "whatsapp_orders" ("user_id", "created_at");
  `;
  console.log("✓ WhatsApp Orders table and indexes created.");

  console.log("Migration completed successfully!");
  process.exit(0);
}

runMigration().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
