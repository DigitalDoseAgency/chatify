import { eq, and, desc, count } from "drizzle-orm";
import { db } from "../index";
import {
  campaigns,
  campaignMessages,
  type Campaign,
  type NewCampaign,
} from "../schema";

export interface AdminUserCampaign extends Campaign {
  stats: {
    total: number;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    pending: number;
    optedOut: number;
    deliveryRate: number;
    readRate: number;
  };
}

export type CampaignWithStats = AdminUserCampaign;

/**
 * Fetch all campaigns for a specific user ordered by creation date descending
 */
export async function getCampaignsByUserId(
  userId: string,
): Promise<Campaign[]> {
  return db
    .select()
    .from(campaigns)
    .where(eq(campaigns.userId, userId))
    .orderBy(desc(campaigns.createdAt));
}

/**
 * Fetch a single campaign by ID
 */
export async function getCampaignById(
  id: string,
): Promise<Campaign | undefined> {
  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.id, id))
    .limit(1);
  return campaign;
}

/**
 * Fetch a single campaign by ID scoped to a specific user
 */
export async function getCampaignByIdAndUser(
  id: string,
  userId: string,
): Promise<Campaign | undefined> {
  const [campaign] = await db
    .select()
    .from(campaigns)
    .where(and(eq(campaigns.id, id), eq(campaigns.userId, userId)))
    .limit(1);
  return campaign;
}

/**
 * Create a new campaign
 */
export async function createCampaign(data: NewCampaign): Promise<Campaign> {
  const [newCampaign] = await db.insert(campaigns).values(data).returning();
  return newCampaign;
}

/**
 * Update an existing campaign by ID
 */
export async function updateCampaign(
  id: string,
  data: Partial<Omit<NewCampaign, "id" | "userId" | "createdAt">>,
): Promise<Campaign | undefined> {
  const [updated] = await db
    .update(campaigns)
    .set({
      ...data,
      updatedAt: new Date(),
    })
    .where(eq(campaigns.id, id))
    .returning();
  return updated;
}

/**
 * Update campaign status
 */
export async function updateCampaignStatus(
  id: string,
  status: Campaign["status"],
): Promise<Campaign | undefined> {
  const [updated] = await db
    .update(campaigns)
    .set({
      status,
      updatedAt: new Date(),
    })
    .where(eq(campaigns.id, id))
    .returning();
  return updated;
}

/**
 * Delete a campaign by ID
 */
export async function deleteCampaign(id: string): Promise<boolean> {
  const deleted = await db
    .delete(campaigns)
    .where(eq(campaigns.id, id))
    .returning();
  return deleted.length > 0;
}

/**
 * Fetch all campaigns for a specific user with aggregated message metrics for Admin portal
 */
export async function getUserCampaignsWithStats(
  userId: string,
): Promise<AdminUserCampaign[]> {
  const userCampaigns = await db
    .select()
    .from(campaigns)
    .where(eq(campaigns.userId, userId))
    .orderBy(desc(campaigns.createdAt));

  if (userCampaigns.length === 0) {
    return [];
  }

  // Get message counts grouped by campaignId and status
  const messageStats = await db
    .select({
      campaignId: campaignMessages.campaignId,
      status: campaignMessages.status,
      count: count(campaignMessages.id),
    })
    .from(campaignMessages)
    .innerJoin(campaigns, eq(campaignMessages.campaignId, campaigns.id))
    .where(eq(campaigns.userId, userId))
    .groupBy(campaignMessages.campaignId, campaignMessages.status);

  // Group by campaignId
  const statsMap = new Map<
    string,
    {
      total: number;
      sent: number;
      delivered: number;
      read: number;
      failed: number;
      pending: number;
      optedOut: number;
    }
  >();

  for (const row of messageStats) {
    if (!row.campaignId) continue;
    let curr = statsMap.get(row.campaignId);
    if (!curr) {
      curr = {
        total: 0,
        sent: 0,
        delivered: 0,
        read: 0,
        failed: 0,
        pending: 0,
        optedOut: 0,
      };
      statsMap.set(row.campaignId, curr);
    }
    const c = Number(row.count) || 0;
    curr.total += c;
    if (row.status === "sent") curr.sent += c;
    else if (row.status === "delivered") curr.delivered += c;
    else if (row.status === "read") curr.read += c;
    else if (row.status === "failed") curr.failed += c;
    else if (row.status === "opted_out") curr.optedOut += c;
    else if (
      row.status === "pending" ||
      row.status === "processing" ||
      row.status === "retrying"
    ) {
      curr.pending += c;
    }
  }

  return userCampaigns.map((c) => {
    const s = statsMap.get(c.id) || {
      total: 0,
      sent: 0,
      delivered: 0,
      read: 0,
      failed: 0,
      pending: 0,
      optedOut: 0,
    };
    const deliveredCount = s.sent + s.delivered + s.read;
    const deliveryRate =
      s.total > 0 ? Math.round((deliveredCount / s.total) * 100) : 0;
    const readRate =
      deliveredCount > 0 ? Math.round((s.read / deliveredCount) * 100) : 0;

    return {
      ...c,
      stats: {
        ...s,
        deliveryRate,
        readRate,
      },
    };
  });
}

