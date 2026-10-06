import { db } from "../index";
import {
  catalogProducts,
  CatalogProduct,
  NewCatalogProduct,
} from "../schema/catalog-products";
import { eq, and, or, ilike, sql } from "drizzle-orm";

export interface ProductFilters {
  search?: string;
  availability?: string;
  limit?: number;
  offset?: number;
}

/**
 * Fetch products for a catalog and tenant with optional search & filter
 */
export async function getProductsByCatalogId(
  catalogId: string,
  userId: string,
  filters?: ProductFilters
): Promise<CatalogProduct[]> {
  const conditions = [
    eq(catalogProducts.catalogId, catalogId),
    eq(catalogProducts.userId, userId),
  ];

  if (filters?.availability) {
    conditions.push(eq(catalogProducts.availability, filters.availability));
  }

  if (filters?.search && filters.search.trim()) {
    const term = `%${filters.search.trim()}%`;
    conditions.push(
      or(
        ilike(catalogProducts.name, term),
        ilike(catalogProducts.retailerId, term),
        ilike(catalogProducts.brand, term)
      )!
    );
  }

  let query = db
    .select()
    .from(catalogProducts)
    .where(and(...conditions))
    .orderBy(catalogProducts.name);

  if (filters?.limit) {
    query = query.limit(filters.limit) as any;
  }
  if (filters?.offset) {
    query = query.offset(filters.offset) as any;
  }

  return query;
}

/**
 * Fetch a single product by ID and tenant
 */
export async function getProductById(
  id: string,
  userId: string
): Promise<CatalogProduct | null> {
  const result = await db
    .select()
    .from(catalogProducts)
    .where(and(eq(catalogProducts.id, id), eq(catalogProducts.userId, userId)))
    .limit(1);

  return result[0] || null;
}

/**
 * Upsert a batch of catalog products
 */
export async function upsertCatalogProductsBatch(
  productsList: NewCatalogProduct[]
): Promise<number> {
  if (productsList.length === 0) return 0;

  let count = 0;
  for (const item of productsList) {
    const existing = await getProductById(item.id, item.userId);
    if (existing) {
      await db
        .update(catalogProducts)
        .set({
          retailerId: item.retailerId,
          name: item.name,
          description: item.description,
          price: item.price,
          currency: item.currency,
          imageUrl: item.imageUrl,
          url: item.url,
          availability: item.availability,
          condition: item.condition,
          brand: item.brand,
          category: item.category,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(catalogProducts.id, item.id),
            eq(catalogProducts.userId, item.userId)
          )
        );
    } else {
      await db.insert(catalogProducts).values(item);
    }
    count++;
  }

  return count;
}

/**
 * Delete a product by ID and tenant
 */
export async function deleteProductById(
  id: string,
  userId: string
): Promise<boolean> {
  await db
    .delete(catalogProducts)
    .where(and(eq(catalogProducts.id, id), eq(catalogProducts.userId, userId)));
  return true;
}
