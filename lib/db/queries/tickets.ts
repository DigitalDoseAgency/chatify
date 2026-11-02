import { eq, and, desc, asc, or, count, ilike, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "../index";
import {
  tickets,
  ticketMessages,
  users,
  type Ticket,
  type NewTicket,
  type TicketMessage,
  type NewTicketMessage,
  type TicketStatus,
  type TicketPriority,
  type TicketCategory,
} from "../schema";
import type { TicketsQueryInput } from "@/lib/validations/tickets";

/**
 * Generate a readable unique ticket code (e.g. TCK-260922-A8F2)
 */
export function generateTicketNumber(): string {
  const date = new Date();
  const year = date.getFullYear().toString().slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const randomPart = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `TCK-${year}${month}${day}-${randomPart}`;
}

/**
 * Create a new support ticket
 */
export async function createTicket(
  data: Omit<NewTicket, "ticketNumber"> & { ticketNumber?: string }
): Promise<Ticket> {
  const ticketNumber = data.ticketNumber || generateTicketNumber();

  const [ticket] = await db
    .insert(tickets)
    .values({
      ...data,
      ticketNumber,
    })
    .returning();

  return ticket;
}

/**
 * Fetch a single ticket by its UUID
 * Optionally scopes to `userId` for tenant isolation
 */
export async function getTicketById(
  ticketId: string,
  userId?: string
): Promise<Ticket | null> {
  const conditions = [eq(tickets.id, ticketId)];
  if (userId) {
    conditions.push(eq(tickets.userId, userId));
  }

  const [ticket] = await db
    .select()
    .from(tickets)
    .where(and(...conditions))
    .limit(1);

  return ticket || null;
}

/**
 * Fetch a single ticket by its readable ticket number (e.g. TCK-260922-A8F2)
 */
export async function getTicketByNumber(
  ticketNumber: string,
  userId?: string
): Promise<Ticket | null> {
  const conditions = [eq(tickets.ticketNumber, ticketNumber)];
  if (userId) {
    conditions.push(eq(tickets.userId, userId));
  }

  const [ticket] = await db
    .select()
    .from(tickets)
    .where(and(...conditions))
    .limit(1);

  return ticket || null;
}

/**
 * Fetch all tickets submitted by a specific user
 */
export async function getTicketsByUserId(
  userId: string,
  options?: {
    status?: TicketStatus;
    priority?: TicketPriority;
    limit?: number;
    offset?: number;
  }
): Promise<Ticket[]> {
  const conditions = [eq(tickets.userId, userId)];

  if (options?.status) {
    conditions.push(eq(tickets.status, options.status));
  }
  if (options?.priority) {
    conditions.push(eq(tickets.priority, options.priority));
  }

  let query = db
    .select()
    .from(tickets)
    .where(and(...conditions))
    .orderBy(desc(tickets.createdAt));

  if (options?.limit) {
    query = query.limit(options.limit) as typeof query;
  }
  if (options?.offset) {
    query = query.offset(options.offset) as typeof query;
  }

  return query;
}

export interface UserTicketSummary extends Ticket {
  messageCount: number;
}

/**
 * Fetch all tickets for a user along with the public message count
 */
export async function getUserTicketsWithCount(
  userId: string
): Promise<UserTicketSummary[]> {
  const userTickets = await db
    .select()
    .from(tickets)
    .where(eq(tickets.userId, userId))
    .orderBy(desc(tickets.createdAt));

  if (userTickets.length === 0) return [];

  const ticketIds = userTickets.map((t) => t.id);

  const countRows = await db
    .select({
      ticketId: ticketMessages.ticketId,
      count: count(),
    })
    .from(ticketMessages)
    .where(
      and(
        sql`${ticketMessages.ticketId} IN ${ticketIds}`,
        eq(ticketMessages.isInternalNote, false)
      )
    )
    .groupBy(ticketMessages.ticketId);

  const countMap: Record<string, number> = {};
  for (const row of countRows) {
    countMap[row.ticketId] = Number(row.count);
  }

  return userTickets.map((t) => ({
    ...t,
    messageCount: countMap[t.id] || 0,
  }));
}

/**
 * Fetch a single ticket and its public discussion history for the ticket owner
 */
export async function getUserTicketDetail(
  ticketId: string,
  userId: string
): Promise<{
  ticket: Ticket | null;
  messages: Array<TicketMessage & { senderName: string }>;
}> {
  const ticket = await getTicketById(ticketId, userId);
  if (!ticket) {
    return { ticket: null, messages: [] };
  }

  const senderUser = alias(users, "user_msg_sender");

  const rawMessages = await db
    .select({
      id: ticketMessages.id,
      ticketId: ticketMessages.ticketId,
      senderId: ticketMessages.senderId,
      senderRole: ticketMessages.senderRole,
      message: ticketMessages.message,
      attachments: ticketMessages.attachments,
      isInternalNote: ticketMessages.isInternalNote,
      createdAt: ticketMessages.createdAt,
      updatedAt: ticketMessages.updatedAt,
      senderName: sql<string>`case when ${ticketMessages.senderId} = ${userId} then 'You' when ${ticketMessages.senderRole} = 'admin' then 'Support Team' else coalesce(${senderUser.username}, 'Support Agent') end`,
    })
    .from(ticketMessages)
    .leftJoin(senderUser, eq(ticketMessages.senderId, senderUser.id))
    .where(
      and(
        eq(ticketMessages.ticketId, ticketId),
        eq(ticketMessages.isInternalNote, false)
      )
    )
    .orderBy(asc(ticketMessages.createdAt));

  return { ticket, messages: rawMessages };
}

export interface PaginatedTicketsResult {
  tickets: Ticket[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

/**
 * Fetch tickets with pagination, search, and status/priority filters
 */
export async function getTicketsPaginated(
  options: Partial<TicketsQueryInput> & { userId?: string } = {}
): Promise<PaginatedTicketsResult> {
  const page = Math.max(1, options.page || 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize || 20));
  const offset = (page - 1) * pageSize;

  const conditions = [];

  if (options.userId) {
    conditions.push(eq(tickets.userId, options.userId));
  }
  if (options.status) {
    conditions.push(eq(tickets.status, options.status));
  }
  if (options.priority) {
    conditions.push(eq(tickets.priority, options.priority));
  }
  if (options.category) {
    conditions.push(eq(tickets.category, options.category as TicketCategory));
  }
  if (options.assignedTo) {
    conditions.push(eq(tickets.assignedTo, options.assignedTo));
  }
  if (options.search && options.search.trim()) {
    const q = `%${options.search.trim()}%`;
    conditions.push(
      or(ilike(tickets.subject, q), ilike(tickets.ticketNumber, q))
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // Get total count
  const [totalRow] = await db
    .select({ count: count() })
    .from(tickets)
    .where(whereClause);

  const total = totalRow ? Number(totalRow.count) : 0;
  const totalPages = Math.ceil(total / pageSize);

  // Fetch paginated records
  const resultTickets = await db
    .select()
    .from(tickets)
    .where(whereClause)
    .orderBy(desc(tickets.createdAt))
    .limit(pageSize)
    .offset(offset);

  return {
    tickets: resultTickets,
    pagination: {
      total,
      page,
      pageSize,
      totalPages,
    },
  };
}

/**
 * Update ticket lifecycle status and handle resolution timestamps
 */
export async function updateTicketStatus(
  ticketId: string,
  status: TicketStatus,
  options?: {
    resolutionNotes?: string;
    userId?: string;
    assignedTo?: string | null;
  }
): Promise<Ticket | null> {
  const conditions = [eq(tickets.id, ticketId)];
  if (options?.userId) {
    conditions.push(eq(tickets.userId, options.userId));
  }

  const updateData: Partial<NewTicket> = {
    status,
  };

  if (options?.resolutionNotes !== undefined) {
    updateData.resolutionNotes = options.resolutionNotes;
  }

  if (options?.assignedTo !== undefined) {
    updateData.assignedTo = options.assignedTo;
  }

  if (status === "resolved") {
    updateData.resolvedAt = new Date();
  } else if (status === "closed") {
    updateData.closedAt = new Date();
  } else if (status === "open" || status === "in_progress") {
    updateData.resolvedAt = null;
    updateData.closedAt = null;
  }

  const [updatedTicket] = await db
    .update(tickets)
    .set(updateData)
    .where(and(...conditions))
    .returning();

  return updatedTicket || null;
}

/**
 * Update general ticket details
 */
export async function updateTicket(
  ticketId: string,
  data: Partial<NewTicket>,
  userId?: string
): Promise<Ticket | null> {
  const conditions = [eq(tickets.id, ticketId)];
  if (userId) {
    conditions.push(eq(tickets.userId, userId));
  }

  const [updated] = await db
    .update(tickets)
    .set(data)
    .where(and(...conditions))
    .returning();

  return updated || null;
}

/**
 * Delete a support ticket
 */
export async function deleteTicket(
  ticketId: string,
  userId?: string
): Promise<boolean> {
  const conditions = [eq(tickets.id, ticketId)];
  if (userId) {
    conditions.push(eq(tickets.userId, userId));
  }

  const deleted = await db
    .delete(tickets)
    .where(and(...conditions))
    .returning({ id: tickets.id });

  return deleted.length > 0;
}

/**
 * Add a response/comment to a ticket conversation thread
 */
export async function addTicketMessage(
  data: NewTicketMessage
): Promise<TicketMessage> {
  const [message] = await db
    .insert(ticketMessages)
    .values(data)
    .returning();

  // Touch the ticket's updatedAt timestamp
  await db
    .update(tickets)
    .set({ updatedAt: new Date() })
    .where(eq(tickets.id, data.ticketId));

  return message;
}

/**
 * Retrieve all conversation messages for a ticket
 */
export async function getTicketMessages(
  ticketId: string,
  options?: { includeInternalNotes?: boolean }
): Promise<TicketMessage[]> {
  const conditions = [eq(ticketMessages.ticketId, ticketId)];

  if (!options?.includeInternalNotes) {
    conditions.push(eq(ticketMessages.isInternalNote, false));
  }

  return db
    .select()
    .from(ticketMessages)
    .where(and(...conditions))
    .orderBy(asc(ticketMessages.createdAt));
}

/**
 * Fetch summary metrics for tickets (total, open, in_progress, resolved, closed)
 */
export async function getTicketMetrics(userId?: string): Promise<{
  total: number;
  open: number;
  inProgress: number;
  resolved: number;
  closed: number;
}> {
  const conditions = userId ? [eq(tickets.userId, userId)] : [];
  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const rows = await db
    .select({
      status: tickets.status,
      count: count(),
    })
    .from(tickets)
    .where(whereClause)
    .groupBy(tickets.status);

  const metrics = {
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    closed: 0,
  };

  for (const row of rows) {
    const rowCount = Number(row.count);
    metrics.total += rowCount;
    if (row.status === "open") metrics.open = rowCount;
    else if (row.status === "in_progress") metrics.inProgress = rowCount;
    else if (row.status === "resolved") metrics.resolved = rowCount;
    else if (row.status === "closed") metrics.closed = rowCount;
  }

  return metrics;
}

/* ========================================================================= */
/* Super Admin Support Ticket Queries & Management Operations                */
/* ========================================================================= */

export interface AdminTicketDetails extends Ticket {
  requesterName: string;
  requesterEmail: string;
  requesterPhone: string | null;
  requesterRole: string;
  assigneeName: string | null;
  assigneeEmail: string | null;
  messageCount: number;
}

export interface AdminTicketMessageDetails extends TicketMessage {
  senderName: string;
  senderEmail: string;
}

export interface AdminTicketsResult {
  tickets: AdminTicketDetails[];
  pagination: {
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
  metrics: {
    total: number;
    open: number;
    inProgress: number;
    resolved: number;
    closed: number;
  };
}

/**
 * Fetch all tickets for Super Admin with requester & assignee details
 */
export async function getAdminTickets(
  options: Partial<TicketsQueryInput> & {
    assignedFilter?: "all" | "unassigned" | string;
  } = {}
): Promise<AdminTicketsResult> {
  const page = Math.max(1, options.page || 1);
  const pageSize = Math.min(100, Math.max(1, options.pageSize || 20));
  const offset = (page - 1) * pageSize;

  const requesterUser = alias(users, "requester_user");
  const assigneeUser = alias(users, "assignee_user");

  const conditions = [];

  if (options.status) {
    conditions.push(eq(tickets.status, options.status));
  }
  if (options.priority) {
    conditions.push(eq(tickets.priority, options.priority));
  }
  if (options.category) {
    conditions.push(eq(tickets.category, options.category as TicketCategory));
  }

  if (options.assignedFilter === "unassigned") {
    conditions.push(sql`${tickets.assignedTo} IS NULL`);
  } else if (options.assignedFilter && options.assignedFilter !== "all") {
    conditions.push(eq(tickets.assignedTo, options.assignedFilter));
  } else if (options.assignedTo) {
    conditions.push(eq(tickets.assignedTo, options.assignedTo));
  }

  if (options.search && options.search.trim()) {
    const q = `%${options.search.trim()}%`;
    conditions.push(
      or(
        ilike(tickets.ticketNumber, q),
        ilike(tickets.subject, q),
        ilike(tickets.description, q),
        ilike(tickets.tag, q),
        ilike(requesterUser.username, q),
        ilike(requesterUser.email, q),
        ilike(requesterUser.phoneNumber, q)
      )
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  // 1. Total matching count
  const [totalCountRow] = await db
    .select({ count: count() })
    .from(tickets)
    .leftJoin(requesterUser, eq(tickets.userId, requesterUser.id))
    .where(whereClause);

  const total = totalCountRow ? Number(totalCountRow.count) : 0;
  const totalPages = Math.ceil(total / pageSize);

  // 2. Fetch paginated ticket rows joined with users
  const rows = await db
    .select({
      id: tickets.id,
      ticketNumber: tickets.ticketNumber,
      userId: tickets.userId,
      subject: tickets.subject,
      description: tickets.description,
      category: tickets.category,
      priority: tickets.priority,
      status: tickets.status,
      tag: tickets.tag,
      assignedTo: tickets.assignedTo,
      attachments: tickets.attachments,
      metadata: tickets.metadata,
      resolutionNotes: tickets.resolutionNotes,
      resolvedAt: tickets.resolvedAt,
      closedAt: tickets.closedAt,
      createdAt: tickets.createdAt,
      updatedAt: tickets.updatedAt,
      requesterName: sql<string>`coalesce(${requesterUser.username}, 'Unknown User')`,
      requesterEmail: sql<string>`coalesce(${requesterUser.email}, '')`,
      requesterPhone: requesterUser.phoneNumber,
      requesterRole: sql<string>`coalesce(${requesterUser.role}, 'user')`,
      assigneeName: assigneeUser.username,
      assigneeEmail: assigneeUser.email,
    })
    .from(tickets)
    .leftJoin(requesterUser, eq(tickets.userId, requesterUser.id))
    .leftJoin(assigneeUser, eq(tickets.assignedTo, assigneeUser.id))
    .where(whereClause)
    .orderBy(desc(tickets.createdAt))
    .limit(pageSize)
    .offset(offset);

  // 3. Message counts for the fetched tickets
  const ticketIds = rows.map((r) => r.id);
  let messageCountMap: Record<string, number> = {};

  if (ticketIds.length > 0) {
    const messageCountRows = await db
      .select({
        ticketId: ticketMessages.ticketId,
        count: count(),
      })
      .from(ticketMessages)
      .where(sql`${ticketMessages.ticketId} IN ${ticketIds}`)
      .groupBy(ticketMessages.ticketId);

    for (const m of messageCountRows) {
      messageCountMap[m.ticketId] = Number(m.count);
    }
  }

  const enrichedTickets: AdminTicketDetails[] = rows.map((r) => ({
    ...r,
    messageCount: messageCountMap[r.id] || 0,
  }));

  // 4. Overall metrics for admin overview
  const metrics = await getTicketMetrics();

  return {
    tickets: enrichedTickets,
    pagination: {
      total,
      page,
      pageSize,
      totalPages,
    },
    metrics,
  };
}

/**
 * Fetch a single ticket with full user details and message history
 */
export async function getAdminTicketDetail(ticketId: string): Promise<{
  ticket: AdminTicketDetails | null;
  messages: AdminTicketMessageDetails[];
}> {
  const requesterUser = alias(users, "requester_user");
  const assigneeUser = alias(users, "assignee_user");

  const [ticketRow] = await db
    .select({
      id: tickets.id,
      ticketNumber: tickets.ticketNumber,
      userId: tickets.userId,
      subject: tickets.subject,
      description: tickets.description,
      category: tickets.category,
      priority: tickets.priority,
      status: tickets.status,
      tag: tickets.tag,
      assignedTo: tickets.assignedTo,
      attachments: tickets.attachments,
      metadata: tickets.metadata,
      resolutionNotes: tickets.resolutionNotes,
      resolvedAt: tickets.resolvedAt,
      closedAt: tickets.closedAt,
      createdAt: tickets.createdAt,
      updatedAt: tickets.updatedAt,
      requesterName: sql<string>`coalesce(${requesterUser.username}, 'Unknown User')`,
      requesterEmail: sql<string>`coalesce(${requesterUser.email}, '')`,
      requesterPhone: requesterUser.phoneNumber,
      requesterRole: sql<string>`coalesce(${requesterUser.role}, 'user')`,
      assigneeName: assigneeUser.username,
      assigneeEmail: assigneeUser.email,
    })
    .from(tickets)
    .leftJoin(requesterUser, eq(tickets.userId, requesterUser.id))
    .leftJoin(assigneeUser, eq(tickets.assignedTo, assigneeUser.id))
    .where(eq(tickets.id, ticketId))
    .limit(1);

  if (!ticketRow) {
    return { ticket: null, messages: [] };
  }

  const senderUser = alias(users, "sender_user");

  const rawMessages = await db
    .select({
      id: ticketMessages.id,
      ticketId: ticketMessages.ticketId,
      senderId: ticketMessages.senderId,
      senderRole: ticketMessages.senderRole,
      message: ticketMessages.message,
      attachments: ticketMessages.attachments,
      isInternalNote: ticketMessages.isInternalNote,
      createdAt: ticketMessages.createdAt,
      updatedAt: ticketMessages.updatedAt,
      senderName: sql<string>`coalesce(${senderUser.username}, 'Support Staff')`,
      senderEmail: sql<string>`coalesce(${senderUser.email}, '')`,
    })
    .from(ticketMessages)
    .leftJoin(senderUser, eq(ticketMessages.senderId, senderUser.id))
    .where(eq(ticketMessages.ticketId, ticketId))
    .orderBy(asc(ticketMessages.createdAt));

  return {
    ticket: {
      ...ticketRow,
      messageCount: rawMessages.length,
    },
    messages: rawMessages,
  };
}

/**
 * Super Admin update operation on ticket (status, priority, assignment, notes)
 */
export async function adminUpdateTicket(
  ticketId: string,
  updates: {
    status?: TicketStatus;
    priority?: TicketPriority;
    assignedTo?: string | null;
    resolutionNotes?: string;
  }
): Promise<Ticket | null> {
  const patchData: Partial<NewTicket> = {};

  if (updates.status !== undefined) {
    patchData.status = updates.status;
    if (updates.status === "resolved") {
      patchData.resolvedAt = new Date();
    } else if (updates.status === "closed") {
      patchData.closedAt = new Date();
    } else if (updates.status === "open" || updates.status === "in_progress") {
      patchData.resolvedAt = null;
      patchData.closedAt = null;
    }
  }

  if (updates.priority !== undefined) {
    patchData.priority = updates.priority;
  }

  if (updates.assignedTo !== undefined) {
    patchData.assignedTo = updates.assignedTo;
  }

  if (updates.resolutionNotes !== undefined) {
    patchData.resolutionNotes = updates.resolutionNotes;
  }

  const [updated] = await db
    .update(tickets)
    .set(patchData)
    .where(eq(tickets.id, ticketId))
    .returning();

  return updated || null;
}
