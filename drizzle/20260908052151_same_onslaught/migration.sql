DROP TABLE "whatsapp_profiles";--> statement-breakpoint
DROP INDEX "messages_whatsapp_message_id_idx";--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "media_url" text;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "media_mime_type" varchar(100);--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "meta_media_id" varchar(255);--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "duration" integer;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "flow_session_id" uuid;--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "meta_message_id" varchar(255);--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "error_code" varchar(100);--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "error_message" text;--> statement-breakpoint
ALTER TABLE "messages" ALTER COLUMN "content" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "messages" ALTER COLUMN "whatsapp_message_id" SET DATA TYPE varchar(255) USING "whatsapp_message_id"::varchar(255);--> statement-breakpoint
ALTER TABLE "messages" ALTER COLUMN "status" SET DEFAULT 'pending';--> statement-breakpoint
CREATE UNIQUE INDEX "messages_meta_message_id_idx" ON "messages" ("meta_message_id");--> statement-breakpoint
CREATE INDEX "messages_flow_session_id_idx" ON "messages" ("flow_session_id");--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_flow_session_id_flow_sessions_id_fkey" FOREIGN KEY ("flow_session_id") REFERENCES "flow_sessions"("id") ON DELETE SET NULL ON UPDATE CASCADE;