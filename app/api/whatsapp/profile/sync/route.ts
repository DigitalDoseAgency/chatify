import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  updateBusinessCredentials,
} from "@/lib/db/queries/business-credentials";
import {
  getWhatsAppBusinessProfile,
  getWhatsAppPhoneDetails,
  parseMetaError,
} from "@/lib/meta/profile";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/profile/sync
 * Manually synchronize the WhatsApp Business Profile directly from Meta Cloud API.
 */
export async function POST() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Rate limiting: allow at most 6 manual syncs per minute
    const rateLimit = checkRateLimit(`profile_sync:${user.id}`, {
      limit: 6,
      windowMs: 60 * 1000,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Sync rate limit reached. Please wait a minute before syncing again.",
        },
        { status: 429 },
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential || !credential.phoneNumberId || !credential.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: "No connected WhatsApp Business Account found.",
        },
        { status: 400 },
      );
    }

    try {
      const [liveProfile, phoneDetails] = await Promise.all([
        getWhatsAppBusinessProfile(
          credential.phoneNumberId,
          credential.accessToken,
        ),
        getWhatsAppPhoneDetails(
          credential.phoneNumberId,
          credential.accessToken,
          credential.wabaId || undefined,
        ).catch(() => null),
      ]);

      if (
        phoneDetails?.messagingLimitTier &&
        phoneDetails.messagingLimitTier !== credential.messageLimitByMeta
      ) {
        await updateBusinessCredentials(credential.id, {
          messageLimitByMeta: phoneDetails.messagingLimitTier,
        });
        credential.messageLimitByMeta = phoneDetails.messagingLimitTier;
      }

      console.log("[AUDIT] PROFILE_SYNCED_META_DIRECT", {
        userId: user.id,
        phoneNumberId: credential.phoneNumberId,
        timestamp: new Date().toISOString(),
      });

      return NextResponse.json({
        success: true,
        message: "Profile synced successfully directly from Meta.",
        profile: {
          about: liveProfile.about,
          address: liveProfile.address,
          description: liveProfile.description,
          email: liveProfile.email,
          vertical: liveProfile.vertical,
          websites: liveProfile.websites,
          profilePictureUrl: liveProfile.profilePictureUrl,
        },
        account: {
          wabaId: credential.wabaId,
          phoneNumberId: credential.phoneNumberId,
          displayPhoneNumber: phoneDetails?.displayPhoneNumber || null,
          verifiedName: phoneDetails?.verifiedName || null,
          nameStatus: phoneDetails?.nameStatus || null,
          newDisplayName: phoneDetails?.newDisplayName || null,
          newNameStatus: phoneDetails?.newNameStatus || null,
          qualityRating: phoneDetails?.qualityRating || null,
          messagingLimitTier:
            phoneDetails?.messagingLimitTier ||
            credential.messageLimitByMeta ||
            "TIER_250",
          status: phoneDetails?.status || "CONNECTED",
        },
        syncedAt: new Date().toISOString(),
      });
    } catch (metaErr) {
      const parsed = parseMetaError(metaErr);
      console.error("[Meta Profile Sync Error]:", parsed.technicalMessage);

      return NextResponse.json(
        {
          success: false,
          error: parsed.userMessage,
          isTokenExpired: parsed.isTokenExpired,
        },
        { status: parsed.isTokenExpired ? 401 : 502 },
      );
    }
  } catch (error) {
    console.error("[POST /api/whatsapp/profile/sync Error]:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred during sync." },
      { status: 500 },
    );
  }
}
