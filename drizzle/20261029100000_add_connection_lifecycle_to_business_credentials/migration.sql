ALTER TABLE "business_credentials" ADD COLUMN IF NOT EXISTS "display_phone_number" varchar(50);
--> statement-breakpoint
ALTER TABLE "business_credentials" ADD COLUMN IF NOT EXISTS "verified_name" varchar(255);
--> statement-breakpoint
ALTER TABLE "business_credentials" ADD COLUMN IF NOT EXISTS "status" varchar(50) DEFAULT 'connected' NOT NULL;
--> statement-breakpoint
ALTER TABLE "business_credentials" ADD COLUMN IF NOT EXISTS "disconnected_at" timestamp with time zone;

