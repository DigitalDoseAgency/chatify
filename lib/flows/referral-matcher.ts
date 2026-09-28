import { db } from "@/lib/db";
import { flows, type Flow } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { getFlowWithGraph } from "@/lib/db/queries/flows";

export interface ReferralContextData {
  sourceId?: string | null;
  sourceType?: string | null;
  headline?: string | null;
  body?: string | null;
  imageUrl?: string | null;
  ctwaClid?: string | null;
}

export interface AdReferralNodeData {
  triggerMode?: "all" | "specific";
  adIdFilter?: string;
  campaignNameFilter?: string;
}

/**
 * Evaluates whether an ad referral payload matches an 'ad_referral' trigger node
 */
export function matchAdReferralTrigger(
  nodeData: AdReferralNodeData,
  referral: ReferralContextData
): boolean {
  const mode = nodeData.triggerMode || "all";

  if (mode === "all") {
    return true;
  }

  if (mode === "specific") {
    if (!nodeData.adIdFilter || !referral.sourceId) {
      return false;
    }
    const cleanFilter = nodeData.adIdFilter.trim().toLowerCase();
    const cleanSourceId = referral.sourceId.trim().toLowerCase();
    return cleanFilter === cleanSourceId;
  }

  return false;
}

/**
 * Replaces {{ad_headline}}, {{ad_id}}, and {{referral_body}} dynamic context tags in message templates
 */
export function interpolateReferralVariables(
  template: string,
  referral?: ReferralContextData | null
): string {
  if (!template) return "";

  return template
    .replace(/\{\{\s*ad_headline\s*\}\}/gi, referral?.headline || "")
    .replace(/\{\{\s*ad_id\s*\}\}/gi, referral?.sourceId || "")
    .replace(/\{\{\s*referral_body\s*\}\}/gi, referral?.body || "");
}

/**
 * Finds the first published flow that has an 'ad_referral' trigger node matching the inbound ad referral
 */
export async function findMatchingAdReferralFlow(
  userId: string,
  referral: ReferralContextData
): Promise<{ flow: Flow; triggerNodeId: string } | null> {
  // Fetch active/published flows for this user
  const userFlows = await db
    .select()
    .from(flows)
    .where(and(eq(flows.userId, userId), eq(flows.status, "active")));

  for (const f of userFlows) {
    const flowGraph = await getFlowWithGraph(f.id, userId);
    if (!flowGraph || !flowGraph.nodes) continue;

    // Find ad_referral node
    const adNode = flowGraph.nodes.find((n) => n.type === "ad_referral");
    if (adNode) {
      const isMatch = matchAdReferralTrigger(
        adNode.data as AdReferralNodeData,
        referral
      );
      if (isMatch) {
        return {
          flow: f,
          triggerNodeId: adNode.id,
        };
      }
    }
  }

  return null;
}
