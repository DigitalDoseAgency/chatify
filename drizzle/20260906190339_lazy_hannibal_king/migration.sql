CREATE TYPE "flow_session_status" AS ENUM('active', 'completed', 'timed_out', 'terminated');--> statement-breakpoint
CREATE TYPE "flow_status" AS ENUM('active', 'inactive');--> statement-breakpoint
CREATE TABLE "flows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"name" varchar(255) NOT NULL,
	"description" varchar(255),
	"status" "flow_status" DEFAULT 'active'::"flow_status" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "flow_nodes" (
	"id" varchar(64) PRIMARY KEY,
	"flow_id" uuid NOT NULL,
	"node_type" varchar(50) NOT NULL,
	"pos_x" real DEFAULT 0 NOT NULL,
	"pos_y" real DEFAULT 0 NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "flow_edges" (
	"id" varchar(128) PRIMARY KEY,
	"flow_id" uuid NOT NULL,
	"source_node_id" varchar(64) NOT NULL,
	"target_node_id" varchar(64) NOT NULL,
	"source_handle" varchar(64) NOT NULL,
	"condition_type" varchar(64) DEFAULT 'default',
	"condition_value" varchar(64) DEFAULT '',
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "flow_sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"user_id" uuid NOT NULL,
	"customer_phone_number" varchar(20) NOT NULL,
	"flow_id" uuid NOT NULL,
	"current_node_id" varchar(64) NOT NULL,
	"status" "flow_session_status" DEFAULT 'active'::"flow_session_status" NOT NULL,
	"session_data" jsonb,
	"last_interaction_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "whatsapp_profiles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"business_credential_id" uuid NOT NULL,
	"about" varchar(139),
	"address" varchar(256),
	"description" varchar(512),
	"email" varchar(128),
	"vertical" varchar(50),
	"websites" jsonb DEFAULT '[]',
	"profile_picture_url" text,
	"synced_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX "user_id_flow_name_status_idx" ON "flows" ("user_id","name","status");--> statement-breakpoint
CREATE INDEX "flows_user_id_idx" ON "flows" ("user_id");--> statement-breakpoint
CREATE INDEX "flow_nodes_flow_id_node_type_idx" ON "flow_nodes" ("flow_id","node_type");--> statement-breakpoint
CREATE INDEX "flow_nodes_flow_id_idx" ON "flow_nodes" ("flow_id");--> statement-breakpoint
CREATE INDEX "flow_edges_flow_id_source_node_id_idx" ON "flow_edges" ("flow_id","source_node_id");--> statement-breakpoint
CREATE INDEX "flow_edges_flow_id_idx" ON "flow_edges" ("flow_id");--> statement-breakpoint
CREATE INDEX "flow_sessions_user_id_customer_phone_number_idx" ON "flow_sessions" ("user_id","customer_phone_number");--> statement-breakpoint
CREATE INDEX "flow_sessions_flow_id_idx" ON "flow_sessions" ("flow_id");--> statement-breakpoint
CREATE INDEX "flow_sessions_user_id_idx" ON "flow_sessions" ("user_id");--> statement-breakpoint
CREATE INDEX "flow_sessions_status_idx" ON "flow_sessions" ("status");--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_profiles_credential_id_idx" ON "whatsapp_profiles" ("business_credential_id");--> statement-breakpoint
CREATE INDEX "whatsapp_profiles_synced_at_idx" ON "whatsapp_profiles" ("synced_at");--> statement-breakpoint
ALTER TABLE "flows" ADD CONSTRAINT "flows_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "flow_nodes" ADD CONSTRAINT "flow_nodes_flow_id_flows_id_fkey" FOREIGN KEY ("flow_id") REFERENCES "flows"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "flow_edges" ADD CONSTRAINT "flow_edges_flow_id_flows_id_fkey" FOREIGN KEY ("flow_id") REFERENCES "flows"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "flow_sessions" ADD CONSTRAINT "flow_sessions_user_id_users_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "flow_sessions" ADD CONSTRAINT "flow_sessions_flow_id_flows_id_fkey" FOREIGN KEY ("flow_id") REFERENCES "flows"("id") ON DELETE CASCADE ON UPDATE CASCADE;--> statement-breakpoint
ALTER TABLE "whatsapp_profiles" ADD CONSTRAINT "whatsapp_profiles_sJDC60ROXxGe_fkey" FOREIGN KEY ("business_credential_id") REFERENCES "business_credentials"("id") ON DELETE CASCADE ON UPDATE CASCADE;