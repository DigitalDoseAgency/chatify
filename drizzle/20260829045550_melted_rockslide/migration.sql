CREATE TABLE "business_credentials" (
	"id" serial PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"waba_id" varchar(30) NOT NULL,
	"phone_number_id" varchar(20) NOT NULL,
	"access_token" text NOT NULL,
	"is_cart_enabled" boolean DEFAULT false NOT NULL,
	"is_catalog_visible" boolean DEFAULT false NOT NULL,
	"message_limit_by_meta" varchar(12),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "waba_id_user_id_idx" ON "business_credentials" ("waba_id","user_id");--> statement-breakpoint
CREATE INDEX "business_credentials_user_id_idx" ON "business_credentials" ("user_id");--> statement-breakpoint
CREATE INDEX "business_credentials_phone_number_id_idx" ON "business_credentials" ("phone_number_id");--> statement-breakpoint
ALTER TABLE "business_credentials" ADD CONSTRAINT "business_credentials_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;