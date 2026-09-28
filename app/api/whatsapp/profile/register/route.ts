import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  getWhatsAppPhoneDetails,
  registerWhatsAppPhoneNumber,
  parseMetaError,
} from "@/lib/meta/profile";
import { validateTwoFactorPin } from "@/lib/validations/profile";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/profile/register
 * Re-registers the WhatsApp Business Phone Number with Meta using the 6-digit PIN.
 * Required within 14 days after a display name change has been approved by Meta.
 */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Rate limiting: max 5 PIN attempts per 10 minutes
    const rateLimit = checkRateLimit(`phone_register:${user.id}`, {
      limit: 5,
      windowMs: 10 * 60 * 1000,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many registration attempts. Please wait 10 minutes before trying again.",
        },
        { status: 429 },
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential || !credential.phoneNumberId || !credential.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: "No active WhatsApp Business Account found. Please connect your account first.",
        },
        { status: 400 },
      );
    }

    const body = await request.json().catch(() => ({}));
    const validation = validateTwoFactorPin(body.pin);

    if (!validation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: validation.error || "Invalid 6-digit registration PIN.",
        },
        { status: 400 },
      );
    }

    // Call Meta API to register phone number
    await registerWhatsAppPhoneNumber(
      credential.phoneNumberId,
      credential.accessToken,
      validation.sanitized,
    );

    // Refresh phone details to reflect updated verified name
    let updatedPhoneDetails = null;
    try {
      updatedPhoneDetails = await getWhatsAppPhoneDetails(
        credential.phoneNumberId,
        credential.accessToken,
      );
    } catch {
      // Non-fatal if immediate refetch fails
    }

    return NextResponse.json({
      success: true,
      message:
        "Phone number re-registered successfully. Your new display name is now active on WhatsApp!",
      account: updatedPhoneDetails
        ? {
            id: updatedPhoneDetails.id,
            displayPhoneNumber: updatedPhoneDetails.displayPhoneNumber,
            verifiedName: updatedPhoneDetails.verifiedName,
            nameStatus: updatedPhoneDetails.nameStatus,
            newDisplayName: updatedPhoneDetails.newDisplayName,
            newNameStatus: updatedPhoneDetails.newNameStatus,
            qualityRating: updatedPhoneDetails.qualityRating,
            status: updatedPhoneDetails.status,
          }
        : undefined,
    });
  } catch (err) {
    const parsed = parseMetaError(err);
    console.error("[POST /api/whatsapp/profile/register Error]:", parsed.technicalMessage);

    return NextResponse.json(
      {
        success: false,
        error: parsed.userMessage,
        isTokenExpired: parsed.isTokenExpired,
      },
      { status: parsed.isTokenExpired ? 401 : 400 },
    );
  }
}
