-- Production migration for contacts table
-- Adds new columns safely with IF NOT EXISTS and preserves existing data

ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "first_name" varchar(128);
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "last_name" varchar(128);
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "normalized_phone_number" varchar(30);
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "country_code" varchar(10);
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "email" varchar(255);
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "profile_picture" text;
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "whatsapp_user_id" varchar(128);
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "source" varchar(50) DEFAULT 'manual';
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "status" varchar(30) DEFAULT 'active' NOT NULL;
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "notes" text;
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "tags" jsonb DEFAULT '[]'::jsonb;
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb;
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "last_contacted_at" timestamp with time zone;
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "last_message_at" timestamp with time zone;
ALTER TABLE "contacts" ADD COLUMN IF NOT EXISTS "deleted_at" timestamp with time zone;

-- Backfill normalized_phone_number for existing records (digits only)
UPDATE "contacts"
SET "normalized_phone_number" = regexp_replace("phone_number", '\D', '', 'g')
WHERE "normalized_phone_number" IS NULL AND "phone_number" IS NOT NULL;

-- Backfill name into first_name if null
UPDATE "contacts"
SET "first_name" = split_part("name", ' ', 1),
    "last_name" = nullif(substr("name", length(split_part("name", ' ', 1)) + 2), '')
WHERE "first_name" IS NULL AND "name" IS NOT NULL;

-- Indexes for fast tenant scoping, search, and ordering
CREATE INDEX IF NOT EXISTS "contacts_user_id_idx" ON "contacts" ("user_id");
CREATE INDEX IF NOT EXISTS "contacts_user_id_phone_number_idx" ON "contacts" ("user_id", "phone_number");
CREATE INDEX IF NOT EXISTS "contacts_user_id_normalized_phone_idx" ON "contacts" ("user_id", "normalized_phone_number");
CREATE INDEX IF NOT EXISTS "contacts_user_id_status_idx" ON "contacts" ("user_id", "status");
CREATE INDEX IF NOT EXISTS "contacts_user_id_created_at_idx" ON "contacts" ("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "contacts_user_id_last_message_at_idx" ON "contacts" ("user_id", "last_message_at");
CREATE INDEX IF NOT EXISTS "contacts_user_id_deleted_at_idx" ON "contacts" ("user_id", "deleted_at");
