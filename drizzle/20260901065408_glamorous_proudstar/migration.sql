CREATE TYPE "campaign_message_status" AS ENUM('pending', 'sent', 'delivered', 'read', 'opted_out', 'failed');--> statement-breakpoint
CREATE TABLE "campaign_messages" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"campaign_id" uuid,
	"customer_phone_number" varchar(20) NOT NULL,
	"status" "campaign_message_status" DEFAULT 'pending'::"campaign_message_status" NOT NULL,
	"demographics" jsonb,
	"sent_at" timestamp with time zone,
	"delivered_at" timestamp with time zone,
	"read_at" timestamp with time zone,
	"opted_out_at" timestamp with time zone,
	"failed_at" timestamp with time zone,
	"error_message" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "campaign_messages_campaign_id_status_idx" ON "campaign_messages" ("campaign_id","status");--> statement-breakpoint
CREATE INDEX "campaign_messages_campaign_id_idx" ON "campaign_messages" ("campaign_id");--> statement-breakpoint
CREATE INDEX "campaign_messages_customer_phone_number_idx" ON "campaign_messages" ("customer_phone_number");--> statement-breakpoint
CREATE INDEX "campaign_messages_status_idx" ON "campaign_messages" ("status");--> statement-breakpoint
ALTER TABLE "campaign_messages" ADD CONSTRAINT "campaign_messages_campaign_id_campaigns_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;