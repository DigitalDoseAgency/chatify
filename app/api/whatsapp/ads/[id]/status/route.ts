import { NextRequest, NextResponse } from "next/server";
import { requireBusiness } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { getMetaAdById, updateMetaAdStatus } from "@/lib/db/queries/meta-ads";
import { updateMarketingAdStatus } from "@/lib/meta/ads-orchestrator";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/whatsapp/ads/[id]/status
 * Toggles delivery status of an ad ('ACTIVE' | 'PAUSED') on Meta and in DB
 */
export async function PATCH(
  req: NextRequest,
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

    const body = await req.json();
    const targetStatus = body.status === "ACTIVE" ? "ACTIVE" : "PAUSED";

    // 1. Update on Meta Graph API
    await updateMarketingAdStatus({
      adId: ad.metaAdId,
      accessToken: credential.accessToken,
      status: targetStatus,
    });

    // 2. Update in local database
    const updatedAd = await updateMetaAdStatus(id, user.id, targetStatus);

    return NextResponse.json({
      success: true,
      ad: updatedAd,
    });
  } catch (error: any) {
    console.error("[PATCH /api/whatsapp/ads/[id]/status Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update ad status." },
      { status: 400 }
    );
  }
}
