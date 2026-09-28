CREATE TYPE "agent_availability" AS ENUM('online', 'offline', 'away');--> statement-breakpoint
CREATE TYPE "agent_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TABLE "agents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"business_user_id" uuid NOT NULL,
	"display_name" varchar(255) NOT NULL,
	"status" "agent_status" DEFAULT 'active'::"agent_status" NOT NULL,
	"availability_status" "agent_availability" DEFAULT 'offline'::"agent_availability" NOT NULL,
	"avatar_url" text,
	"max_conversations" integer,
	"last_seen_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now()
);
--> statement-breakpoint
ALTER TABLE "conversations" DROP CONSTRAINT "conversations_assigned_to_users_id_fkey";--> statement-breakpoint
ALTER TABLE "contacts" ALTER COLUMN "phone_number" SET DATA TYPE varchar(30) USING "phone_number"::varchar(30);--> statement-breakpoint
DROP INDEX "contacts_user_id_phone_number_idx";--> statement-breakpoint
CREATE INDEX "contacts_user_id_phone_number_idx" ON "contacts" ("user_id","phone_number");--> statement-breakpoint
CREATE UNIQUE INDEX "agents_user_id_idx" ON "agents" ("user_id");--> statement-breakpoint
CREATE INDEX "agents_business_user_id_idx" ON "agents" ("business_user_id");--> statement-breakpoint
CREATE INDEX "agents_business_user_id_status_idx" ON "agents" ("business_user_id","status");--> statement-breakpoint
CREATE INDEX "agents_availability_status_idx" ON "agents" ("availability_status");--> statement-breakpoint
CREATE INDEX "contacts_user_id_created_at_idx" ON "contacts" ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "agents" ADD CONSTRAINT "agents_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "agents" ADD CONSTRAINT "agents_business_user_id_users_id_fkey" FOREIGN KEY ("business_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_assigned_to_agents_id_fkey" FOREIGN KEY ("assigned_to") REFERENCES "agents"("id") ON DELETE SET NULL ON UPDATE CASCADE;