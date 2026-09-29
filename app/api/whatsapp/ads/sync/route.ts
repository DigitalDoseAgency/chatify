import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import { getMetaAdsByUserId } from "@/lib/db/queries/meta-ads";
import {
  fetchAccountAdsFromMeta,
  syncMetaAdsToDatabase,
} from "@/lib/meta/ads-orchestrator";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/ads/sync
 * Ingests all ads from the connected Meta Ad Account and updates local database cache.
 */
export async function POST(_req: NextRequest) {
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
        { success: false, error: "Forbidden. Business account required." },
        { status: 403 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Business credentials not found. Please connect your Meta account in Settings.",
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
            "Meta Marketing API access token is missing. Please configure your Meta Ads token in Settings -> Meta Ads.",
        },
        { status: 400 }
      );
    }

    if (!credential.adAccountId) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Meta Ad Account ID is missing. Please select your Ad Account in Settings -> Meta Ads.",
        },
        { status: 400 }
      );
    }

    console.log(
      `[POST /api/whatsapp/ads/sync] Initiating sync for user ${user.id}, ad account ${credential.adAccountId}`
    );

    // 1. Fetch campaigns and ads from Meta Graph API
    const rawAds = await fetchAccountAdsFromMeta({
      adAccountId: credential.adAccountId,
      accessToken: token,
      onlyWhatsApp: false,
    });

    console.log(
      `[POST /api/whatsapp/ads/sync] Retrieved ${rawAds.length} ads from Meta for account ${credential.adAccountId}`
    );

    // 2. Ingest and upsert ads into PostgreSQL
    const syncResult = await syncMetaAdsToDatabase(user.id, rawAds);

    // 3. Retrieve all ads for user to return fresh complete list
    const allAds = await getMetaAdsByUserId(user.id);

    console.log(
      `[POST /api/whatsapp/ads/sync] Completed sync for user ${user.id}: synced ${syncResult.syncedCount} / total ${syncResult.totalFound}`
    );

    return NextResponse.json({
      success: true,
      syncedCount: syncResult.syncedCount,
      totalFound: syncResult.totalFound,
      ads: allAds,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Failed to synchronize ads from Meta.";
    console.error("[POST /api/whatsapp/ads/sync Error]:", error);

    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}
