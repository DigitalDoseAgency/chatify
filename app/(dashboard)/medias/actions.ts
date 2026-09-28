"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, getEffectiveUserId } from "@/lib/auth";
import {
  getMediasByUserId,
  createMedia,
  deleteMedia,
} from "@/lib/db/queries/medias";
import { type Media } from "@/lib/db/schema";
import { saveMediaFile, deleteMediaFile } from "@/lib/media-storage";

export interface ActionResponse<T = unknown> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}

/**
 * Fetch all media assets for current user
 */
export async function getMediasAction(): Promise<ActionResponse<Media[]>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const list = await getMediasByUserId(effectiveUserId);
    return { success: true, data: list };
  } catch (err) {
    console.error("getMediasAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load media assets.",
    };
  }
}

/**
 * Upload one or multiple media files:
 * 1. Stores files in safe location (/etc/whatsapp-portal/assets or safe persistent fallback)
 * 2. Saves media details in database table `medias`
 */
export async function uploadMediaAction(
  formData: FormData
): Promise<ActionResponse<Media[]>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const files = formData.getAll("files") as File[];

    if (!files || files.length === 0) {
      return { success: false, error: "No files provided for upload." };
    }

    const createdMedias: Media[] = [];

    for (const file of files) {
      if (!file.name) continue;

      const buffer = Buffer.from(await file.arrayBuffer());
      const ext = file.name.split(".").pop() || "bin";
      const cleanName = file.name
        .toLowerCase()
        .replace(/[^a-z0-9.]/g, "_")
        .slice(0, 40);
      const uniqueFilename = `${Date.now().toString(36)}_${cleanName}`;

      // 1. Store media file in safe persistent storage location
      await saveMediaFile(buffer, uniqueFilename);

      // 2. Store details of the media in the database table
      const newMedia = await createMedia({
        userId: effectiveUserId,
        filename: uniqueFilename,
        mimeType: file.type || `image/${ext}`,
        sizeInBytes: file.size,
      });

      createdMedias.push(newMedia);
    }

    revalidatePath("/medias");
    revalidatePath("/agent/media");
    revalidatePath("/agent/medias");
    return {
      success: true,
      data: createdMedias,
      message: `Successfully uploaded ${createdMedias.length} media asset(s).`,
    };
  } catch (err) {
    console.error("uploadMediaAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to upload media.",
    };
  }
}

/**
 * Delete a media asset by ID and remove file from safe storage
 */
export async function deleteMediaAction(
  id: string,
  filename?: string
): Promise<ActionResponse<boolean>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);

    // 1. Delete from database table
    const success = await deleteMedia(id, effectiveUserId);

    // 2. Remove file from storage
    if (filename) {
      await deleteMediaFile(filename);
    }

    revalidatePath("/medias");
    revalidatePath("/agent/media");
    revalidatePath("/agent/medias");
    return {
      success: true,
      data: success,
      message: "Media asset removed successfully.",
    };
  } catch (err) {
    console.error("deleteMediaAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete media.",
    };
  }
}
