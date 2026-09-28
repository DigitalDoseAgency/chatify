import { eq, and, desc, sql, gte, inArray } from "drizzle-orm";
import { db } from "../index";
import { campaigns, campaignMessages, type Campaign } from "../schema";

export interface DayEngagementData {
  date: string; // ISO date string "YYYY-MM-DD"
  dayName: string; // e.g. "Mon", "Tue"
  label: string; // e.g. "Sep 15"
  sent: number;
  delivered: number;
  read: number;
  failed: number;
  engagementRate: number; // percentage of read / delivered
}

export interface DashboardCampaignSummary {
  id: string;
  name: string;
  status: Campaign["status"];
  category?: string[] | Record<string, unknown> | null;
  dailyLimit: number;
  totalRecipients: number;
  sentCount: number;
  deliveredCount: number;
  readCount: number;
  failedCount: number;
  deliveryRate: number;
  readRate: number;
  createdAt: Date;
  scheduledAt: Date | null;
}

export interface UserDashboardData {
  campaignMetrics: {
    total: number;
    active: number;
    completed: number;
    pending: number;
    inactive: number;
    failed: number;
  };
  messageMetrics: {
    totalDispatched: number;
    sent: number;
    delivered: number;
    read: number;
    failed: number;
    pending: number;
    optedOut: number;
    deliveryRate: number; // (delivered + read) / sent * 100
    readRate: number; // read / (delivered + read) * 100
    failureRate: number; // failed / total * 100
  };
  past7Days: DayEngagementData[];
  recentCampaigns: DashboardCampaignSummary[];
}

/**
 * Fetch comprehensive dashboard metrics for a logged-in business user
 */
