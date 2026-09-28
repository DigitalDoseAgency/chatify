import { eq, and, desc } from "drizzle-orm";
import { db } from "../index";
import { medias, type Media, type NewMedia } from "../schema";

/**
 * Fetch all media records for a specific user
 */
export async function getMediasByUserId(userId: string): Promise<Media[]> {
  return db
    .select()
    .from(medias)
    .where(eq(medias.userId, userId))
    .orderBy(desc(medias.createdAt));
}

/**
 * Fetch a single media record by ID
 */
export async function getMediaById(id: string): Promise<Media | undefined> {
  const [media] = await db
    .select()
    .from(medias)
    .where(eq(medias.id, id))
    .limit(1);
  return media;
}

/**
 * Create a new media record
 */
export async function createMedia(data: NewMedia): Promise<Media> {
  const [newMedia] = await db.insert(medias).values(data).returning();
  return newMedia;
}

/**
 * Delete a media record by ID and user ID
 */
export async function deleteMedia(id: string, userId: string): Promise<boolean> {
  const deleted = await db
    .delete(medias)
    .where(and(eq(medias.id, id), eq(medias.userId, userId)))
    .returning();
  return deleted.length > 0;
}
