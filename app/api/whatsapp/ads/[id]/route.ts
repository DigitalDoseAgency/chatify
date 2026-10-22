import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import {
  getMetaAdById,
  deleteMetaAdById,
  deleteMetaCampaignAds,
  updateMetaAdDetails,
} from "@/lib/db/queries/meta-ads";
import {
  deleteMarketingAd,
  updateMarketingAd,
  type WelcomeMessageConfig,
} from "@/lib/meta/ads-orchestrator";
import { isValidCallToActionType } from "@/lib/meta/ads-classification";


export const dynamic = "force-dynamic";

/**
 * GET /api/whatsapp/ads/[id]
 * Fetch single ad by its internal UUID or Meta Ad ID
 */
export async function GET(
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

    return NextResponse.json({
      success: true,
      ad,
    });
  } catch (error: any) {
    console.error("[GET /api/whatsapp/ads/[id] Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch ad details." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/whatsapp/ads/[id]
 * Deletes an ad or its whole campaign from Meta Ads Manager and the local database
 */
export async function DELETE(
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
        { success: false, error: "Ad not found or already deleted." },
        { status: 404 }
      );
    }

    const { searchParams } = new URL(req.url);
    const deleteCampaign = searchParams.get("delete_campaign") !== "false"; // Default true for full campaign removal

    const credential = await getBusinessCredentialsByUserId(user.id);
    const token = credential ? getEffectiveMetaAdsToken(credential) : null;

    // 1. Delete on Meta Graph API if access token is configured
    if (token) {
      try {
        await deleteMarketingAd({
          adId: ad.metaAdId,
          campaignId: ad.metaCampaignId,
          adSetId: ad.metaAdSetId,
          accessToken: token,
          deleteCampaign,
        });
      } catch (metaErr: any) {
        console.warn(
          `[DELETE /api/whatsapp/ads/[id]] Warning deleting from Meta Graph API:`,
          metaErr.message
        );
        // If it's a critical authentication issue or permission issue, notify client; otherwise continue local deletion
        if (
          metaErr.message.toLowerCase().includes("session") ||
          metaErr.message.toLowerCase().includes("permission") ||
          metaErr.message.toLowerCase().includes("unauthorized")
        ) {
          return NextResponse.json(
            { success: false, error: metaErr.message },
            { status: 400 }
          );
        }
      }
    }

    // 2. Clean up from local database
    if (deleteCampaign && ad.metaCampaignId) {
      const deletedCount = await deleteMetaCampaignAds(ad.metaCampaignId, user.id);
      console.log(
        `[DELETE /api/whatsapp/ads/[id]] Deleted campaign ${ad.metaCampaignId} (${deletedCount} records) for user ${user.id}`
      );
    } else {
      await deleteMetaAdById(ad.id, user.id);
      console.log(
        `[DELETE /api/whatsapp/ads/[id]] Deleted ad ${ad.id} for user ${user.id}`
      );
    }

    return NextResponse.json({
      success: true,
      message: deleteCampaign
        ? "Campaign and associated ads deleted successfully."
        : "Ad deleted successfully.",
      deletedId: ad.id,
      campaignId: ad.metaCampaignId,
    });
  } catch (error: any) {
    console.error("[DELETE /api/whatsapp/ads/[id] Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to delete ad." },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/whatsapp/ads/[id]
 * Updates editable details of an ad (name, budget, copy, creative, welcome message)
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
        { success: false, error: "Business credentials not found." },
        { status: 400 }
      );
    }

    const token = getEffectiveMetaAdsToken(credential);
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Meta Marketing API access token not found. Please connect Meta Ads in Settings.",
        },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const {
      name,
      dailyBudget,
      headline,
      primaryText,
      description,
      imageUrl,
      imageHash,
      carouselCards,
      ctaType,
      welcomeMessageType,
      welcomeMessageData,
    } = body;


    // Validate name if provided
    if (name !== undefined && typeof name === "string" && !name.trim()) {
      return NextResponse.json(
        { success: false, error: "Ad name cannot be empty." },
        { status: 400 }
      );
    }

    // Validate budget if provided
    if (dailyBudget !== undefined && dailyBudget !== null) {
      const budgetNum = Number(dailyBudget);
      if (isNaN(budgetNum) || budgetNum <= 0) {
        return NextResponse.json(
          { success: false, error: "Daily budget must be a positive amount." },
          { status: 400 }
        );
      }
    }

    // Validate CTA type if provided
    if (ctaType !== undefined && ctaType !== null && !isValidCallToActionType(ctaType)) {
      return NextResponse.json(
        { success: false, error: `Invalid Call to Action type: ${ctaType}` },
        { status: 400 }
      );
    }

    // Resolve Page ID and WhatsApp Phone
    const pageId =
      credential.facebookPageId ||
      (ad.cachedInsights?.promotedObject?.page_id as string) ||
      undefined;

    const whatsappPhone = credential.phoneNumberId || undefined;

    // Prepare welcome message payload if provided
    let welcomeMessagePayload: WelcomeMessageConfig | undefined = undefined;
    if (welcomeMessageType || welcomeMessageData) {
      const type = welcomeMessageType || ad.welcomeMessageType || "autofill";
      const greeting =
        typeof welcomeMessageData?.greeting_text === "string" && welcomeMessageData.greeting_text.trim()
          ? welcomeMessageData.greeting_text.trim()
          : (ad.welcomeMessageData as any)?.greeting_text || "Hi! Let us know how we can help you.";

      if (type === "ice_breakers") {
        const rawBreakers = Array.isArray(welcomeMessageData?.ice_breakers)
          ? welcomeMessageData.ice_breakers
          : ["Hi! Tell me more about your offers", "I'd like to talk to someone"];

        const icebreakers = rawBreakers.map((item: any) =>
          typeof item === "string"
            ? { title: item }
            : { title: item.title, response: item.response }
        );

        welcomeMessagePayload = {
          type: "ice_breakers",
          greetingText: greeting,
          icebreakers,
        };
      } else {
        welcomeMessagePayload = {
          type: "autofill",
          greetingText: greeting,
          autofillContent:
            typeof welcomeMessageData?.autofill_text === "string"
              ? welcomeMessageData.autofill_text
              : "Hi! I am interested in this.",
        };
      }
    }


    // 1. Synchronize changes to Meta Graph API
    let metaResult: any = {};
    try {
      metaResult = await updateMarketingAd({
        adAccountId: credential.adAccountId || "",
        accessToken: token,
        campaignId: ad.metaCampaignId,
        adSetId: ad.metaAdSetId,
        adId: ad.metaAdId,
        name: name ? name.trim() : undefined,
        dailyBudget: dailyBudget !== undefined ? Number(dailyBudget) : undefined,
        pageId,
        whatsappPhoneNumber: whatsappPhone,
        headline: headline !== undefined ? headline.trim() : undefined,
        primaryText: primaryText !== undefined ? primaryText.trim() : undefined,
        description: description !== undefined ? description.trim() : undefined,
        imageHash: imageHash || undefined,
        imageUrl: imageUrl || undefined,
        carouselCards: Array.isArray(carouselCards) && carouselCards.length >= 2 ? carouselCards : undefined,
        ctaType: ctaType || undefined,
        objective: ad.objective,
        welcomeMessage: welcomeMessagePayload,
      });

    } catch (metaError: any) {
      console.error("[PATCH /api/whatsapp/ads/[id]] Meta update error:", metaError);
      return NextResponse.json(
        {
          success: false,
          error: metaError.message || "Failed to update ad on Meta Ads Manager.",
        },
        { status: 400 }
      );
    }

    // 2. Update local DB record
    const updatedRecord = await updateMetaAdDetails(ad.id, user.id, {
      name: name !== undefined ? name.trim() : undefined,
      headline: headline !== undefined ? headline.trim() : undefined,
      primaryText: primaryText !== undefined ? primaryText.trim() : undefined,
      dailyBudget: dailyBudget !== undefined ? Number(dailyBudget) : undefined,
      mediaType: Array.isArray(carouselCards) && carouselCards.length >= 2 ? "carousel" : (imageUrl || imageHash ? "image" : undefined),
      mediaUrl: Array.isArray(carouselCards) && carouselCards.length >= 2 ? carouselCards[0]?.imageUrl || imageUrl : (imageUrl !== undefined ? imageUrl : undefined),
      imageHash: Array.isArray(carouselCards) && carouselCards.length >= 2 ? carouselCards[0]?.imageHash || imageHash : (imageHash !== undefined ? imageHash : undefined),
      metaCreativeId: metaResult.newCreativeId || undefined,
      welcomeMessageType: welcomeMessageType || undefined,

      welcomeMessageData:
        welcomeMessageData ||
        (welcomeMessagePayload
          ? {
              greeting_text: welcomeMessagePayload.greetingText,
              autofill_text:
                welcomeMessagePayload.type === "autofill"
                  ? welcomeMessagePayload.autofillContent
                  : undefined,
              ice_breakers:
                welcomeMessagePayload.type === "ice_breakers"
                  ? welcomeMessagePayload.icebreakers.map((b) => b.title)
                  : undefined,
            }
          : undefined),
    });


    console.log(`[PATCH /api/whatsapp/ads/[id]] Successfully updated ad ${ad.id} (${ad.name})`);

    return NextResponse.json({
      success: true,
      message: "Ad updated successfully on Meta and locally.",
      ad: updatedRecord || { ...ad, ...body },
      meta: metaResult,
    });
  } catch (error: any) {
    console.error("[PATCH /api/whatsapp/ads/[id] Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to update ad." },
      { status: 500 }
    );
  }
}
