import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateMetaAdsCredentials } from "@/lib/db/queries/business-credentials";

export const dynamic = "force-dynamic";

/**
 * POST /api/ads/disconnect
 * Disconnects Meta Ads integration by removing adAccountId, facebookPageId,
 * metaDatasetId, and metaAdsAccessToken from business credentials.
 * Preserves all WhatsApp Business credentials, conversations, and flows.
 */
export async function POST() {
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

    await updateMetaAdsCredentials(user.id, {
      adAccountId: null,
      facebookPageId: null,
      metaDatasetId: null,
      metaAdsAccessToken: null,
    });

    console.log(`[Meta Ads Disconnect]: User ${user.id} disconnected Meta Ads.`);

    return NextResponse.json({
      success: true,
      message: "Meta Ads disconnected successfully. WhatsApp credentials remain untouched.",
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to disconnect Meta Ads.";
    console.error("[POST /api/ads/disconnect Error]:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
