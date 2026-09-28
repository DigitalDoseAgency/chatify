CREATE TYPE "conversation_sent_by" AS ENUM('user', 'customer', 'bot', 'campaign');--> statement-breakpoint
CREATE TYPE "conversation_status" AS ENUM('open', 'closed');--> statement-breakpoint
CREATE TABLE "conversations" (
	"id" bigserial PRIMARY KEY,
	"user_id" uuid NOT NULL,
	"customer_phone_number" varchar(20) NOT NULL,
	"message" text NOT NULL,
	"status" "conversation_status" DEFAULT 'open'::"conversation_status" NOT NULL,
	"whatsapp_message_id" varchar(128),
	"whatsapp_message_type" varchar(30) DEFAULT 'text',
	"reply_to_message_id" varchar(128),
	"media_url" text,
	"metadata" jsonb,
	"sent_by" "conversation_sent_by" DEFAULT 'campaign'::"conversation_sent_by" NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "whatsapp_profiles" ADD COLUMN "is_picture_removed" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "whatsapp_profiles" ALTER COLUMN "business_credential_id" SET DATA TYPE integer USING "business_credential_id"::integer;--> statement-breakpoint
CREATE INDEX "conversations_user_id_customer_phone_number_idx" ON "conversations" ("user_id","customer_phone_number");--> statement-breakpoint
CREATE INDEX "conversations_user_phone_created_idx" ON "conversations" ("user_id","customer_phone_number","created_at");--> statement-breakpoint
CREATE INDEX "conversations_user_id_status_idx" ON "conversations" ("user_id","status");--> statement-breakpoint
CREATE INDEX "conversations_customer_phone_idx" ON "conversations" ("customer_phone_number");--> statement-breakpoint
CREATE INDEX "conversations_whatsapp_msg_id_idx" ON "conversations" ("whatsapp_message_id");--> statement-breakpoint
CREATE INDEX "conversations_reply_to_msg_id_idx" ON "conversations" ("reply_to_message_id");--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;