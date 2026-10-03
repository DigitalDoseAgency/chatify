import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import {
  getMetaAdById,
  updateMetaAdStatus,
  updateMetaCampaignStatus,
} from "@/lib/db/queries/meta-ads";
import { updateMarketingAdStatus } from "@/lib/meta/ads-orchestrator";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/whatsapp/ads/[id]/status
 * Toggles delivery status of an ad ('ACTIVE' | 'PAUSED') on Meta (Campaign, Ad Set, and Ad) and in DB
 */
export async function PATCH(
  req: NextRequest,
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
        {
          success: false,
          error: "Business credentials not found. Please connect your Meta account in Settings.",
        },
        { status: 400 }
      );
    }

    const token = getEffectiveMetaAdsToken(credential);
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Meta Marketing API access token not found. Please configure your Meta Ads token in Settings -> Meta Ads.",
        },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const targetStatus = body.status === "ACTIVE" ? "ACTIVE" : "PAUSED";

    // 1. Synchronize status across Campaign, Ad Set, and Ad levels on Meta Graph API
    await updateMarketingAdStatus({
      adId: ad.metaAdId,
      campaignId: ad.metaCampaignId,
      adSetId: ad.metaAdSetId,
      accessToken: token,
      status: targetStatus,
    });

    // 2. Update in local database using resolved record UUID
    const updatedAd = await updateMetaAdStatus(ad.id, user.id, targetStatus);
    if (ad.metaCampaignId) {
      await updateMetaCampaignStatus(ad.metaCampaignId, user.id, targetStatus);
    }

    return NextResponse.json({
      success: true,
      ad: updatedAd || { ...ad, status: targetStatus },
    });
  } catch (error: any) {
    console.error("[PATCH /api/whatsapp/ads/[id]/status Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update ad status." },
      { status: 400 }
    );
  }
}

