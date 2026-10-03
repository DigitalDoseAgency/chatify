import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import { uploadAdImage } from "@/lib/meta/ads-orchestrator";
import { saveMediaFile } from "@/lib/media-storage";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/ads/upload-media
 * Two-stage media upload pipeline:
 * 1. Stages uploaded image file in local persistent media storage to guarantee a stable preview/URL.
 * 2. Uploads the image binary to Meta Ad Images library using the effective Meta Ads token.
 * 3. Sanitizes and strictly rejects ephemeral browser blob URLs.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    if (user.role === "agent") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Business access required." },
        { status: 403 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);

    const token = getEffectiveMetaAdsToken(credential);
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Meta access token is missing. Please configure a Meta Marketing API token or connect WhatsApp in Settings.",
        },
        { status: 400 }
      );
    }

    if (!credential?.adAccountId) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Ad Account ID is missing. Please configure your Ad Account ID in Settings -> Meta Ads.",
        },
        { status: 400 }
      );
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const imageUrl = formData.get("imageUrl") as string | null;

    if (!file && !imageUrl) {
      return NextResponse.json(
        { success: false, error: "No file or image URL provided." },
        { status: 400 }
      );
    }

    // 1. Strictly reject ephemeral browser blob URLs
    if (imageUrl) {
      const trimmedUrl = imageUrl.trim();
      if (trimmedUrl.startsWith("blob:")) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Ephemeral browser blob URLs cannot be fetched by the server. Please upload the raw image file directly or provide a valid HTTP/HTTPS URL.",
          },
          { status: 400 }
        );
      }

      if (!trimmedUrl.startsWith("http://") && !trimmedUrl.startsWith("https://")) {
        return NextResponse.json(
          {
            success: false,
            error: "Image URL must be a valid HTTP or HTTPS URL.",
          },
          { status: 400 }
        );
      }
    }

    // 2. Stage raw file in local media storage and upload binary to Meta
    if (file) {
      const MAX_SIZE = 30 * 1024 * 1024; // 30MB limit for ad images
      if (file.size > MAX_SIZE) {
        return NextResponse.json(
          { success: false, error: "Image file exceeds 30MB limit." },
          { status: 400 }
        );
      }

      const arrayBuffer = await file.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      const originalName = file.name || "ad_image.jpg";
      const ext = originalName.split(".").pop()?.toLowerCase() || "jpg";
      const cleanBase = originalName
        .replace(/\.[^/.]+$/, "")
        .replace(/[^a-zA-Z0-9_-]/g, "_")
        .slice(0, 30);
      const uniqueFilename = `ad_${cleanBase}_${Date.now()}.${ext}`;

      // Stage in portal media storage
      await saveMediaFile(buffer, uniqueFilename);
      const stagedUrl = `/api/medias/${uniqueFilename}`;

      // Transmit binary to Meta Ad Images library
      const metaResult = await uploadAdImage({
        adAccountId: credential.adAccountId,
        accessToken: token,
        imageBlob: new Blob([buffer], { type: file.type || "image/jpeg" }),
        filename: uniqueFilename,
      });

      return NextResponse.json({
        success: true,
        hash: metaResult.hash,
        url: metaResult.url || stagedUrl,
        stagedUrl,
      });
    }

    // 3. Ingest external HTTP/HTTPS URL
    if (imageUrl) {
      const trimmedUrl = imageUrl.trim();
      const metaResult = await uploadAdImage({
        adAccountId: credential.adAccountId,
        accessToken: token,
        imageUrl: trimmedUrl,
        filename: "ad_image.jpg",
      });

      return NextResponse.json({
        success: true,
        hash: metaResult.hash,
        url: metaResult.url || trimmedUrl,
        stagedUrl: trimmedUrl,
      });
    }

    return NextResponse.json(
      { success: false, error: "Invalid upload request payload." },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to upload ad media.";
    console.error("[POST /api/whatsapp/ads/upload-media Error]:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}
