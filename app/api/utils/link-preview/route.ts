import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { fetchLinkPreview, isPrivateOrInternalHost } from "@/lib/utils/link-preview";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(req.url);
    const targetUrl = searchParams.get("url");

    if (!targetUrl) {
      return NextResponse.json(
        { success: false, error: "Missing 'url' query parameter" },
        { status: 400 }
      );
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(targetUrl);
    } catch {
      return NextResponse.json(
        { success: false, error: "Invalid URL format" },
        { status: 400 }
      );
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return NextResponse.json(
        { success: false, error: "Only HTTP and HTTPS protocols are allowed" },
        { status: 400 }
      );
    }

    if (isPrivateOrInternalHost(parsedUrl.hostname)) {
      return NextResponse.json(
        { success: false, error: "Forbidden URL destination (SSRF protection)" },
        { status: 403 }
      );
    }

    const previewData = await fetchLinkPreview(targetUrl);

    return NextResponse.json({
      success: true,
      data: previewData,
    });
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Failed to fetch link preview";
    const status = message.includes("SSRF") ? 403 : message.includes("timed out") ? 504 : 500;
    return NextResponse.json(
      { success: false, error: message },
      { status }
    );
  }
}
