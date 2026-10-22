import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import { getMetaAdsByUserId } from "@/lib/db/queries/meta-ads";
import {
  createFullClickToWhatsAppAd,
  fetchAccountAdsFromMeta,
  syncMetaAdsToDatabase,
  fetchAdAccountCurrency,
  resolvePrimaryCurrency,
} from "@/lib/meta/ads-orchestrator";
import {
  isValidCallToActionType,
  validateCallToActionCompatibility,
  VALID_META_CTA_TYPES,
} from "@/lib/meta/ads-classification";

export const dynamic = "force-dynamic";

/**
 * GET /api/whatsapp/ads
 * Returns all Meta Ads for this business user.
 * Optional ?sync=true query parameter performs on-the-fly reconciliation with Meta Ads Manager.
 */
export async function GET(req: NextRequest) {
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

    const { searchParams } = new URL(req.url);
    const shouldSync = searchParams.get("sync") === "true";

    if (shouldSync) {
      try {
        const credential = await getBusinessCredentialsByUserId(user.id);
        if (credential) {
          const token = getEffectiveMetaAdsToken(credential);
          if (token && credential.adAccountId) {
            const rawAds = await fetchAccountAdsFromMeta({
              adAccountId: credential.adAccountId,
              accessToken: token,
              onlyWhatsApp: false,
            });
            const accountCurrency = await fetchAdAccountCurrency(
              credential.adAccountId,
              token
            );
            await syncMetaAdsToDatabase(user.id, rawAds, accountCurrency);
            console.log(
              `[GET /api/whatsapp/ads?sync=true] Auto-synced ${rawAds.length} ads for user ${user.id} (${accountCurrency})`
            );
          }
        }
      } catch (syncErr: unknown) {
        const syncErrMsg =
          syncErr instanceof Error ? syncErr.message : "Sync error";
        console.warn(
          "[GET /api/whatsapp/ads?sync=true] Auto-sync background warning:",
          syncErrMsg
        );
        // Non-blocking: continue to return local cached ads even if live sync encountered an error
      }
    }

    const ads = await getMetaAdsByUserId(user.id);
    const resolvedCurrency = resolvePrimaryCurrency(ads);
    console.log(
      `[GET /api/whatsapp/ads] Loaded ${ads.length} ads for business user ${user.id} (${resolvedCurrency})`
    );

    return NextResponse.json({
      success: true,
      ads,
      currency: resolvedCurrency,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load Meta ads.";
    console.error("[GET /api/whatsapp/ads Error]:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

/**
 * POST /api/whatsapp/ads
 * Creates a complete Click to WhatsApp ad campaign across Meta Marketing API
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

    if (user.role === "agent") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Business access required." },
        { status: 403 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);

    if (!credential) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Business credentials not found. Please connect your WhatsApp account in Settings.",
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
            "Meta Marketing API access token is missing. Please configure your Meta Ads token or connect WhatsApp in Settings.",
        },
        { status: 400 }
      );
    }

    if (!credential.adAccountId) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Ad Account ID is missing. Please select your Ad Account in Settings.",
        },
        { status: 400 }
      );
    }

    if (!credential.facebookPageId) {
      return NextResponse.json(
        {
          success: false,
          error: "Facebook Page ID is missing. Please configure your Facebook Page in Settings.",
        },
        { status: 400 }
      );
    }

    const body = await req.json();
    const {
      campaignName,
      objective,
      dailyBudget,
      currency,
      targeting,
      geoLocations,
      placementType,
      publisherPlatforms,
      facebookPositions,
      instagramPositions,
      messengerPositions,
      devicePlatforms,
      advantageAudience,
      optimizationGoal,
      bidStrategy,
      billingEvent,
      whatsappPhoneNumber,
      headline,
      primaryText,
      description,
      imageUrl,
      imageHash,
      carouselCards,
      welcomeMessage,
      conversionModality,
      conversionType,
      websiteUrl,
      ctaType,
      status,
    } = body;


    const resolvedModality = conversionModality || conversionType || "CLICK_TO_WHATSAPP";

    console.log(`[POST /api/whatsapp/ads] Received ad creation request for user ${user.id}, campaign "${campaignName}", modality "${resolvedModality}"`);

    if (!campaignName || !campaignName.trim()) {
      return NextResponse.json(
        { success: false, error: "Campaign name is required." },
        { status: 400 }
      );
    }

    if (!headline || !headline.trim()) {
      return NextResponse.json(
        { success: false, error: "Headline is required." },
        { status: 400 }
      );
    }

    if (!primaryText || !primaryText.trim()) {
      return NextResponse.json(
        { success: false, error: "Primary ad copy text is required." },
        { status: 400 }
      );
    }

    if (resolvedModality === "WEBSITE_TO_WHATSAPP") {
      if (!websiteUrl || !websiteUrl.trim() || !/^https?:\/\//i.test(websiteUrl.trim())) {
        return NextResponse.json(
          {
            success: false,
            error: "A valid website URL starting with http:// or https:// is required for Website to WhatsApp campaigns.",
          },
          { status: 400 }
        );
      }
    } else {
      if (!welcomeMessage || !welcomeMessage.greetingText) {
        return NextResponse.json(
          { success: false, error: "Welcome message greeting text is required." },
          { status: 400 }
        );
      }
    }

    // Validate Carousel cards if carousel format is selected
    if (Array.isArray(carouselCards) && carouselCards.length > 0) {
      if (carouselCards.length < 2 || carouselCards.length > 10) {
        return NextResponse.json(
          {
            success: false,
            error: "Carousel ads require between 2 and 10 image cards per Meta Marketing API specifications.",
          },
          { status: 400 }
        );
      }
    }


    // Strictly reject ephemeral browser blob URLs
    let sanitizedImageUrl = typeof imageUrl === "string" ? imageUrl.trim() : undefined;
    if (sanitizedImageUrl) {
      if (sanitizedImageUrl.startsWith("blob:")) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Ephemeral browser blob URLs cannot be used on the server. Please upload an image file or provide a valid HTTP/HTTPS URL.",
          },
          { status: 400 }
        );
      }
    }

    const mergedTargeting = {
      ...(targeting || {}),
      ...(geoLocations ? { geoLocations } : {}),
      ...(placementType !== undefined ? { placementType } : {}),
      ...(publisherPlatforms !== undefined ? { publisherPlatforms } : {}),
      ...(facebookPositions !== undefined ? { facebookPositions } : {}),
      ...(instagramPositions !== undefined ? { instagramPositions } : {}),
      ...(messengerPositions !== undefined ? { messengerPositions } : {}),
      ...(devicePlatforms !== undefined ? { devicePlatforms } : {}),
      ...(advantageAudience !== undefined ? { advantageAudience } : {}),
    };

    const resolvedObjective =
      resolvedModality === "WEBSITE_TO_WHATSAPP" && (!objective || objective === "OUTCOME_ENGAGEMENT")
        ? "OUTCOME_TRAFFIC"
        : objective || "OUTCOME_ENGAGEMENT";

    if (ctaType) {
      const trimmedCta = typeof ctaType === "string" ? ctaType.trim() : "";
      if (!isValidCallToActionType(trimmedCta)) {
        return NextResponse.json(
          {
            success: false,
            error: `Invalid call to action type "${trimmedCta}". Supported types are: ${VALID_META_CTA_TYPES.join(", ")}`,
          },
          { status: 400 }
        );
      }

      const compatibility = validateCallToActionCompatibility(
        trimmedCta,
        resolvedObjective,
        resolvedModality
      );
      if (!compatibility.valid) {
        return NextResponse.json(
          {
            success: false,
            error: compatibility.reason,
          },
          { status: 400 }
        );
      }
    }

    let resolvedCurrency =
      typeof currency === "string" && currency.trim()
        ? currency.trim().toUpperCase()
        : null;

    if (!resolvedCurrency && credential.adAccountId && token) {
      try {
        resolvedCurrency = await fetchAdAccountCurrency(
          credential.adAccountId,
          token
        );
      } catch {
        resolvedCurrency = "USD";
      }
    }

    const createdAd = await createFullClickToWhatsAppAd({
      userId: user.id,
      adAccountId: credential.adAccountId,
      accessToken: token,
      pageId: credential.facebookPageId,
      whatsappPhoneNumber: typeof whatsappPhoneNumber === "string" ? whatsappPhoneNumber.trim() : undefined,
      campaignName: campaignName.trim(),
      objective: resolvedObjective,
      conversionModality: resolvedModality,
      websiteUrl: websiteUrl ? websiteUrl.trim() : undefined,
      ctaType: ctaType ? ctaType.trim() : undefined,
      dailyBudget: Number(dailyBudget) || 2000,
      currency: resolvedCurrency || "USD",
      targeting: mergedTargeting,
      optimizationGoal: optimizationGoal?.trim() || undefined,
      bidStrategy: bidStrategy?.trim() || undefined,
      billingEvent: billingEvent?.trim() || undefined,
      headline: headline.trim(),
      primaryText: primaryText.trim(),
      description: description?.trim(),
      imageUrl: sanitizedImageUrl,
      imageHash: imageHash?.trim() || undefined,
      carouselCards: Array.isArray(carouselCards) && carouselCards.length >= 2 ? carouselCards : undefined,
      welcomeMessage: welcomeMessage || undefined,
      status: status || "PAUSED",
    });


    console.log(`[POST /api/whatsapp/ads] Successfully created ad ID ${createdAd.id} (Meta Ad ID: ${createdAd.metaAdId}) for campaign "${createdAd.name}"`);

    return NextResponse.json({
      success: true,
      ad: createdAd,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to create Meta ad.";
    console.error("[POST /api/whatsapp/ads Error]:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 400 }
    );
  }
}
