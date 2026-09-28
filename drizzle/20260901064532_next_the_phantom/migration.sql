CREATE TYPE "campaign_gender" AS ENUM('male', 'female', 'other', 'all');--> statement-breakpoint
CREATE TYPE "campaign_status" AS ENUM('pending', 'active', 'inactive', 'failed', 'completed');--> statement-breakpoint
CREATE TYPE "gender" AS ENUM('male', 'female', 'other');--> statement-breakpoint
CREATE TABLE "contacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"name" varchar(255),
	"phone_number" varchar(20) NOT NULL,
	"category" varchar(255),
	"age" integer,
	"gender" "gender",
	"location" varchar(255),
	"company" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "campaigns" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"name" varchar(255) NOT NULL,
	"user_id" uuid NOT NULL,
	"status" "campaign_status" DEFAULT 'pending'::"campaign_status" NOT NULL,
	"category" jsonb,
	"age_range" varchar(15),
	"gender" "campaign_gender" DEFAULT 'all'::"campaign_gender" NOT NULL,
	"daily_limit" integer DEFAULT 250 NOT NULL,
	"scheduled_at" timestamp with time zone,
	"opt_out_keywords" jsonb,
	"whatsapp_template_data" jsonb,
	"whatsapp_template_variables" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "business_credentials" ALTER COLUMN "id" DROP DEFAULT;--> statement-breakpoint
DROP SEQUENCE "business_credentials_id_seq";--> statement-breakpoint
ALTER TABLE "business_credentials" ALTER COLUMN "id" SET DATA TYPE uuid USING "id"::uuid;--> statement-breakpoint
ALTER TABLE "business_credentials" ALTER COLUMN "id" SET DEFAULT gen_random_uuid();--> statement-breakpoint
CREATE UNIQUE INDEX "contacts_user_id_phone_number_idx" ON "contacts" ("user_id","phone_number");--> statement-breakpoint
CREATE INDEX "contacts_user_id_category_idx" ON "contacts" ("user_id","category");--> statement-breakpoint
CREATE INDEX "contacts_user_id_idx" ON "contacts" ("user_id");--> statement-breakpoint
CREATE INDEX "campaigns_user_id_name_status_idx" ON "campaigns" ("user_id","name","status");--> statement-breakpoint
CREATE INDEX "campaigns_user_id_idx" ON "campaigns" ("user_id");--> statement-breakpoint
CREATE INDEX "campaigns_status_idx" ON "campaigns" ("status");--> statement-breakpoint
ALTER TABLE "contacts" ADD CONSTRAINT "contacts_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "campaigns" ADD CONSTRAINT "campaigns_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;