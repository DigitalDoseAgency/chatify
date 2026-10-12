import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries";
import { saveMediaFile } from "@/lib/media-storage";
import {
  uploadMediaToMeta,
  validateMediaConstraints,
} from "@/lib/meta/whatsapp-messaging";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const businessUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(businessUserId);
    if (!credential || !credential.phoneNumberId || !credential.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: "WhatsApp business credentials missing or disconnected",
        },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const mediaTypeOverride = formData.get("mediaType") as
      | "image"
      | "video"
      | "audio"
      | "document"
      | "sticker"
      | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file provided" },
        { status: 400 }
      );
    }

    const mimeType = file.type || "application/octet-stream";
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Validate size and format against Meta Cloud API limits
    const validation = validateMediaConstraints(
      buffer,
      mimeType,
      mediaTypeOverride || undefined
    );
    if (!validation.valid) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    // 1. Stage in local persistent media storage
    const originalName = file.name || "upload.bin";
    const ext = originalName.split(".").pop()?.toLowerCase() || "bin";
    const cleanBase = originalName
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 30);
    const uniqueFilename = `${cleanBase}_${Date.now()}.${ext}`;

    await saveMediaFile(buffer, uniqueFilename);
    const localUrl = `/api/medias/${uniqueFilename}`;

    // 2. Upload to Meta to get reusable 30-day mediaId
    const uploadRes = await uploadMediaToMeta({
      phoneNumberId: credential.phoneNumberId,
      accessToken: credential.accessToken,
      fileBuffer: buffer,
      mimeType,
      filename: uniqueFilename,
      mediaType: mediaTypeOverride || undefined,
    });

    if (!uploadRes.success) {
      console.warn(
        `[POST /api/whatsapp/messages/media/upload] Meta upload warning: ${uploadRes.error}. Staged locally.`
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        mediaId: uploadRes.mediaId || null,
        localUrl,
        filename: uniqueFilename,
        originalName,
        mimeType,
        size: file.size,
        metaUploaded: Boolean(uploadRes.mediaId),
      },
    });
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : "Failed to process media upload.";
    console.error("[POST /api/whatsapp/messages/media/upload Error]:", err);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
