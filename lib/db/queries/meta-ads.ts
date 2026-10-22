import { and, eq, desc, notInArray } from "drizzle-orm";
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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Fetch a single Meta Ad by its internal primary UUID, Meta Ad ID, or Meta Campaign ID
 */
export async function getMetaAdById(
  id: string,
  userId: string
): Promise<MetaAd | undefined> {
  if (!id || !userId) return undefined;

  // 1. If valid UUID, query by primary key id
  if (UUID_REGEX.test(id)) {
    const [ad] = await db
      .select()
      .from(metaAds)
      .where(and(eq(metaAds.id, id), eq(metaAds.userId, userId)))
      .limit(1);
    if (ad) return ad;
  }

  // 2. Fallback: match by metaAdId
  const [adByMetaId] = await db
    .select()
    .from(metaAds)
    .where(and(eq(metaAds.metaAdId, id), eq(metaAds.userId, userId)))
    .limit(1);
  if (adByMetaId) return adByMetaId;

  // 3. Fallback: match by metaCampaignId
  const [adByCampaignId] = await db
    .select()
    .from(metaAds)
    .where(and(eq(metaAds.metaCampaignId, id), eq(metaAds.userId, userId)))
    .limit(1);
  return adByCampaignId;
}

/**
 * Fetch a single Meta Ad by its Meta Ad ID
 */
export async function getMetaAdByMetaAdId(
  metaAdId: string
): Promise<MetaAd | undefined> {
  if (!metaAdId) return undefined;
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
  if (!id || !userId) return undefined;

  // 1. If valid UUID, update directly
  if (UUID_REGEX.test(id)) {
    const [updated] = await db
      .update(metaAds)
      .set({
        status,
        updatedAt: new Date(),
      })
      .where(and(eq(metaAds.id, id), eq(metaAds.userId, userId)))
      .returning();
    if (updated) return updated;
  }

  // 2. Fallback: resolve record by metaAdId or metaCampaignId first
  const existing = await getMetaAdById(id, userId);
  if (existing) {
    const [updated] = await db
      .update(metaAds)
      .set({
        status,
        updatedAt: new Date(),
      })
      .where(and(eq(metaAds.id, existing.id), eq(metaAds.userId, userId)))
      .returning();
    return updated;
  }

  return undefined;
}

/**
 * Updates status of all ads belonging to a Meta Campaign
 */
export async function updateMetaCampaignStatus(
  campaignId: string,
  userId: string,
  status: "ACTIVE" | "PAUSED" | "ARCHIVED"
): Promise<MetaAd[]> {
  if (!campaignId || !userId) return [];
  return await db
    .update(metaAds)
    .set({
      status,
      updatedAt: new Date(),
    })
    .where(and(eq(metaAds.metaCampaignId, campaignId), eq(metaAds.userId, userId)))
    .returning();
}

/**
 * Update cached telemetry insights for an ad
 */
