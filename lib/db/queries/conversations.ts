import { and, eq, desc, ilike, or, sql, type SQL } from "drizzle-orm";
import { db } from "../index";
import { normalizePhoneForMatching } from "@/lib/meta/constants";
import {
  conversations,
  messages,
  contacts,
  type Conversation,
  type NewConversation,
  type Contact,
} from "../schema";

export interface ConversationWithContact extends Conversation {
  contactId?: string | null;
  contactName?: string | null;
  contactCategory?: string | null;
  contactCompany?: string | null;
  contactLocation?: string | null;
  contactAge?: number | null;
  contactGender?: "male" | "female" | "other" | null;
  contactCreatedAt?: string | Date | null;
}

export interface GetConversationsOptions {
  search?: string;
  status?: "open" | "closed";
  unreadOnly?: boolean;
  limit?: number;
  offset?: number;
}

/**
 * Ensures all contacts for this business user exist as conversation threads in live-chats.
 * This guarantees that whenever a user opens live-chats, their contacts list is displayed by default.
 */
export async function syncContactsToConversations(userId: string): Promise<void> {
  try {
    const userContacts = await db
      .select({
        id: contacts.id,
        name: contacts.name,
        phoneNumber: contacts.phoneNumber,
        createdAt: contacts.createdAt,
      })
      .from(contacts)
      .where(eq(contacts.userId, userId));

    if (!userContacts.length) return;

    const existingConvs = await db
      .select({
        customerPhoneNumber: conversations.customerPhoneNumber,
      })
      .from(conversations)
      .where(eq(conversations.userId, userId));

    const existingDigits = new Set(
      existingConvs
        .map((c) => c.customerPhoneNumber.replace(/\D/g, ""))
        .filter(Boolean)
    );

    const missing = userContacts.filter((c) => {
      const digits = c.phoneNumber.replace(/\D/g, "");
      return digits && !existingDigits.has(digits);
    });

    if (missing.length === 0) return;

    const rowsToInsert: NewConversation[] = missing.map((c) => {
      const cleanDigits = c.phoneNumber.replace(/\D/g, "");
      const formattedPhone = c.phoneNumber.startsWith("+")
        ? c.phoneNumber
        : `+${cleanDigits}`;
      return {
        userId,
        customerPhoneNumber: formattedPhone,
        message: "",
        status: "open" as const,
        unreadCount: 0,
        sentBy: "customer" as const,
        lastMessageAt: c.createdAt || new Date(),
        createdAt: c.createdAt || new Date(),
      };
    });

    await db.insert(conversations).values(rowsToInsert);
  } catch (err) {
    console.error("[syncContactsToConversations error]:", err);
  }
}

/**
 * Fetch all conversations for a specific business user with joined contact information
 */
