import { and, eq, desc, asc, lt, gt, lte, or, inArray } from "drizzle-orm";
import { db } from "../index";
import {
  messages,
  conversations,
  type Message,
  type NewMessage,
} from "../schema";

export interface GetMessagesOptions {
  limit?: number;
  beforeCreatedAt?: Date;
  afterCreatedAt?: Date;
}

/**
 * Fetch messages for a conversation with cursor pagination and multi-tenant authorization
 */
export async function getMessagesByConversationId(
  conversationId: number,
  userId: string,
  options: GetMessagesOptions = {}
): Promise<Message[]> {
  const { limit = 50, beforeCreatedAt, afterCreatedAt } = options;

  // 1. Verify that the conversation belongs to the authenticated user
  const [conv] = await db
    .select({ id: conversations.id })
    .from(conversations)
    .where(and(eq(conversations.id, conversationId), eq(conversations.userId, userId)))
    .limit(1);

  if (!conv) {
    return [];
  }

  // 2. Build query conditions
  const conditions = [eq(messages.conversationId, conversationId)];

  if (beforeCreatedAt) {
    conditions.push(lt(messages.createdAt, beforeCreatedAt));
  } else if (afterCreatedAt) {
    conditions.push(gt(messages.createdAt, afterCreatedAt));
  }

  // Fetch the latest N messages (descending), then reverse them for chronological rendering
  const rows = await db
    .select()
    .from(messages)
    .where(and(...conditions))
    .orderBy(desc(messages.createdAt))
    .limit(limit);

  return rows.reverse();
}

/**
 * Find a message by Meta WhatsApp Message ID (wamid...) for idempotency and status receipt matching
 */
export async function getMessageByMetaId(
  metaMessageId: string
): Promise<Message | undefined> {
  if (!metaMessageId) return undefined;

  const [msg] = await db
    .select()
    .from(messages)
    .where(
      or(
        eq(messages.metaMessageId, metaMessageId),
        eq(messages.whatsappMessageId, metaMessageId)
      )
    )
    .limit(1);

  return msg;
}

/**
 * Insert a new message (inbound or outbound)
 */
export async function createMessage(data: NewMessage): Promise<Message> {
  // Ensure both metaMessageId and whatsappMessageId are populated for backwards compatibility
  const metaId = data.metaMessageId || data.whatsappMessageId || null;
  const payload: NewMessage = {
    ...data,
    metaMessageId: metaId,
    whatsappMessageId: metaId,
  };

  if (metaId) {
    const [inserted] = await db
      .insert(messages)
      .values(payload)
      .onConflictDoNothing({ target: messages.metaMessageId })
      .returning();

    if (!inserted) {
      // Message already existed (idempotent collision)
      const existing = await getMessageByMetaId(metaId);
      if (existing) return existing;
    }
    if (inserted) return inserted;
  }

  const [inserted] = await db.insert(messages).values(payload).returning();
  return inserted;
}

const STATUS_RANKS: Record<string, number> = {
  pending: 0,
  sent: 1,
  delivered: 2,
  read: 3,
  played: 4,
  deleted: 5,
};

/**
 * Update message delivery status via Meta webhook receipt (sent, delivered, read, failed, deleted)
 * Enforces monotonic status progression (pending < sent < delivered < read) to prevent
 * out-of-order webhook delivery from regressing message states.
 */
