import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  getWhatsAppPhoneDetails,
  updateWhatsAppDisplayName,
  parseMetaError,
} from "@/lib/meta/profile";
import { validateDisplayName } from "@/lib/validations/profile";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * GET /api/whatsapp/profile/display-name
 * Returns the current verified name, approval status, and pending display name.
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

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential || !credential.phoneNumberId || !credential.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: "No active WhatsApp Business Account found.",
        },
        { status: 400 },
      );
    }

    const phoneDetails = await getWhatsAppPhoneDetails(
      credential.phoneNumberId,
      credential.accessToken,
    );

    return NextResponse.json({
      success: true,
      account: {
        id: phoneDetails.id,
        displayPhoneNumber: phoneDetails.displayPhoneNumber,
        verifiedName: phoneDetails.verifiedName,
        nameStatus: phoneDetails.nameStatus,
        newDisplayName: phoneDetails.newDisplayName,
        newNameStatus: phoneDetails.newNameStatus,
        qualityRating: phoneDetails.qualityRating,
        status: phoneDetails.status,
      },
    });
  } catch (err) {
    const parsed = parseMetaError(err);
    return NextResponse.json(
      {
        success: false,
        error: parsed.userMessage,
        isTokenExpired: parsed.isTokenExpired,
      },
      { status: parsed.isTokenExpired ? 401 : 500 },
    );
  }
}

/**
 * POST /api/whatsapp/profile/display-name
 * Submits a new display name to Meta for verification.
 * Meta allows up to 10 display name changes per 30-day period.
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

    // Rate limiting: max 5 requests per 10 minutes to prevent abuse
    const rateLimit = checkRateLimit(`display_name_update:${user.id}`, {
      limit: 5,
      windowMs: 10 * 60 * 1000,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Rate limit exceeded. Meta allows up to 10 changes per 30 days. Please wait before submitting again.",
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
    const validation = validateDisplayName(body.newDisplayName);

    if (!validation.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: validation.error || "Invalid display name.",
        },
        { status: 400 },
      );
    }

    // Call Meta API to update display name
    await updateWhatsAppDisplayName(
      credential.phoneNumberId,
      credential.accessToken,
      validation.sanitized,
    );

    // Fetch refreshed phone details after update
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
      message: `Display name "${validation.sanitized}" submitted successfully to Meta for review.`,
      account: updatedPhoneDetails
        ? {
            id: updatedPhoneDetails.id,
            displayPhoneNumber: updatedPhoneDetails.displayPhoneNumber,
            verifiedName: updatedPhoneDetails.verifiedName,
            nameStatus: updatedPhoneDetails.nameStatus,
            newDisplayName: updatedPhoneDetails.newDisplayName || validation.sanitized,
            newNameStatus: updatedPhoneDetails.newNameStatus || "PENDING_REVIEW",
            qualityRating: updatedPhoneDetails.qualityRating,
            status: updatedPhoneDetails.status,
          }
        : {
            newDisplayName: validation.sanitized,
            newNameStatus: "PENDING_REVIEW",
          },
    });
  } catch (err) {
    const parsed = parseMetaError(err);
    console.error("[POST /api/whatsapp/profile/display-name Error]:", parsed.technicalMessage);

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