export async function getConversationsByUserId(
  userId: string,
  options: GetConversationsOptions = {}
): Promise<ConversationWithContact[]> {
  // Guarantee that all tenant contacts are synchronized into conversation threads
  await syncContactsToConversations(userId);

  const { search, status, unreadOnly, limit = 50, offset = 0 } = options;

  const conditions: SQL[] = [eq(conversations.userId, userId)];

  if (status) {
    conditions.push(eq(conversations.status, status));
  }

  if (unreadOnly) {
    conditions.push(sql`${conversations.unreadCount} > 0`);
  }

  if (search && search.trim()) {
    const term = `%${search.trim()}%`;
    conditions.push(
      or(
        ilike(conversations.customerPhoneNumber, term),
        ilike(conversations.message, term),
        ilike(contacts.name, term)
      )!
    );
  }

  const rows = await db
    .select({
      id: conversations.id,
      userId: conversations.userId,
      customerPhoneNumber: conversations.customerPhoneNumber,
      message: conversations.message,
      status: conversations.status,
      whatsappMessageId: conversations.whatsappMessageId,
      whatsappMessageType: conversations.whatsappMessageType,
      replyToMessageId: conversations.replyToMessageId,
      mediaUrl: conversations.mediaUrl,
      metadata: conversations.metadata,
      sentBy: conversations.sentBy,
      unreadCount: conversations.unreadCount,
      lastMessageAt: conversations.lastMessageAt,
      sentAt: conversations.sentAt,
      readAt: conversations.readAt,
      referralSourceId: conversations.referralSourceId,
      referralSourceType: conversations.referralSourceType,
      referralSourceUrl: conversations.referralSourceUrl,
      referralHeadline: conversations.referralHeadline,
      referralBody: conversations.referralBody,
      referralMediaType: conversations.referralMediaType,
      referralImageUrl: conversations.referralImageUrl,
      referralVideoUrl: conversations.referralVideoUrl,
      ctwaClid: conversations.ctwaClid,
      isFreeWindowActive: conversations.isFreeWindowActive,
      freeWindowExpiresAt: conversations.freeWindowExpiresAt,
      createdAt: conversations.createdAt,
      updatedAt: conversations.updatedAt,
      contactId: contacts.id,
      contactName: contacts.name,
      contactCategory: contacts.category,
      contactCompany: contacts.company,
      contactLocation: contacts.location,
      contactAge: contacts.age,
      contactGender: contacts.gender,
      contactCreatedAt: contacts.createdAt,
    })
    .from(conversations)
    .leftJoin(
      contacts,
      and(
        sql`regexp_replace(${contacts.phoneNumber}, '\\D', '', 'g') = regexp_replace(${conversations.customerPhoneNumber}, '\\D', '', 'g')`,
        eq(contacts.userId, conversations.userId)
      )
    )
    .where(and(...conditions))
    .orderBy(desc(conversations.lastMessageAt))
    .limit(limit)
    .offset(offset);

  return rows as ConversationWithContact[];
}

/**
 * Fetch a single conversation by ID with tenant verification
 */
export async function getConversationById(
  id: number,
  userId: string
): Promise<ConversationWithContact | undefined> {
  const [row] = await db
    .select({
      id: conversations.id,
      userId: conversations.userId,
      customerPhoneNumber: conversations.customerPhoneNumber,
      message: conversations.message,
      status: conversations.status,
      whatsappMessageId: conversations.whatsappMessageId,
      whatsappMessageType: conversations.whatsappMessageType,
      replyToMessageId: conversations.replyToMessageId,
      mediaUrl: conversations.mediaUrl,
      metadata: conversations.metadata,
      sentBy: conversations.sentBy,
      unreadCount: conversations.unreadCount,
      lastMessageAt: conversations.lastMessageAt,
      sentAt: conversations.sentAt,
      readAt: conversations.readAt,
      referralSourceId: conversations.referralSourceId,
      referralSourceType: conversations.referralSourceType,
      referralSourceUrl: conversations.referralSourceUrl,
      referralHeadline: conversations.referralHeadline,
      referralBody: conversations.referralBody,
      referralMediaType: conversations.referralMediaType,
      referralImageUrl: conversations.referralImageUrl,
      referralVideoUrl: conversations.referralVideoUrl,
      ctwaClid: conversations.ctwaClid,
      isFreeWindowActive: conversations.isFreeWindowActive,
      freeWindowExpiresAt: conversations.freeWindowExpiresAt,
      createdAt: conversations.createdAt,
      updatedAt: conversations.updatedAt,
      contactId: contacts.id,
      contactName: contacts.name,
      contactCategory: contacts.category,
      contactCompany: contacts.company,
      contactLocation: contacts.location,
      contactAge: contacts.age,
      contactGender: contacts.gender,
      contactCreatedAt: contacts.createdAt,
    })
    .from(conversations)
    .leftJoin(
      contacts,
      and(
        sql`regexp_replace(${contacts.phoneNumber}, '\\D', '', 'g') = regexp_replace(${conversations.customerPhoneNumber}, '\\D', '', 'g')`,
        eq(contacts.userId, conversations.userId)
      )
    )
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
    .limit(1);

  return row as ConversationWithContact | undefined;
}

/**
 * Find or create an active conversation thread for a customer phone number
 */
