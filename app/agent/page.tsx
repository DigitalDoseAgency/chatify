import { requireAgent } from "@/lib/auth";
import AgentClient from "./AgentClient";
import { db } from "@/lib/db";
import { conversations, contacts, campaigns } from "@/lib/db/schema";
import { count, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

export default async function AgentPage() {
  const { user, agent, tenant } = await requireAgent();

  const permissions = Array.isArray(agent.permissions)
    ? (agent.permissions as string[])
    : [];

  // Fetch contextual tenant metrics based on permissions
  let openChatsCount = 0;
  let totalContactsCount = 0;
  let totalCampaignsCount = 0;

  try {
    if (tenant?.id) {
      if (permissions.includes("live_chats")) {
        const [cRow] = await db
          .select({ total: count(conversations.id) })
          .from(conversations)
          .where(eq(conversations.userId, tenant.id));
        openChatsCount = Number(cRow?.total) || 0;
      }

      if (permissions.includes("contacts")) {
        const [cntRow] = await db
          .select({ total: count(contacts.id) })
          .from(contacts)
          .where(eq(contacts.userId, tenant.id));
        totalContactsCount = Number(cntRow?.total) || 0;
      }

      if (permissions.includes("campaigns")) {
        const [cmpRow] = await db
          .select({ total: count(campaigns.id) })
          .from(campaigns)
          .where(eq(campaigns.userId, tenant.id));
        totalCampaignsCount = Number(cmpRow?.total) || 0;
      }
    }
  } catch (err) {
    console.error("[AgentPage] Failed to fetch contextual metrics:", err);
  }

  return (
    <AgentClient
      user={user}
      agent={agent}
      tenant={tenant}
      metrics={{
        openChatsCount,
        totalContactsCount,
        totalCampaignsCount,
      }}
    />
  );
}
