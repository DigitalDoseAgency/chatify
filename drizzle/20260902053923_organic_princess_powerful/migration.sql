ALTER TYPE "campaign_message_status" ADD VALUE 'processing' BEFORE 'sent';--> statement-breakpoint
ALTER TYPE "campaign_message_status" ADD VALUE 'retrying' BEFORE 'sent';--> statement-breakpoint
CREATE TABLE "medias" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid,
	"filename" varchar(255) NOT NULL,
	"mime_type" varchar(50) NOT NULL,
	"size_in_bytes" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "campaign_messages" ADD COLUMN "meta_message_id" varchar(255);--> statement-breakpoint
ALTER TABLE "campaign_messages" ADD COLUMN "retry_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE INDEX "medias_user_id_filename_idx" ON "medias" ("user_id","filename");--> statement-breakpoint
CREATE INDEX "medias_user_id_idx" ON "medias" ("user_id");--> statement-breakpoint
ALTER TABLE "medias" ADD CONSTRAINT "medias_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;