export async function getOrCreateConversation(
  userId: string,
  customerPhoneNumber: string,
  initialMessage: string = "Started conversation"
): Promise<Conversation> {
  // Normalize phone number (strip whitespace, hyphens, +, and leading zeros)
  const cleanPhone = normalizePhoneForMatching(customerPhoneNumber);

  // 1. Try to find existing conversation matching clean phone, +clean phone, or regex
  const [existing] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.userId, userId),
        or(
          eq(conversations.customerPhoneNumber, cleanPhone),
          eq(conversations.customerPhoneNumber, `+${cleanPhone}`),
          sql`regexp_replace(${conversations.customerPhoneNumber}, '\\D', '', 'g') = ${cleanPhone}`,
          cleanPhone.length >= 10
            ? sql`regexp_replace(${conversations.customerPhoneNumber}, '\\D', '', 'g') LIKE ${`%${cleanPhone.slice(-10)}`}`
            : undefined
        )
      )
    )
    .orderBy(desc(conversations.lastMessageAt))
    .limit(1);

  if (existing) {
    return existing;
  }

  // 2. Insert new conversation thread with international E.164 format (+prefix)
  const [newConv] = await db
    .insert(conversations)
    .values({
      userId,
      customerPhoneNumber: `+${cleanPhone}`,
      message: initialMessage,
      status: "open",
      unreadCount: 0,
      sentBy: "customer",
      lastMessageAt: new Date(),
    })
    .returning();

  return newConv;
}

/**
 * Update conversation thread on incoming or outgoing message
 */
export async function updateConversationLastMessage(
  id: number,
  message: string,
  incrementUnread: boolean = false,
  messageType: string = "text",
  whatsappMessageId?: string
): Promise<Conversation | undefined> {
  const [updated] = await db
    .update(conversations)
    .set({
      message,
      lastMessageAt: new Date(),
      whatsappMessageType: messageType,
      ...(whatsappMessageId ? { whatsappMessageId } : {}),
      ...(incrementUnread
        ? { unreadCount: sql`${conversations.unreadCount} + 1` }
        : {}),
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, id))
    .returning();

  return updated;
}

/**
 * Mark a conversation as read by resetting its unread count to zero
 */
export async function resetConversationUnread(
  id: number,
  userId: string
): Promise<boolean> {
  const [updated] = await db
    .update(conversations)
    .set({
      unreadCount: 0,
      readAt: new Date(),
      updatedAt: new Date(),
    })
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
    .returning();

  return Boolean(updated);
}

/**
 * Get total unread conversations count for a user (for sidebar badge)
 */
export async function getTotalUnreadCount(userId: string): Promise<number> {
  const [res] = await db
    .select({
      total: sql<number>`COALESCE(SUM(${conversations.unreadCount}), 0)::int`,
    })
    .from(conversations)
    .where(eq(conversations.userId, userId));

  return res?.total || 0;
}

/**
 * Update conversation with Click to WhatsApp (CTWA) Ad Referral and 72-Hour Free Window
 */
export async function updateConversationReferral(
  id: number,
  referralData: {
    referralSourceId?: string | null;
    referralSourceType?: string | null;
    referralSourceUrl?: string | null;
    referralHeadline?: string | null;
    referralBody?: string | null;
    referralMediaType?: string | null;
    referralImageUrl?: string | null;
    referralVideoUrl?: string | null;
    ctwaClid?: string | null;
    isFreeWindowActive?: boolean;
    freeWindowExpiresAt?: Date | null;
  }
): Promise<Conversation | undefined> {
  const [updated] = await db
    .update(conversations)
    .set({
      ...referralData,
      updatedAt: new Date(),
    })
    .where(eq(conversations.id, id))
    .returning();

  return updated;
}

/**
 * Permanently delete a conversation and all its associated messages from the database
 */
export async function deleteConversation(
  id: number,
  userId: string
): Promise<boolean> {
  // Explicitly delete messages belonging to this conversation
  await db
    .delete(messages)
    .where(eq(messages.conversationId, id));

  const [deleted] = await db
    .delete(conversations)
    .where(and(eq(conversations.id, id), eq(conversations.userId, userId)))
    .returning({ id: conversations.id });

  return Boolean(deleted);
}
