import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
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

    const { id } = await params;
    if (!id || id === "undefined" || id === "null") {
      return NextResponse.json(
        { success: false, error: "Valid ad identifier is required." },
        { status: 400 }
      );
    }

    const ad = await getMetaAdById(id, user.id);
    if (!ad) {
      return NextResponse.json(
        { success: false, error: "Ad not found or unauthorized." },
        { status: 404 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential) {
      return NextResponse.json(
        { success: false, error: "Business credentials not found." },
        { status: 400 }
      );
    }

    const token = getEffectiveMetaAdsToken(credential);
    if (!token) {
      return NextResponse.json(
        { success: false, error: "Meta Marketing API access token not found." },
        { status: 400 }
      );
    }

    const insights = await fetchAdInsights({
      adId: ad.metaAdId,
      accessToken: token,
      optimizationGoal: (ad.cachedInsights as any)?.optimizationGoal,
      objective: ad.objective,
    });

    const updatedAd = await updateMetaAdInsights(ad.id, insights);

    return NextResponse.json({
      success: true,
      insights,
      ad: updatedAd || ad,
    });
  } catch (error: any) {
    console.error("[POST /api/whatsapp/ads/[id]/insights Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch ad insights." },
      { status: 400 }
    );
  }
}