export async function updateMetaAdInsights(
  id: string,
  insights: NonNullable<MetaAd["cachedInsights"]>
): Promise<MetaAd | undefined> {
  if (!id) return undefined;

  if (UUID_REGEX.test(id)) {
    const [updated] = await db
      .update(metaAds)
      .set({
        cachedInsights: insights,
        updatedAt: new Date(),
      })
      .where(eq(metaAds.id, id))
      .returning();
    if (updated) return updated;
  }

  const [existing] = await db
    .select()
    .from(metaAds)
    .where(eq(metaAds.metaAdId, id))
    .limit(1);

  if (existing) {
    const [updated] = await db
      .update(metaAds)
      .set({
        cachedInsights: insights,
        updatedAt: new Date(),
      })
      .where(eq(metaAds.id, existing.id))
      .returning();
    return updated;
  }

  return undefined;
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

/**
 * Prunes/deletes local Meta Ad records for a user that are not present in activeMetaAdIds.
 * If activeMetaAdIds is empty, it removes all ads for that user.
 */
export async function pruneMetaAdsNotInList(
  userId: string,
  activeMetaAdIds: string[]
): Promise<number> {
  const sanitizedIds = (activeMetaAdIds || []).filter(Boolean);

  if (sanitizedIds.length === 0) {
    const deleted = await db
      .delete(metaAds)
      .where(eq(metaAds.userId, userId))
      .returning({ id: metaAds.id });
    return deleted.length;
  }

  const deleted = await db
    .delete(metaAds)
    .where(
      and(
        eq(metaAds.userId, userId),
        notInArray(metaAds.metaAdId, sanitizedIds)
      )
    )
    .returning({ id: metaAds.id });

  return deleted.length;
}

/**
 * Deletes a single Meta Ad record for a user by its UUID or Meta Ad ID
 */
export async function deleteMetaAdById(
  id: string,
  userId: string
): Promise<boolean> {
  if (!id || !userId) return false;

  if (UUID_REGEX.test(id)) {
    const deleted = await db
      .delete(metaAds)
      .where(and(eq(metaAds.id, id), eq(metaAds.userId, userId)))
      .returning({ id: metaAds.id });
    if (deleted.length > 0) return true;
  }

  const deletedByMetaId = await db
    .delete(metaAds)
    .where(and(eq(metaAds.metaAdId, id), eq(metaAds.userId, userId)))
    .returning({ id: metaAds.id });

  return deletedByMetaId.length > 0;
}

/**
 * Deletes all Meta Ad records belonging to a campaign ID for a user
 */
export async function deleteMetaCampaignAds(
  campaignId: string,
  userId: string
): Promise<number> {
  if (!campaignId || !userId) return 0;

  const deleted = await db
    .delete(metaAds)
    .where(
      and(
        eq(metaAds.metaCampaignId, campaignId),
        eq(metaAds.userId, userId)
      )
    )
    .returning({ id: metaAds.id });

  return deleted.length;
}

/**
 * Updates editable fields on a Meta Ad record (name, headline, copy, budget, creative, greetings)
 */
export async function updateMetaAdDetails(
  id: string,
  userId: string,
  data: {
    name?: string;
    headline?: string;
    primaryText?: string;
    dailyBudget?: number;
    currency?: string;
    mediaUrl?: string;
    mediaType?: string;
    imageHash?: string;
    metaCreativeId?: string;
    welcomeMessageType?: string;
    welcomeMessageData?: Record<string, unknown>;
  }
): Promise<MetaAd | undefined> {
  if (!id || !userId) return undefined;

  const updatePayload: Record<string, any> = {
    updatedAt: new Date(),
  };

  if (data.name !== undefined) updatePayload.name = data.name;
  if (data.headline !== undefined) updatePayload.headline = data.headline;
  if (data.primaryText !== undefined) updatePayload.primaryText = data.primaryText;
  if (data.dailyBudget !== undefined) updatePayload.dailyBudget = data.dailyBudget;
  if (data.currency !== undefined) updatePayload.currency = data.currency;
  if (data.mediaUrl !== undefined) updatePayload.mediaUrl = data.mediaUrl;
  if (data.mediaType !== undefined) updatePayload.mediaType = data.mediaType;
  if (data.imageHash !== undefined) updatePayload.imageHash = data.imageHash;
  if (data.metaCreativeId !== undefined) updatePayload.metaCreativeId = data.metaCreativeId;
  if (data.welcomeMessageType !== undefined) updatePayload.welcomeMessageType = data.welcomeMessageType;
  if (data.welcomeMessageData !== undefined) updatePayload.welcomeMessageData = data.welcomeMessageData;

  // 1. Try by primary UUID
  if (UUID_REGEX.test(id)) {
    const [updated] = await db
      .update(metaAds)
      .set(updatePayload)
      .where(and(eq(metaAds.id, id), eq(metaAds.userId, userId)))
      .returning();
    if (updated) return updated;
  }

  // 2. Fallback: match by metaAdId or metaCampaignId
  const existing = await getMetaAdById(id, userId);
  if (existing) {
    const [updated] = await db
      .update(metaAds)
      .set(updatePayload)
      .where(and(eq(metaAds.id, existing.id), eq(metaAds.userId, userId)))
      .returning();
    return updated;
  }

  return undefined;
}

