import { eq, and, or, desc, sql, inArray, gte } from "drizzle-orm";
import { db } from "../index";
import {
  campaignMessages,
  type CampaignMessage,
  type NewCampaignMessage,
} from "../schema";

export interface CampaignProgressStats {
  total: number;
  pending: number;
  processing: number;
  retrying: number;
  sent: number;
  delivered: number;
  read: number;
  optedOut: number;
  failed: number;
  percentage: number;
  isCompleted: boolean;
}

/**
 * Fetch messages by Campaign ID with pagination
 */
export async function getCampaignMessages(
  campaignId: string,
  limit = 100,
  offset = 0,
): Promise<CampaignMessage[]> {
  return db
    .select()
    .from(campaignMessages)
    .where(eq(campaignMessages.campaignId, campaignId))
    .orderBy(desc(campaignMessages.createdAt))
    .limit(limit)
    .offset(offset);
}

/**
 * Fetch a single campaign message by ID
 */
export async function getCampaignMessageById(
  id: string,
): Promise<CampaignMessage | undefined> {
  const [msg] = await db
    .select()
    .from(campaignMessages)
    .where(eq(campaignMessages.id, id))
    .limit(1);
  return msg;
}

/**
 * Fetch aggregate status counts and calculated progress for a campaign
 */
export async function getCampaignMessageStats(
  campaignId: string,
): Promise<CampaignProgressStats> {
  const results = await db
    .select({
      status: campaignMessages.status,
      count: sql<number>`count(*)::int`,
    })
    .from(campaignMessages)
    .where(eq(campaignMessages.campaignId, campaignId))
    .groupBy(campaignMessages.status);

  const counts: Record<CampaignMessage["status"], number> = {
    pending: 0,
    processing: 0,
    retrying: 0,
    sent: 0,
    delivered: 0,
    read: 0,
    opted_out: 0,
    failed: 0,
  };

  for (const row of results) {
    if (row.status in counts) {
      counts[row.status as CampaignMessage["status"]] = Number(row.count) || 0;
    }
  }

  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const finished = counts.sent + counts.delivered + counts.read + counts.failed + counts.opted_out;
  const percentage = total > 0 ? Math.round((finished / total) * 100) : 0;
  const isCompleted = total > 0 && counts.pending === 0 && counts.processing === 0 && counts.retrying === 0;

  return {
    total,
    pending: counts.pending,
    processing: counts.processing,
    retrying: counts.retrying,
    sent: counts.sent,
    delivered: counts.delivered,
    read: counts.read,
    optedOut: counts.opted_out,
    failed: counts.failed,
    percentage,
    isCompleted,
  };
}

/**
 * Fetch all failed messages for a campaign (for retry)
 */
export async function getFailedCampaignMessages(
  campaignId: string,
): Promise<CampaignMessage[]> {
  return db
    .select()
    .from(campaignMessages)
    .where(
      and(
        eq(campaignMessages.campaignId, campaignId),
        eq(campaignMessages.status, "failed"),
      ),
    );
}

/**
 * Log / create a single campaign message
 */
export async function createCampaignMessage(
  data: NewCampaignMessage,
): Promise<CampaignMessage> {
  const [newMsg] = await db
    .insert(campaignMessages)
    .values(data)
    .returning();
  return newMsg;
}

/**
 * Bulk insert campaign messages (for broadcast queue initialization)
 */
export async function bulkInsertCampaignMessages(
  messagesList: NewCampaignMessage[],
): Promise<CampaignMessage[]> {
  if (!messagesList.length) return [];
  return db
    .insert(campaignMessages)
    .values(messagesList)
    .returning();
}

/**
 * Mark message status as 'processing' when worker picks up the job
 */
export async function markCampaignMessageProcessing(
  id: string,
): Promise<CampaignMessage | undefined> {
  const [updated] = await db
    .update(campaignMessages)
    .set({
      status: "processing",
      updatedAt: new Date(),
    })
    .where(eq(campaignMessages.id, id))
    .returning();
  return updated;
}

/**
 * Mark message status as 'sent' with Meta Message ID on successful API dispatch
 */
export async function markCampaignMessageSent(
  id: string,
  metaMessageId?: string,
): Promise<CampaignMessage | undefined> {
  const [updated] = await db
    .update(campaignMessages)
    .set({
      status: "sent",
      sentAt: new Date(),
      metaMessageId: metaMessageId || null,
      errorMessage: null,
      updatedAt: new Date(),
    })
    .where(eq(campaignMessages.id, id))
    .returning();
  return updated;
}

/**
 * Mark message status as 'retrying' on temporary failure with updated retryCount
 */
export async function markCampaignMessageRetrying(
  id: string,
  errorMessage: string,
  retryCount: number,
): Promise<CampaignMessage | undefined> {
  const [updated] = await db
    .update(campaignMessages)
    .set({
      status: "retrying",
      errorMessage: errorMessage.substring(0, 1000),
      retryCount,
      updatedAt: new Date(),
    })
    .where(eq(campaignMessages.id, id))
    .returning();
  return updated;
}

/**
 * Mark message status as 'failed' (permanent or final attempt exhaustion)
 */
