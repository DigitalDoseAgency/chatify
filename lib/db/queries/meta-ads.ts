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
