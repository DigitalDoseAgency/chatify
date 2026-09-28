CREATE TABLE "whatsapp_accounts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"waba_id" varchar(50) NOT NULL,
	"name" varchar(255),
	"currency" varchar(10),
	"timezone_id" varchar(50),
	"message_limit_by_meta" varchar(30),
	"access_token" text NOT NULL,
	"is_cart_enabled" boolean DEFAULT false NOT NULL,
	"is_catalog_visible" boolean DEFAULT false NOT NULL,
	"status" varchar(30) DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "whatsapp_phone_numbers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"whatsapp_account_id" uuid NOT NULL,
	"phone_number_id" varchar(50) NOT NULL,
	"display_phone_number" varchar(50) NOT NULL,
	"verified_name" varchar(255),
	"quality_rating" varchar(30),
	"code_verification_status" varchar(50),
	"status" varchar(30) DEFAULT 'connected' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_accounts_waba_user_idx" ON "whatsapp_accounts" ("waba_id","user_id");--> statement-breakpoint
CREATE INDEX "whatsapp_accounts_user_id_idx" ON "whatsapp_accounts" ("user_id");--> statement-breakpoint
CREATE INDEX "whatsapp_accounts_status_idx" ON "whatsapp_accounts" ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_phone_numbers_phone_id_idx" ON "whatsapp_phone_numbers" ("phone_number_id");--> statement-breakpoint
CREATE INDEX "whatsapp_phone_numbers_account_id_idx" ON "whatsapp_phone_numbers" ("whatsapp_account_id");--> statement-breakpoint
CREATE INDEX "whatsapp_phone_numbers_status_idx" ON "whatsapp_phone_numbers" ("status");--> statement-breakpoint
ALTER TABLE "whatsapp_accounts" ADD CONSTRAINT "whatsapp_accounts_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "whatsapp_phone_numbers" ADD CONSTRAINT "whatsapp_phone_numbers_3bBWJ9YB5tt9_fkey" FOREIGN KEY ("whatsapp_account_id") REFERENCES "whatsapp_accounts"("id") ON DELETE CASCADE ON UPDATE CASCADE;