export async function markCampaignMessageFailed(
  id: string,
  errorMessage: string,
): Promise<CampaignMessage | undefined> {
  const [updated] = await db
    .update(campaignMessages)
    .set({
      status: "failed",
      failedAt: new Date(),
      errorMessage: errorMessage.substring(0, 1000),
      updatedAt: new Date(),
    })
    .where(eq(campaignMessages.id, id))
    .returning();
  return updated;
}

/**
 * Reset failed messages to 'pending' status for retry
 */
export async function resetFailedCampaignMessagesToPending(
  campaignId: string,
): Promise<CampaignMessage[]> {
  return db
    .update(campaignMessages)
    .set({
      status: "pending",
      failedAt: null,
      errorMessage: null,
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(campaignMessages.campaignId, campaignId),
        eq(campaignMessages.status, "failed"),
      ),
    )
    .returning();
}

/**
 * Reset messages left in 'processing' state back to 'pending' (e.g. on pause or crash recovery)
 */
export async function resetProcessingCampaignMessagesToPending(
  campaignId: string,
): Promise<CampaignMessage[]> {
  return db
    .update(campaignMessages)
    .set({
      status: "pending",
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(campaignMessages.campaignId, campaignId),
        eq(campaignMessages.status, "processing"),
      ),
    )
    .returning();
}

/**
 * Fetch all pending or retrying messages for a campaign in ascending order of creation
 */
export async function getPendingAndRetryingCampaignMessages(
  campaignId: string,
): Promise<CampaignMessage[]> {
  return db
    .select()
    .from(campaignMessages)
    .where(
      and(
        eq(campaignMessages.campaignId, campaignId),
        or(
          eq(campaignMessages.status, "pending"),
          eq(campaignMessages.status, "retrying"),
        ),
      ),
    )
    .orderBy(campaignMessages.createdAt);
}

/**
 * Get count of messages dispatched (sent, delivered, read) for a campaign today
 */
export async function getCampaignDispatchesCountToday(
  campaignId: string,
): Promise<number> {
  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [res] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(campaignMessages)
    .where(
      and(
        eq(campaignMessages.campaignId, campaignId),
        or(
          eq(campaignMessages.status, "sent"),
          eq(campaignMessages.status, "delivered"),
          eq(campaignMessages.status, "read"),
        ),
        gte(campaignMessages.sentAt, startOfDay),
      ),
    );

  return Number(res?.count) || 0;
}

/**
 * Generic update message delivery status and relevant timestamp
 */
export async function updateCampaignMessageStatus(
  id: string,
  status: CampaignMessage["status"],
  timestampKey?: "sentAt" | "deliveredAt" | "readAt" | "optedOutAt" | "failedAt",
  errorMessage?: string,
): Promise<CampaignMessage | undefined> {
  const updateData: Partial<CampaignMessage> = {
    status,
    updatedAt: new Date(),
  };

  if (timestampKey) {
    updateData[timestampKey] = new Date();
  }

  if (errorMessage !== undefined) {
    updateData.errorMessage = errorMessage;
  }

  const [updated] = await db
    .update(campaignMessages)
    .set(updateData)
    .where(eq(campaignMessages.id, id))
    .returning();

  return updated;
}

/**
 * Fetch a single campaign message by Meta WhatsApp Message ID
 */
export async function getCampaignMessageByMetaId(
  metaMessageId: string
): Promise<CampaignMessage | undefined> {
  if (!metaMessageId) return undefined;
  const [msg] = await db
    .select()
    .from(campaignMessages)
    .where(eq(campaignMessages.metaMessageId, metaMessageId))
    .limit(1);
  return msg;
}

/**
 * Update campaign message status by Meta Message ID (via webhook receipts)
 */
export async function updateCampaignMessageStatusByMetaId(
  metaMessageId: string,
  status: CampaignMessage["status"],
  timestampKey?: "sentAt" | "deliveredAt" | "readAt" | "optedOutAt" | "failedAt",
  errorMessage?: string,
  eventTimestamp?: Date
): Promise<CampaignMessage | undefined> {
  if (!metaMessageId) return undefined;

  const existing = await getCampaignMessageByMetaId(metaMessageId);
  if (!existing) return undefined;

  const ranks: Record<string, number> = {
    pending: 0,
    processing: 0,
    retrying: 0,
    sent: 1,
    delivered: 2,
    read: 3,
    opted_out: 4,
  };

  const currentRank = ranks[existing.status] ?? 0;
  const newRank = ranks[status] ?? 0;

  // Prevent status regression (e.g. read -> delivered or delivered -> sent)
  if (currentRank >= 3 && newRank < 3 && newRank > 0) {
    return existing;
  }
  if (currentRank >= 2 && newRank === 1) {
    return existing;
  }

  const updateData: Partial<CampaignMessage> = {
    status,
    updatedAt: new Date(),
  };

  const stamp = eventTimestamp || new Date();
  if (timestampKey) {
    updateData[timestampKey] = stamp;
  }

  if (errorMessage !== undefined) {
    updateData.errorMessage = errorMessage;
  }

  const [updated] = await db
    .update(campaignMessages)
    .set(updateData)
    .where(eq(campaignMessages.id, existing.id))
    .returning();

  return updated;
}

