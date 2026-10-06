import { db } from "../index";
import { catalogs, NewCatalog, Catalog } from "../schema/catalogs";
import { eq, and } from "drizzle-orm";

/**
 * Get all catalogs for a specific user tenant
 */
export async function getCatalogsByUserId(userId: string): Promise<Catalog[]> {
  return db.select().from(catalogs).where(eq(catalogs.userId, userId));
}

/**
 * Get a specific catalog by ID and user tenant
 */
export async function getCatalogById(
  id: string,
  userId: string
): Promise<Catalog | null> {
  const result = await db
    .select()
    .from(catalogs)
    .where(and(eq(catalogs.id, id), eq(catalogs.userId, userId)))
    .limit(1);

  return result[0] || null;
}

/**
 * Get the currently active WABA-linked catalog for a tenant
 */
export async function getActiveWabaCatalog(
  userId: string
): Promise<Catalog | null> {
  const result = await db
    .select()
    .from(catalogs)
    .where(and(eq(catalogs.userId, userId), eq(catalogs.isLinkedToWaba, true)))
    .limit(1);

  return result[0] || null;
}

/**
 * Upsert a catalog record (insert or update on conflict)
 */
export async function upsertCatalog(data: NewCatalog): Promise<Catalog> {
  const existing = await getCatalogById(data.id, data.userId);
  if (existing) {
    const updated = await db
      .update(catalogs)
      .set({
        name: data.name,
        businessId: data.businessId || existing.businessId,
        vertical: data.vertical || existing.vertical,
        productCount: data.productCount ?? existing.productCount,
        isLinkedToWaba: data.isLinkedToWaba ?? existing.isLinkedToWaba,
        wabaId: data.wabaId || existing.wabaId,
        updatedAt: new Date(),
      })
      .where(and(eq(catalogs.id, data.id), eq(catalogs.userId, data.userId)))
      .returning();
    return updated[0];
  }

  const inserted = await db.insert(catalogs).values(data).returning();
  return inserted[0];
}

/**
 * Mark a specific catalog as the active WABA-linked catalog, and clear any others
 */
export async function setWabaActiveCatalog(
  userId: string,
  catalogId: string,
  wabaId: string
): Promise<boolean> {
  // Clear any existing active link for this tenant
  await db
    .update(catalogs)
    .set({ isLinkedToWaba: false, updatedAt: new Date() })
    .where(eq(catalogs.userId, userId));

  // Mark selected catalog as linked
  await db
    .update(catalogs)
    .set({
      isLinkedToWaba: true,
      wabaId,
      updatedAt: new Date(),
    })
    .where(and(eq(catalogs.id, catalogId), eq(catalogs.userId, userId)));

  return true;
}

/**
 * Unlink a catalog from WABA
 */
export async function unlinkWabaCatalog(
  userId: string,
  catalogId: string
): Promise<boolean> {
  await db
    .update(catalogs)
    .set({
      isLinkedToWaba: false,
      updatedAt: new Date(),
    })
    .where(and(eq(catalogs.id, catalogId), eq(catalogs.userId, userId)));

  return true;
}
