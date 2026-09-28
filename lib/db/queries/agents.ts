import { eq, and, desc } from "drizzle-orm";
import { db } from "../index";
import { agents, type Agent, type NewAgent } from "../schema/agents";

/**
 * Fetch all agents belonging to a specific business user
 */
export async function getAgentsByUserId(userId: string): Promise<Agent[]> {
  return await db
    .select()
    .from(agents)
    .where(eq(agents.userId, userId))
    .orderBy(desc(agents.createdAt));
}

/**
 * Create a new agent record
 */
export async function createAgent(data: NewAgent): Promise<Agent> {
  const [newAgent] = await db.insert(agents).values(data).returning();
  return newAgent;
}

/**
 * Fetch an agent by primary ID
 */
export async function getAgentById(id: string): Promise<Agent | undefined> {
  const [agent] = await db
    .select()
    .from(agents)
    .where(eq(agents.id, id))
    .limit(1);
  return agent;
}

/**
 * Fetch an agent by email address (case-insensitive)
 */
export async function getAgentByEmail(email: string): Promise<Agent | undefined> {
  const cleanEmail = email.trim().toLowerCase();
  const [agent] = await db
    .select()
    .from(agents)
    .where(eq(agents.email, cleanEmail))
    .limit(1);
  return agent;
}

export interface AgentTenantDetails {
  agent: Agent;
  tenant: {
    id: string;
    username: string;
    email: string;
    phoneNumber: string | null;
    isWhatsAppConnected: boolean;
    wabaId: string | null;
    phoneNumberId: string | null;
  } | null;
}

/**
 * Fetch an agent alongside their parent business tenant information
 */
export async function getAgentWithTenantDetails(
  agentId: string
): Promise<AgentTenantDetails | null> {
  const agent = await getAgentById(agentId);
  if (!agent) return null;

  const { users } = await import("../schema/users");
  const { businessCredentials } = await import("../schema/business-credentials");

  const [row] = await db
    .select({
      id: users.id,
      username: users.username,
      email: users.email,
      phoneNumber: users.phoneNumber,
      wabaId: businessCredentials.wabaId,
      phoneNumberId: businessCredentials.phoneNumberId,
    })
    .from(users)
    .leftJoin(businessCredentials, eq(users.id, businessCredentials.userId))
    .where(eq(users.id, agent.userId))
    .limit(1);

  return {
    agent,
    tenant: row
      ? {
          id: row.id,
          username: row.username,
          email: row.email,
          phoneNumber: row.phoneNumber,
          isWhatsAppConnected: Boolean(row.wabaId && row.phoneNumberId),
          wabaId: row.wabaId ?? null,
          phoneNumberId: row.phoneNumberId ?? null,
        }
      : null,
  };
}

/**
 * Update an agent record belonging to a business user
 */
export async function updateAgent(
  id: string,
  userId: string,
  data: Partial<Omit<Agent, "id" | "userId" | "createdAt">>
): Promise<Agent | null> {
  const [updated] = await db
    .update(agents)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(and(eq(agents.id, id), eq(agents.userId, userId)))
    .returning();
  return updated || null;
}

/**
 * Delete an agent belonging to a business user
 */
export async function deleteAgent(
  id: string,
  userId: string
): Promise<boolean> {
  const deleted = await db
    .delete(agents)
    .where(and(eq(agents.id, id), eq(agents.userId, userId)))
    .returning();
  return deleted.length > 0;
}


