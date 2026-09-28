CREATE TYPE "ticket_category" AS ENUM('general', 'technical', 'billing', 'account', 'whatsapp_api', 'campaign', 'feature_request', 'other');--> statement-breakpoint
CREATE TYPE "ticket_priority" AS ENUM('low', 'medium', 'high', 'urgent');--> statement-breakpoint
CREATE TYPE "ticket_status" AS ENUM('open', 'in_progress', 'resolved', 'closed');--> statement-breakpoint
CREATE TABLE "meta_ads" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"meta_campaign_id" varchar(255) NOT NULL,
	"meta_ad_set_id" varchar(255) NOT NULL,
	"meta_creative_id" varchar(255) NOT NULL,
	"meta_ad_id" varchar(255) NOT NULL,
	"name" varchar(255) NOT NULL,
	"objective" varchar(50) NOT NULL,
	"status" varchar(50) DEFAULT 'PAUSED' NOT NULL,
	"daily_budget" integer,
	"currency" varchar(10) DEFAULT 'USD' NOT NULL,
	"headline" text,
	"primary_text" text,
	"media_url" text,
	"media_type" varchar(20) DEFAULT 'image' NOT NULL,
	"image_hash" varchar(255),
	"welcome_message_type" varchar(50) DEFAULT 'autofill',
	"welcome_message_data" jsonb,
	"cached_insights" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "ticket_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"ticket_id" uuid NOT NULL,
	"sender_id" uuid NOT NULL,
	"sender_role" varchar(50) DEFAULT 'user' NOT NULL,
	"message" text NOT NULL,
	"attachments" jsonb DEFAULT '[]' NOT NULL,
	"is_internal_note" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
CREATE TABLE "tickets" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"ticket_number" varchar(50) NOT NULL,
	"user_id" uuid NOT NULL,
	"subject" varchar(255) NOT NULL,
	"description" text NOT NULL,
	"category" "ticket_category" DEFAULT 'general'::"ticket_category" NOT NULL,
	"priority" "ticket_priority" DEFAULT 'medium'::"ticket_priority" NOT NULL,
	"status" "ticket_status" DEFAULT 'open'::"ticket_status" NOT NULL,
	"assigned_to" uuid,
	"attachments" jsonb DEFAULT '[]' NOT NULL,
	"metadata" jsonb,
	"resolution_notes" text,
	"resolved_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "agents" DROP CONSTRAINT "agents_business_user_id_users_id_fkey";--> statement-breakpoint
ALTER TABLE "conversations" DROP CONSTRAINT "conversations_assigned_to_agents_id_fkey";--> statement-breakpoint
DROP INDEX "agents_business_user_id_idx";--> statement-breakpoint
DROP INDEX "agents_business_user_id_status_idx";--> statement-breakpoint
DROP INDEX "agents_availability_status_idx";--> statement-breakpoint
ALTER TABLE "business_credentials" ADD COLUMN "ad_account_id" varchar(255);--> statement-breakpoint
ALTER TABLE "business_credentials" ADD COLUMN "facebook_page_id" varchar(255);--> statement-breakpoint
ALTER TABLE "business_credentials" ADD COLUMN "meta_dataset_id" varchar(255);--> statement-breakpoint
ALTER TABLE "business_credentials" ADD COLUMN "meta_ads_access_token" text;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "referral_source_id" varchar(255);--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "referral_source_type" varchar(50);--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "referral_source_url" text;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "referral_headline" text;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "referral_body" text;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "referral_media_type" varchar(50);--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "referral_image_url" text;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "referral_video_url" text;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "ctwa_clid" text;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "is_free_window_active" boolean DEFAULT false;--> statement-breakpoint
ALTER TABLE "conversations" ADD COLUMN "free_window_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "name" varchar(255) NOT NULL;--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "email" varchar(255) NOT NULL;--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "password" varchar(255) NOT NULL;--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "phone_number" varchar(50);--> statement-breakpoint
ALTER TABLE "agents" ADD COLUMN "permissions" jsonb DEFAULT '[]' NOT NULL;--> statement-breakpoint
ALTER TABLE "conversations" DROP COLUMN "assigned_to";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN "business_user_id";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN "display_name";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN "availability_status";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN "avatar_url";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN "max_conversations";--> statement-breakpoint
ALTER TABLE "agents" DROP COLUMN "last_seen_at";--> statement-breakpoint
ALTER TABLE "agents" ALTER COLUMN "status" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "agents" ALTER COLUMN "status" SET DATA TYPE varchar(50) USING "status"::varchar(50);--> statement-breakpoint
ALTER TABLE "agents" ALTER COLUMN "status" SET DEFAULT 'active';--> statement-breakpoint
ALTER TABLE "agents" ALTER COLUMN "updated_at" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "business_credentials" ALTER COLUMN "waba_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "business_credentials" ALTER COLUMN "phone_number_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "business_credentials" ALTER COLUMN "access_token" DROP NOT NULL;--> statement-breakpoint
DROP INDEX "agents_user_id_idx";--> statement-breakpoint
CREATE INDEX "agents_user_id_idx" ON "agents" ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "agents_email_idx" ON "agents" ("email");--> statement-breakpoint
CREATE INDEX "agents_status_idx" ON "agents" ("status");--> statement-breakpoint
CREATE INDEX "agents_created_at_idx" ON "agents" ("created_at");--> statement-breakpoint
CREATE INDEX "meta_ads_user_id_idx" ON "meta_ads" ("user_id");--> statement-breakpoint
CREATE INDEX "meta_ads_meta_ad_id_idx" ON "meta_ads" ("meta_ad_id");--> statement-breakpoint
CREATE INDEX "meta_ads_user_id_status_idx" ON "meta_ads" ("user_id","status");--> statement-breakpoint
CREATE INDEX "ticket_messages_ticket_id_idx" ON "ticket_messages" ("ticket_id");--> statement-breakpoint
CREATE INDEX "ticket_messages_sender_id_idx" ON "ticket_messages" ("sender_id");--> statement-breakpoint
CREATE INDEX "ticket_messages_ticket_id_created_at_idx" ON "ticket_messages" ("ticket_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "tickets_ticket_number_idx" ON "tickets" ("ticket_number");--> statement-breakpoint
CREATE INDEX "tickets_user_id_idx" ON "tickets" ("user_id");--> statement-breakpoint
CREATE INDEX "tickets_status_idx" ON "tickets" ("status");--> statement-breakpoint
CREATE INDEX "tickets_priority_idx" ON "tickets" ("priority");--> statement-breakpoint
CREATE INDEX "tickets_category_idx" ON "tickets" ("category");--> statement-breakpoint
CREATE INDEX "tickets_assigned_to_idx" ON "tickets" ("assigned_to");--> statement-breakpoint
CREATE INDEX "tickets_created_at_idx" ON "tickets" ("created_at");--> statement-breakpoint
CREATE INDEX "tickets_user_id_status_idx" ON "tickets" ("user_id","status");--> statement-breakpoint
ALTER TABLE "meta_ads" ADD CONSTRAINT "meta_ads_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "ticket_messages" ADD CONSTRAINT "ticket_messages_ticket_id_tickets_id_fkey" FOREIGN KEY ("ticket_id") REFERENCES "tickets"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "ticket_messages" ADD CONSTRAINT "ticket_messages_sender_id_users_id_fkey" FOREIGN KEY ("sender_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "tickets" ADD CONSTRAINT "tickets_assigned_to_users_id_fkey" FOREIGN KEY ("assigned_to") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;--> statement-breakpoint
DROP TYPE "agent_availability";--> statement-breakpoint
DROP TYPE "agent_status";