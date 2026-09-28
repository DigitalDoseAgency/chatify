import { db } from "@/lib/db";
import { flows, type Flow } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { getFlowWithGraph } from "@/lib/db/queries/flows";
import { type StartNodeData } from "@/lib/types/flows";

/**
 * Normalizes input text by:
 * - Trimming whitespace
 * - Converting to lowercase
 * - Stripping leading/trailing punctuation characters
 */
export function normalizeTriggerText(text: string): string {
  if (!text) return "";
  let clean = text.trim().toLowerCase();
  // Strip leading and trailing punctuation (keep internal spaces and alphanumeric)
  clean = clean.replace(/^[\s.,!?;:'"¿¡()\[\]{}*~`_-]+|[\s.,!?;:'"¿¡()\[\]{}*~`_-]+$/g, "");
  return clean.trim();
}

/**
 * Checks if incoming customer text matches any of the configured trigger keywords/phrases.
 * Supports:
 * - Exact full phrase match (e.g. "pricing info" === "pricing info")
 * - Isolated word token matching (e.g. "hello team" matches trigger "hello")
 */
export function matchStartTrigger(triggers: string[], incomingText: string): boolean {
  if (!Array.isArray(triggers) || triggers.length === 0 || !incomingText) {
    return false;
  }

  const normalizedInput = normalizeTriggerText(incomingText);
  if (!normalizedInput) return false;

  // Split input into word tokens for isolated word matching
  const inputWords = normalizedInput.split(/\s+/);

  for (const rawTrigger of triggers) {
    const normalizedTrigger = normalizeTriggerText(rawTrigger);
    if (!normalizedTrigger) continue;

    // 1. Exact match with normalized input
    if (normalizedInput === normalizedTrigger) {
      return true;
    }

    // 2. If trigger is a single word, check if it exists as an isolated word in input
    if (!normalizedTrigger.includes(" ")) {
      if (inputWords.includes(normalizedTrigger)) {
        return true;
      }
    } else {
      // 3. If trigger is a multi-word phrase, check substring with boundary
      const phraseRegex = new RegExp(`(^|\\s)${escapeRegExp(normalizedTrigger)}(\\s|$)`, "i");
      if (phraseRegex.test(normalizedInput)) {
        return true;
      }
    }
  }

  return false;
}

function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Finds the first active flow belonging to userId whose Start Node contains
 * trigger keywords matching the incoming customer text.
 */
export async function findMatchingStartNodeFlow(
  userId: string,
  incomingText: string
): Promise<{ flow: Flow; triggerNodeId: string } | null> {
  if (!incomingText || !incomingText.trim()) {
    return null;
  }

  // Fetch active flows for this user
  const userFlows = await db
    .select()
    .from(flows)
    .where(and(eq(flows.userId, userId), eq(flows.status, "active")));

  for (const flow of userFlows) {
    const flowGraph = await getFlowWithGraph(flow.id, userId);
    if (!flowGraph || !flowGraph.nodes) continue;

    const startNode = flowGraph.nodes.find((n) => n.type === "start");
    if (startNode) {
      const startData = startNode.data as StartNodeData | undefined;
      const triggers = startData?.triggers || [];
      if (matchStartTrigger(triggers, incomingText)) {
        return {
          flow,
          triggerNodeId: startNode.id,
        };
      }
    }
  }

  return null;
}
