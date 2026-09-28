CREATE TABLE "campaign_flows" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
	"campaign_id" uuid NOT NULL,
	"flow_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "campaign_flows_campaign_id_flow_id_idx" ON "campaign_flows" ("campaign_id","flow_id");--> statement-breakpoint
CREATE INDEX "campaign_flows_campaign_id_idx" ON "campaign_flows" ("campaign_id");--> statement-breakpoint
CREATE INDEX "campaign_flows_flow_id_idx" ON "campaign_flows" ("flow_id");--> statement-breakpoint
ALTER TABLE "campaign_flows" ADD CONSTRAINT "campaign_flows_campaign_id_campaigns_id_fkey" FOREIGN KEY ("campaign_id") REFERENCES "campaigns"("id") ON DELETE CASCADE ON UPDATE CASCADE;