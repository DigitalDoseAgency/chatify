import { NextRequest, NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getMetaAdById, updateMetaAdInsights } from "@/lib/db/queries/meta-ads";
import { fetchAdInsights } from "@/lib/meta/ads-orchestrator";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/ads/[id]/insights
 * Fetches fresh insights from Meta Graph API and updates the cachedInsights in DB
 */
export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireBusiness();
    const { id } = await params;

    const ad = await getMetaAdById(id, user.id);
    if (!ad) {
      return NextResponse.json(
        { success: false, error: "Ad not found or unauthorized." },
        { status: 404 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential || !credential.accessToken) {
      return NextResponse.json(
        { success: false, error: "Meta API access token not found." },
        { status: 400 }
      );
    }

    const insights = await fetchAdInsights({
      adId: ad.metaAdId,
      accessToken: credential.accessToken,
    });

    const updatedAd = await updateMetaAdInsights(id, insights);

    return NextResponse.json({
      success: true,
      insights,
      ad: updatedAd,
    });
  } catch (error: any) {
    console.error("[POST /api/whatsapp/ads/[id]/insights Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch ad insights." },
      { status: 400 }
    );
  }
}