export async function updateMessageStatus(
  metaMessageId: string,
  status: "pending" | "sent" | "delivered" | "read" | "failed" | "deleted" | string,
  errorCode?: string,
  errorMessage?: string,
  statusMetadata?: Record<string, unknown>
): Promise<Message | undefined> {
  if (!metaMessageId) return undefined;

  // 1. Fetch current message state
  const existing = await getMessageByMetaId(metaMessageId);
  if (!existing) return undefined;

  const currentStatus = existing.status;
  const currentRank = STATUS_RANKS[currentStatus] ?? 0;
  const newRank = STATUS_RANKS[status] ?? 0;

  // 2. Prevent status regressions:
  // Check event epoch timestamp if provided to handle asynchronous network out-of-order delivery
  const existingMetadata = (existing.metadata as Record<string, unknown>) || {};
  const prevTimestamp = Number(existingMetadata.statusTimestamp);
  const newTimestamp = statusMetadata?.statusTimestamp
    ? Number(statusMetadata.statusTimestamp)
    : undefined;

  // If new event has an older epoch timestamp than existing status, do not downgrade
  if (
    newTimestamp !== undefined &&
    !isNaN(newTimestamp) &&
    !isNaN(prevTimestamp) &&
    prevTimestamp > 0 &&
    newTimestamp < prevTimestamp &&
    currentRank >= newRank
  ) {
    return existing;
  }

  // If current status is 'read', ignore 'delivered' or 'sent'
  if (currentRank >= 3 && newRank < 3 && newRank > 0) {
    return existing;
  }

  // If current status is 'delivered', ignore late 'sent'
  if (currentRank >= 2 && newRank === 1) {
    return existing;
  }

  // 3. Companion device failure handling:
  // If message was already delivered/read, do not downgrade to 'failed'; record companion error in metadata
  let effectiveStatus = status;
  if ((currentRank === 2 || currentRank === 3) && status === "failed") {
    effectiveStatus = currentStatus;
  }

  const mergedMetadata = {
    ...existingMetadata,
    ...(statusMetadata || {}),
    ...(effectiveStatus !== status && (errorCode || errorMessage)
      ? { companionError: { errorCode, errorMessage } }
      : {}),
  };

  const [updated] = await db
    .update(messages)
    .set({
      status: effectiveStatus,
      ...(effectiveStatus === "failed" && errorCode ? { errorCode } : {}),
      ...(effectiveStatus === "failed" && errorMessage ? { errorMessage } : {}),
      metadata: mergedMetadata,
      updatedAt: new Date(),
    })
    .where(
      or(
        eq(messages.metaMessageId, metaMessageId),
        eq(messages.whatsappMessageId, metaMessageId)
      )
    )
    .returning();

  // 4. Cascade 'read' status to preceding outbound messages in this conversation
  if (effectiveStatus === "read" && existing.conversationId && existing.direction === "outbound") {
    try {
      await db
        .update(messages)
        .set({ status: "read", updatedAt: new Date() })
        .where(
          and(
            eq(messages.conversationId, existing.conversationId),
            eq(messages.direction, "outbound"),
            or(eq(messages.status, "sent"), eq(messages.status, "delivered"), eq(messages.status, "pending")),
            lte(messages.createdAt, existing.createdAt)
          )
        );

      const readTimestamp = statusMetadata?.statusTimestamp
        ? new Date(Number(statusMetadata.statusTimestamp) * 1000)
        : new Date();
      await db
        .update(conversations)
        .set({ readAt: readTimestamp, updatedAt: new Date() })
        .where(eq(conversations.id, existing.conversationId));
    } catch (readErr) {
      console.warn("[updateMessageStatus]: Cascade read warning:", readErr);
    }
  }

  return updated;
}

/**
 * Get the latest inbound message for a conversation (for 24-hour service window check)
 */
export async function getLastInboundMessage(
  conversationId: number
): Promise<Message | undefined> {
  const [msg] = await db
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.conversationId, conversationId),
        eq(messages.direction, "inbound")
      )
    )
    .orderBy(desc(messages.createdAt))
    .limit(1);

  return msg;
}

/**
 * Cascade 'read' status to all inbound messages in a conversation
 */
export async function markInboundMessagesAsRead(
  conversationId: number
): Promise<number> {
  const updated = await db
    .update(messages)
    .set({ status: "read", updatedAt: new Date() })
    .where(
      and(
        eq(messages.conversationId, conversationId),
        eq(messages.direction, "inbound"),
        or(
          eq(messages.status, "delivered"),
          eq(messages.status, "sent"),
          eq(messages.status, "pending")
        )
      )
    )
    .returning({ id: messages.id });

  return updated.length;
}

/**
 * Permanently delete selected messages by their IDs, scoped to tenant user / business.
 * If conversationId is provided or detected, updates the conversation's preview to the latest remaining message.
 */
export async function deleteMessagesByIds(
  messageIds: string[],
  businessId: string,
  conversationId?: number
): Promise<{ deletedCount: number; remainingLastMessage?: Message | null }> {
  if (!messageIds || messageIds.length === 0) {
    return { deletedCount: 0 };
  }

  // 1. Delete messages belonging to this business/tenant
  const deleted = await db
    .delete(messages)
    .where(
      and(
        inArray(messages.id, messageIds),
        eq(messages.businessId, businessId)
      )
    )
    .returning({ id: messages.id, conversationId: messages.conversationId });

  const deletedCount = deleted.length;
  if (deletedCount === 0) {
    return { deletedCount: 0 };
  }

  // Determine conversationId if not explicitly passed
  const targetConvId = conversationId ?? deleted[0]?.conversationId;

  let remainingLastMessage: Message | null = null;
  if (targetConvId) {
    // 2. Fetch the latest remaining message for this conversation
    const [latest] = await db
      .select()
      .from(messages)
      .where(eq(messages.conversationId, targetConvId))
      .orderBy(desc(messages.createdAt))
      .limit(1);

    remainingLastMessage = latest || null;

    // 3. Update the conversation preview
    if (latest) {
      await db
        .update(conversations)
        .set({
          message: latest.content || (latest.messageType ? `[${latest.messageType}]` : ""),
          lastMessageAt: latest.createdAt,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(conversations.id, targetConvId),
            eq(conversations.userId, businessId)
          )
        );
    } else {
      // No remaining messages left in conversation
      await db
        .update(conversations)
        .set({
          message: "",
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(conversations.id, targetConvId),
            eq(conversations.userId, businessId)
          )
        );
    }
  }

  return { deletedCount, remainingLastMessage };
}

