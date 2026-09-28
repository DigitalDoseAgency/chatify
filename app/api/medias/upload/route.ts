import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { saveMediaFile } from "@/lib/media-storage";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ success: false, error: "Unauthorized" }, { status: 401 });
    }

    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No file provided" },
        { status: 400 }
      );
    }

    // Limit check: 100MB max
    const MAX_SIZE = 100 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      return NextResponse.json(
        { success: false, error: "File size exceeds 100MB limit" },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Sanitize and generate unique safe filename
    const originalName = file.name || "upload.bin";
    const ext = originalName.split(".").pop()?.toLowerCase() || "bin";
    const cleanBase = originalName
      .replace(/\.[^/.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]/g, "_")
      .slice(0, 30);
    const uniqueFilename = `${cleanBase}_${Date.now()}.${ext}`;

    await saveMediaFile(buffer, uniqueFilename);

    const publicUrl = `/api/medias/${uniqueFilename}`;

    return NextResponse.json({
      success: true,
      data: {
        url: publicUrl,
        filename: uniqueFilename,
        originalName,
        mimeType: file.type || "application/octet-stream",
        size: file.size,
      },
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to upload file.";
    console.error("[POST /api/medias/upload Error]:", err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}
