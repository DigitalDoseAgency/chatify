import { and, eq, desc } from "drizzle-orm";
import { db } from "../index";
import { metaAds, type MetaAd, type NewMetaAd } from "../schema";

/**
 * Fetch all Meta Ads for a specific tenant/user
 */
export async function getMetaAdsByUserId(userId: string): Promise<MetaAd[]> {
  return await db
    .select()
    .from(metaAds)
    .where(eq(metaAds.userId, userId))
    .orderBy(desc(metaAds.createdAt));
}

/**
 * Fetch a single Meta Ad by its internal primary UUID
 */
export async function getMetaAdById(
  id: string,
  userId: string
): Promise<MetaAd | undefined> {
  const [ad] = await db
    .select()
    .from(metaAds)
    .where(and(eq(metaAds.id, id), eq(metaAds.userId, userId)))
    .limit(1);
  return ad;
}

/**
 * Fetch a single Meta Ad by its Meta Ad ID
 */
export async function getMetaAdByMetaAdId(
  metaAdId: string
): Promise<MetaAd | undefined> {
  const [ad] = await db
    .select()
    .from(metaAds)
    .where(eq(metaAds.metaAdId, metaAdId))
    .limit(1);
  return ad;
}

/**
 * Create a new Meta Ad record in database
 */
export async function createMetaAd(data: NewMetaAd): Promise<MetaAd> {
  const [created] = await db.insert(metaAds).values(data).returning();
  return created;
}

/**
 * Update the delivery status of a Meta Ad ('ACTIVE' | 'PAUSED' | 'ARCHIVED')
 */
export async function updateMetaAdStatus(
  id: string,
  userId: string,
  status: "ACTIVE" | "PAUSED" | "ARCHIVED"
): Promise<MetaAd | undefined> {
  const [updated] = await db
    .update(metaAds)
    .set({
      status,
      updatedAt: new Date(),
    })
    .where(and(eq(metaAds.id, id), eq(metaAds.userId, userId)))
    .returning();
  return updated;
}

/**
 * Update cached telemetry insights for an ad
 */
export async function updateMetaAdInsights(
  id: string,
  insights: NonNullable<MetaAd["cachedInsights"]>
): Promise<MetaAd | undefined> {
  const [updated] = await db
    .update(metaAds)
    .set({
      cachedInsights: insights,
      updatedAt: new Date(),
    })
    .where(eq(metaAds.id, id))
    .returning();
  return updated;
}

/**
 * Upsert a Meta Ad record by metaAdId
 */
export async function upsertMetaAd(data: NewMetaAd): Promise<MetaAd> {
  const existing = await getMetaAdByMetaAdId(data.metaAdId);
  if (existing) {
    const [updated] = await db
      .update(metaAds)
      .set({
        name: data.name,
        metaCampaignId: data.metaCampaignId,
        metaAdSetId: data.metaAdSetId,
        metaCreativeId: data.metaCreativeId,
        objective: data.objective,
        status: data.status,
        dailyBudget: data.dailyBudget !== undefined ? data.dailyBudget : existing.dailyBudget,
        currency: data.currency || existing.currency,
        headline: data.headline !== undefined ? data.headline : existing.headline,
        primaryText: data.primaryText !== undefined ? data.primaryText : existing.primaryText,
        mediaUrl: data.mediaUrl !== undefined ? data.mediaUrl : existing.mediaUrl,
        mediaType: data.mediaType || existing.mediaType,
        imageHash: data.imageHash !== undefined ? data.imageHash : existing.imageHash,
        welcomeMessageType: data.welcomeMessageType || existing.welcomeMessageType,
        welcomeMessageData: data.welcomeMessageData !== undefined ? data.welcomeMessageData : existing.welcomeMessageData,
        cachedInsights: data.cachedInsights !== undefined ? data.cachedInsights : existing.cachedInsights,
        updatedAt: new Date(),
      })
      .where(eq(metaAds.id, existing.id))
      .returning();
    return updated;
  }

  const [inserted] = await db.insert(metaAds).values(data).returning();
  return inserted;
}

/**
 * Bulk upserts an array of Meta Ad records for a tenant
 */
export async function bulkUpsertMetaAds(
  userId: string,
  dataList: NewMetaAd[]
): Promise<{ inserted: number; updated: number; ads: MetaAd[] }> {
  if (!dataList || dataList.length === 0) {
    return { inserted: 0, updated: 0, ads: [] };
  }

  let insertedCount = 0;
  let updatedCount = 0;
  const resultAds: MetaAd[] = [];

  for (const item of dataList) {
    const existing = await getMetaAdByMetaAdId(item.metaAdId);
    if (existing) {
      const [updated] = await db
        .update(metaAds)
        .set({
          name: item.name,
          metaCampaignId: item.metaCampaignId,
          metaAdSetId: item.metaAdSetId,
          metaCreativeId: item.metaCreativeId,
          objective: item.objective,
          status: item.status,
          dailyBudget: item.dailyBudget !== undefined ? item.dailyBudget : existing.dailyBudget,
          currency: item.currency || existing.currency,
          headline: item.headline !== undefined ? item.headline : existing.headline,
          primaryText: item.primaryText !== undefined ? item.primaryText : existing.primaryText,
          mediaUrl: item.mediaUrl !== undefined ? item.mediaUrl : existing.mediaUrl,
          mediaType: item.mediaType || existing.mediaType,
          imageHash: item.imageHash !== undefined ? item.imageHash : existing.imageHash,
          welcomeMessageType: item.welcomeMessageType || existing.welcomeMessageType,
          welcomeMessageData: item.welcomeMessageData !== undefined ? item.welcomeMessageData : existing.welcomeMessageData,
          cachedInsights: item.cachedInsights !== undefined ? item.cachedInsights : existing.cachedInsights,
          updatedAt: new Date(),
        })
        .where(eq(metaAds.id, existing.id))
        .returning();
      if (updated) {
        updatedCount++;
        resultAds.push(updated);
      }
    } else {
      const [inserted] = await db.insert(metaAds).values(item).returning();
      if (inserted) {
        insertedCount++;
        resultAds.push(inserted);
      }
    }
  }

  return { inserted: insertedCount, updated: updatedCount, ads: resultAds };
}