export async function getUserDashboardData(userId: string): Promise<UserDashboardData> {
  // 1. Fetch user's campaigns
  const userCampaigns = await db
    .select({
      id: campaigns.id,
      name: campaigns.name,
      status: campaigns.status,
      category: campaigns.category,
      dailyLimit: campaigns.dailyLimit,
      scheduledAt: campaigns.scheduledAt,
      createdAt: campaigns.createdAt,
    })
    .from(campaigns)
    .where(eq(campaigns.userId, userId))
    .orderBy(desc(campaigns.createdAt));

  // Initialize campaign status counters
  const campaignMetrics = {
    total: userCampaigns.length,
    active: 0,
    completed: 0,
    pending: 0,
    inactive: 0,
    failed: 0,
  };

  for (const c of userCampaigns) {
    if (c.status === "active") campaignMetrics.active++;
    else if (c.status === "completed") campaignMetrics.completed++;
    else if (c.status === "pending") campaignMetrics.pending++;
    else if (c.status === "inactive") campaignMetrics.inactive++;
    else if (c.status === "failed") campaignMetrics.failed++;
  }

  // 2. Message status aggregation across all user campaigns
  const messageStats = await db
    .select({
      status: campaignMessages.status,
      count: sql<number>`count(*)::int`,
    })
    .from(campaignMessages)
    .innerJoin(campaigns, eq(campaignMessages.campaignId, campaigns.id))
    .where(eq(campaigns.userId, userId))
    .groupBy(campaignMessages.status);

  let rawSent = 0;
  let rawDelivered = 0;
  let rawRead = 0;
  let rawFailed = 0;
  let rawPending = 0;
  let rawOptedOut = 0;

  for (const row of messageStats) {
    const c = Number(row.count) || 0;
    if (row.status === "sent") rawSent += c;
    else if (row.status === "delivered") rawDelivered += c;
    else if (row.status === "read") rawRead += c;
    else if (row.status === "failed") rawFailed += c;
    else if (row.status === "opted_out") rawOptedOut += c;
    else if (
      row.status === "pending" ||
      row.status === "processing" ||
      row.status === "retrying"
    ) {
      rawPending += c;
    }
  }

  // Total attempted / dispatched out of queue
  const totalOutbound = rawSent + rawDelivered + rawRead + rawFailed;
  const totalDispatched = totalOutbound + rawPending + rawOptedOut;

  // Real delivered reaches phone: either explicitly "delivered" or already "read"
  const reachedHandset = rawDelivered + rawRead;
  const deliveryDenominator = rawSent + reachedHandset + rawFailed;

  const deliveryRate =
    deliveryDenominator > 0
      ? Math.min(100, Math.round((reachedHandset / deliveryDenominator) * 1000) / 10)
      : 0;

  const readRate =
    reachedHandset > 0
      ? Math.min(100, Math.round((rawRead / reachedHandset) * 1000) / 10)
      : 0;

  const failureRate =
    deliveryDenominator > 0
      ? Math.min(100, Math.round((rawFailed / deliveryDenominator) * 1000) / 10)
      : 0;

  const messageMetrics = {
    totalDispatched,
    sent: rawSent,
    delivered: rawDelivered,
    read: rawRead,
    failed: rawFailed,
    pending: rawPending,
    optedOut: rawOptedOut,
    deliveryRate,
    readRate,
    failureRate,
  };

  // 3. Past 7 Days Daily Breakdown
  const now = new Date();
  const past7Days: DayEngagementData[] = [];
  const dayMaps = new Map<string, { sent: number; delivered: number; read: number; failed: number }>();

  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(d.getDate() - i);
    const isoDate = d.toISOString().split("T")[0]; // YYYY-MM-DD
    const dayName = d.toLocaleDateString("en-US", { weekday: "short" });
    const label = d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

    past7Days.push({
      date: isoDate,
      dayName,
      label,
      sent: 0,
      delivered: 0,
      read: 0,
      failed: 0,
      engagementRate: 0,
    });
    dayMaps.set(isoDate, { sent: 0, delivered: 0, read: 0, failed: 0 });
  }

  const sevenDaysAgoDate = new Date(now);
  sevenDaysAgoDate.setDate(sevenDaysAgoDate.getDate() - 7);
  sevenDaysAgoDate.setHours(0, 0, 0, 0);
  const sevenDaysAgoIso = sevenDaysAgoDate.toISOString();

  if (userCampaigns.length > 0) {
    try {
      const dailyRows = await db
        .select({
          day: sql<string>`to_char(date_trunc('day', coalesce(${campaignMessages.sentAt}, ${campaignMessages.createdAt})), 'YYYY-MM-DD')`,
          status: campaignMessages.status,
          count: sql<number>`count(*)::int`,
        })
        .from(campaignMessages)
        .innerJoin(campaigns, eq(campaignMessages.campaignId, campaigns.id))
        .where(
          sql`${campaigns.userId} = ${userId} and coalesce(${campaignMessages.sentAt}, ${campaignMessages.createdAt}) >= ${sevenDaysAgoIso}::timestamptz`
        )
        .groupBy(
          sql`to_char(date_trunc('day', coalesce(${campaignMessages.sentAt}, ${campaignMessages.createdAt})), 'YYYY-MM-DD')`,
          campaignMessages.status
        );

      for (const row of dailyRows) {
        if (!row.day) continue;
        const bucket = dayMaps.get(row.day);
        if (bucket) {
          const c = Number(row.count) || 0;
          if (row.status === "sent") bucket.sent += c;
          else if (row.status === "delivered") bucket.delivered += c;
          else if (row.status === "read") bucket.read += c;
          else if (row.status === "failed") bucket.failed += c;
        }
      }
    } catch (e) {
      console.warn("[getUserDashboardData] Daily trend query note:", e);
    }
  }

  // Populate day stats into the past7Days array
  for (const dayItem of past7Days) {
    const bucket = dayMaps.get(dayItem.date);
    if (bucket) {
      const reached = bucket.delivered + bucket.read;
      const totalSentOnDay = bucket.sent + reached + bucket.failed;
      dayItem.sent = totalSentOnDay;
      dayItem.delivered = reached;
      dayItem.read = bucket.read;
      dayItem.failed = bucket.failed;
      dayItem.engagementRate =
        reached > 0
          ? Math.min(100, Math.round((bucket.read / reached) * 100))
          : 0;
    }
  }

  // 4. Recent Campaigns with aggregated stats (limit to top 8)
  const recentCampaignsList = userCampaigns.slice(0, 8);
  const recentCampaigns: DashboardCampaignSummary[] = [];

  if (recentCampaignsList.length > 0) {
    // Fetch stats for these recent campaigns
    const recentCampaignIds = recentCampaignsList.map((c) => c.id);

    try {
      const statsByCampaign = await db
        .select({
          campaignId: campaignMessages.campaignId,
          status: campaignMessages.status,
          count: sql<number>`count(*)::int`,
        })
        .from(campaignMessages)
        .where(inArray(campaignMessages.campaignId, recentCampaignIds))
        .groupBy(campaignMessages.campaignId, campaignMessages.status);

      const campaignStatsMap = new Map<
        string,
        { total: number; sent: number; delivered: number; read: number; failed: number }
      >();

      for (const row of statsByCampaign) {
        if (!row.campaignId) continue;
        let s = campaignStatsMap.get(row.campaignId);
        if (!s) {
          s = { total: 0, sent: 0, delivered: 0, read: 0, failed: 0 };
          campaignStatsMap.set(row.campaignId, s);
        }
        const c = Number(row.count) || 0;
        s.total += c;
        if (row.status === "sent") s.sent += c;
        else if (row.status === "delivered") s.delivered += c;
        else if (row.status === "read") s.read += c;
        else if (row.status === "failed") s.failed += c;
      }

      for (const camp of recentCampaignsList) {
        const s = campaignStatsMap.get(camp.id) || {
          total: 0,
          sent: 0,
          delivered: 0,
          read: 0,
          failed: 0,
        };

        const deliveredHandset = s.delivered + s.read;
        const totalSentAttempt = s.sent + deliveredHandset + s.failed;
        const campDeliveryRate =
          totalSentAttempt > 0
            ? Math.round((deliveredHandset / totalSentAttempt) * 100)
            : 0;
        const campReadRate =
          deliveredHandset > 0 ? Math.round((s.read / deliveredHandset) * 100) : 0;

        recentCampaigns.push({
          id: camp.id,
          name: camp.name,
          status: camp.status,
          category: camp.category,
          dailyLimit: camp.dailyLimit ?? 250,
          totalRecipients: s.total,
          sentCount: s.sent,
          deliveredCount: s.delivered,
          readCount: s.read,
          failedCount: s.failed,
          deliveryRate: campDeliveryRate,
          readRate: campReadRate,
          createdAt: camp.createdAt,
          scheduledAt: camp.scheduledAt,
        });
      }
    } catch (err) {
      console.warn("[getUserDashboardData] Recent campaign stats error:", err);
      // Fallback without stats if error
      for (const camp of recentCampaignsList) {
        recentCampaigns.push({
          id: camp.id,
          name: camp.name,
          status: camp.status,
          category: camp.category,
          dailyLimit: camp.dailyLimit ?? 250,
          totalRecipients: 0,
          sentCount: 0,
          deliveredCount: 0,
          readCount: 0,
          failedCount: 0,
          deliveryRate: 0,
          readRate: 0,
          createdAt: camp.createdAt,
          scheduledAt: camp.scheduledAt,
        });
      }
    }
  }

  return {
    campaignMetrics,
    messageMetrics,
    past7Days,
    recentCampaigns,
  };
}
