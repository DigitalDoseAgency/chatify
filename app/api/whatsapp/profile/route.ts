import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  updateBusinessCredentials,
} from "@/lib/db/queries/business-credentials";
import {
  getWhatsAppBusinessProfile,
  getWhatsAppPhoneDetails,
  updateWhatsAppBusinessProfile,
  parseMetaError,
} from "@/lib/meta/profile";
import { validateProfileInput } from "@/lib/validations/profile";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * GET /api/whatsapp/profile
 * Multi-tenant endpoint to retrieve the connected WhatsApp Business Profile & Account info.
 * Directly communicates with Meta Cloud API.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Retrieve business credentials belonging exclusively to the authenticated user
    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential || !credential.phoneNumberId || !credential.accessToken) {
      return NextResponse.json({
        success: true,
        isConnected: false,
        profile: null,
        account: null,
      });
    }

    // Direct fetch from Meta Graph API
    try {
      // Parallel fetch from Meta Cloud API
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

      return NextResponse.json({
        success: true,
        isConnected: true,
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
          codeVerificationStatus: phoneDetails?.codeVerificationStatus || null,
        },
        syncedAt: new Date().toISOString(),
      });
    } catch (metaErr) {
      const parsed = parseMetaError(metaErr);
      console.warn("[WhatsApp Profile Meta API Warning]:", parsed.technicalMessage);

      // If token expired, let client know account needs reconnect
      if (parsed.isTokenExpired) {
        return NextResponse.json({
          success: false,
          isConnected: false,
          isTokenExpired: true,
          error: parsed.userMessage,
        });
      }

      return NextResponse.json(
        {
          success: false,
          isConnected: true,
          error: parsed.userMessage,
        },
        { status: 502 },
      );
    }
  } catch (error) {
    console.error("[GET /api/whatsapp/profile Internal Error]:", error);
    return NextResponse.json(
      { success: false, error: "Internal Server Error" },
      { status: 500 },
    );
  }
}

/**
 * PATCH / PUT /api/whatsapp/profile
 * Multi-tenant endpoint to update WhatsApp Business Profile directly in Meta Graph API.
 * Flow: Validate -> Meta API -> Fetch fresh state -> Return
 */
export async function PATCH(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Apply rate limiting (max 10 profile updates per minute per user)
    const rateLimit = checkRateLimit(`profile_update:${user.id}`, {
      limit: 10,
      windowMs: 60 * 1000,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Rate limit exceeded. Please wait a moment before saving again.",
        },
        { status: 429 },
      );
    }

    // Retrieve user's verified credentials
    const credential = await getBusinessCredentialsByUserId(user.id);
    if (
      !credential ||
      !credential.phoneNumberId ||
      !credential.accessToken
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "No active WhatsApp Business Account found. Please connect your account first.",
        },
        { status: 400 },
      );
    }

    // Parse and validate input
    const body = await request.json().catch(() => ({}));
    const validation = validateProfileInput(body);

    if (!validation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed. Please review your input.",
          errors: validation.errors,
        },
        { status: 400 },
      );
    }

    // Direct update to Meta Graph API
    try {
      await updateWhatsAppBusinessProfile(
        credential.phoneNumberId,
        credential.accessToken,
        validation.sanitized,
      );
    } catch (metaErr) {
      const parsed = parseMetaError(metaErr);
      console.error("[Meta Profile Update Error]:", parsed.technicalMessage);

      return NextResponse.json(
        {
          success: false,
          error: parsed.userMessage,
          isTokenExpired: parsed.isTokenExpired,
        },
        { status: parsed.isTokenExpired ? 401 : 400 },
      );
    }

    // Fetch fresh profile directly from Meta to reflect confirmed state
    const freshProfile = await getWhatsAppBusinessProfile(
      credential.phoneNumberId,
      credential.accessToken,
    ).catch(() => null);

    // Server-side audit log
    console.log("[AUDIT] PROFILE_UPDATED_META_DIRECT", {
      userId: user.id,
      phoneNumberId: credential.phoneNumberId,
      timestamp: new Date().toISOString(),
      updatedFields: Object.keys(validation.sanitized),
    });

    return NextResponse.json({
      success: true,
      message: "WhatsApp Business Profile updated successfully in Meta.",
      profile: {
        about: freshProfile?.about ?? validation.sanitized.about,
        address: freshProfile?.address ?? validation.sanitized.address,
        description: freshProfile?.description ?? validation.sanitized.description,
        email: freshProfile?.email ?? validation.sanitized.email,
        vertical: freshProfile?.vertical ?? validation.sanitized.vertical,
        websites: freshProfile?.websites ?? validation.sanitized.websites ?? [],
        profilePictureUrl: freshProfile?.profilePictureUrl ?? null,
      },
      syncedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("[PATCH /api/whatsapp/profile Error]:", error);
    return NextResponse.json(
      { success: false, error: "An unexpected error occurred while saving." },
      { status: 500 },
    );
  }
}

export async function PUT(request: NextRequest) {
  return PATCH(request);
}
