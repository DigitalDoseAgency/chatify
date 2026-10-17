import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { saveMediaFile } from "@/lib/media-storage";
import { getAppUrl } from "@/lib/meta/constants";
import { getSupabaseUrl, getSupabaseAnonKey } from "@/lib/supabase/keys";
import { createClient } from "@supabase/supabase-js";
import crypto from "crypto";

export const dynamic = "force-dynamic";

/**
 * POST /api/catalog/upload-image
 * Accepts an image file (PNG/JPEG) and returns a permanent public HTTPS URL.
 * Prioritizes Supabase Storage bucket `catalog-images`, falling back to local media storage.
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

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No image file provided." },
        { status: 400 }
      );
    }

    const mimeType = file.type;
    const allowedTypes = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
    if (!allowedTypes.includes(mimeType)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid file type. Meta requires JPEG, PNG, or WebP images.",
        },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const uniqueFilename = `catalog_${Date.now()}_${crypto.randomBytes(6).toString("hex")}.${ext}`;

    // 1. Try Supabase Storage
    const supabaseUrl = getSupabaseUrl();
    const supabaseAnonKey = getSupabaseAnonKey();

    if (supabaseUrl && supabaseAnonKey) {
      try {
        const supabase = createClient(supabaseUrl, supabaseAnonKey);
        const { error: uploadError } = await supabase.storage
          .from("catalog-images")
          .upload(uniqueFilename, buffer, {
            contentType: mimeType,
            upsert: true,
          });

        if (!uploadError) {
          const { data } = supabase.storage
            .from("catalog-images")
            .getPublicUrl(uniqueFilename);

          if (data?.publicUrl) {
            return NextResponse.json({
              success: true,
              url: data.publicUrl,
              filename: uniqueFilename,
            });
          }
        }
      } catch (sbErr) {
        console.warn("[Supabase Storage Upload Warning]:", sbErr);
      }
    }

    // 2. Fallback: Local persistent media storage served via /api/medias/[filename]
    await saveMediaFile(buffer, uniqueFilename);
    const appUrl = getAppUrl();
    const publicUrl = `${appUrl}/api/medias/${uniqueFilename}`;

    return NextResponse.json({
      success: true,
      url: publicUrl,
      filename: uniqueFilename,
    });
  } catch (err: any) {
    console.error("[POST /api/catalog/upload-image Error]:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to upload image." },
      { status: 500 }
    );
  }
}
