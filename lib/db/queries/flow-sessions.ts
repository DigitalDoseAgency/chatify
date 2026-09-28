import { and, eq, desc } from "drizzle-orm";
import { db } from "../index";
import {
  flowSessions,
  type FlowSession,
  type NewFlowSession,
  type FlowSessionStatus,
} from "../schema";

/**
 * Fetch the active flow session for a customer and business
 */
export async function getActiveFlowSession(
  userId: string,
  customerPhoneNumber: string
): Promise<FlowSession | undefined> {
  const cleanPhone = customerPhoneNumber.replace(/\D/g, "");
  if (!cleanPhone) return undefined;

  const [session] = await db
    .select()
    .from(flowSessions)
    .where(
      and(
        eq(flowSessions.userId, userId),
        eq(flowSessions.customerPhoneNumber, cleanPhone),
        eq(flowSessions.status, "active")
      )
    )
    .orderBy(desc(flowSessions.lastInteractionAt))
    .limit(1);

  return session;
}

/**
 * Fetch a specific flow session by ID and tenant ID
 */
export async function getFlowSessionById(
  sessionId: string,
  userId: string
): Promise<FlowSession | undefined> {
  const [session] = await db
    .select()
    .from(flowSessions)
    .where(and(eq(flowSessions.id, sessionId), eq(flowSessions.userId, userId)))
    .limit(1);

  return session;
}

/**
 * Terminate all active flow sessions for a customer (enforce one active session)
 */
export async function terminateActiveSessionsForCustomer(
  userId: string,
  customerPhoneNumber: string
): Promise<void> {
  const cleanPhone = customerPhoneNumber.replace(/\D/g, "");
  if (!cleanPhone) return;

  await db
    .update(flowSessions)
    .set({
      status: "terminated",
      lastInteractionAt: new Date(),
    })
    .where(
      and(
        eq(flowSessions.userId, userId),
        eq(flowSessions.customerPhoneNumber, cleanPhone),
        eq(flowSessions.status, "active")
      )
    );
}

/**
 * Create a new flow session
 */
export async function createFlowSession(
  data: NewFlowSession
): Promise<FlowSession> {
  const [inserted] = await db
    .insert(flowSessions)
    .values({
      ...data,
      customerPhoneNumber: data.customerPhoneNumber.replace(/\D/g, ""),
      status: data.status || "active",
      lastInteractionAt: new Date(),
    })
    .returning();

  return inserted;
}

/**
 * Update state and progression of a flow session
 */
export async function updateFlowSessionState(
  sessionId: string,
  currentNodeId: string,
  status?: FlowSessionStatus,
  sessionDataUpdates?: Record<string, unknown>
): Promise<FlowSession | undefined> {
  let existingData: Record<string, unknown> = {};
  if (sessionDataUpdates) {
    const [existing] = await db
      .select({ sessionData: flowSessions.sessionData })
      .from(flowSessions)
      .where(eq(flowSessions.id, sessionId))
      .limit(1);

    if (existing?.sessionData) {
      existingData = existing.sessionData as Record<string, unknown>;
    }
  }

  const [updated] = await db
    .update(flowSessions)
    .set({
      currentNodeId,
      ...(status ? { status } : {}),
      ...(sessionDataUpdates
        ? { sessionData: { ...existingData, ...sessionDataUpdates } }
        : {}),
      lastInteractionAt: new Date(),
    })
    .where(eq(flowSessions.id, sessionId))
    .returning();

  return updated;
}
