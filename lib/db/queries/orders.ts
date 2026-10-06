import { db } from "../index";
import { whatsappOrders, NewWhatsAppOrder, WhatsAppOrder } from "../schema/orders";
import { eq, and, desc, sql, ilike, or } from "drizzle-orm";

/**
 * Insert a new incoming customer order record
 */
export async function createWhatsAppOrder(
  data: NewWhatsAppOrder
): Promise<WhatsAppOrder> {
  const [created] = await db
    .insert(whatsappOrders)
    .values(data)
    .returning();

  return created;
}

/**
 * Get an order by ID and tenant user ID
 */
export async function getOrderById(
  id: number,
  userId: string
): Promise<WhatsAppOrder | null> {
  const result = await db
    .select()
    .from(whatsappOrders)
    .where(and(eq(whatsappOrders.id, id), eq(whatsappOrders.userId, userId)))
    .limit(1);

  return result[0] || null;
}

/**
 * Get an order by wamid (idempotency check)
 */
export async function getOrderByWamid(
  wamid: string
): Promise<WhatsAppOrder | null> {
  const result = await db
    .select()
    .from(whatsappOrders)
    .where(eq(whatsappOrders.wamid, wamid))
    .limit(1);

  return result[0] || null;
}

/**
 * Get orders for a user tenant with optional search, status filtering, and pagination
 */
export async function getOrdersByUserId(
  userId: string,
  options?: {
    search?: string;
    status?: string;
    limit?: number;
    offset?: number;
  }
): Promise<{ orders: WhatsAppOrder[]; total: number }> {
  const limit = options?.limit ?? 20;
  const offset = options?.offset ?? 0;
  const conditions = [eq(whatsappOrders.userId, userId)];

  if (options?.status && options.status !== "all") {
    conditions.push(eq(whatsappOrders.status, options.status));
  }

  if (options?.search?.trim()) {
    const q = `%${options.search.trim()}%`;
    conditions.push(
      or(
        ilike(whatsappOrders.customerPhone, q),
        ilike(whatsappOrders.customerName, q),
        ilike(whatsappOrders.wamid, q),
        ilike(whatsappOrders.customerNote, q)
      )!
    );
  }

  const whereClause = and(...conditions);

  const [orders, countResult] = await Promise.all([
    db
      .select()
      .from(whatsappOrders)
      .where(whereClause)
      .orderBy(desc(whatsappOrders.createdAt))
      .limit(limit)
      .offset(offset),
    db
      .select({ count: sql<number>`count(*)::int` })
      .from(whatsappOrders)
      .where(whereClause),
  ]);

  return {
    orders,
    total: countResult[0]?.count || 0,
  };
}

/**
 * Update the status of an order
 */
export async function updateOrderStatus(
  id: number,
  userId: string,
  status: string
): Promise<WhatsAppOrder | null> {
  const [updated] = await db
    .update(whatsappOrders)
    .set({
      status,
      updatedAt: new Date(),
    })
    .where(and(eq(whatsappOrders.id, id), eq(whatsappOrders.userId, userId)))
    .returning();

  return updated || null;
}

/**
 * Get high-level KPI order metrics for dashboard
 */
export async function getOrderStats(userId: string): Promise<{
  totalOrders: number;
  pendingOrders: number;
  fulfilledOrders: number;
  cancelledOrders: number;
  totalRevenue: number;
}> {
  const stats = await db
    .select({
      totalOrders: sql<number>`count(*)::int`,
      pendingOrders: sql<number>`count(case when status = 'pending' then 1 end)::int`,
      fulfilledOrders: sql<number>`count(case when status = 'fulfilled' then 1 end)::int`,
      cancelledOrders: sql<number>`count(case when status = 'cancelled' then 1 end)::int`,
      totalRevenue: sql<string>`coalesce(sum(case when status != 'cancelled' then total_amount else 0 end), 0)::text`,
    })
    .from(whatsappOrders)
    .where(eq(whatsappOrders.userId, userId));

  const row = stats[0];
  return {
    totalOrders: row?.totalOrders || 0,
    pendingOrders: row?.pendingOrders || 0,
    fulfilledOrders: row?.fulfilledOrders || 0,
    cancelledOrders: row?.cancelledOrders || 0,
    totalRevenue: parseFloat(row?.totalRevenue || "0"),
  };
}
