import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  uploadWhatsAppProfilePicture,
  deleteWhatsAppProfilePicture,
  getWhatsAppBusinessProfile,
  parseMetaError,
} from "@/lib/meta/profile";
import { validateProfilePictureFile } from "@/lib/validations/profile";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/profile/picture
 * Upload and update the WhatsApp Business Profile Picture via Meta Resumable Upload API directly.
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

    // Rate limit: max 5 picture uploads per minute
    const rateLimit = checkRateLimit(`profile_picture:${user.id}`, {
      limit: 5,
      windowMs: 60 * 1000,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many picture upload attempts. Please wait a minute.",
        },
        { status: 429 },
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (
      !credential ||
      !credential.phoneNumberId ||
      !credential.accessToken
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "No connected WhatsApp Business Account found.",
        },
        { status: 400 },
      );
    }

    const appId =
      process.env.META_APP_ID ||
      process.env.NEXT_PUBLIC_META_APP_ID ||
      process.env.FACEBOOK_APP_ID;

    if (!appId) {
      return NextResponse.json(
        {
          success: false,
          error: "Server configuration missing: META_APP_ID.",
        },
        { status: 500 },
      );
    }

    // Parse multipart/form-data
    const formData = await request.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "No image file provided." },
        { status: 400 },
      );
    }

    const mimeType = file.type || "image/jpeg";
    const sizeBytes = file.size;

    // Validate image format and size
    const fileValidation = validateProfilePictureFile(mimeType, sizeBytes);
    if (!fileValidation.isValid) {
      return NextResponse.json(
        { success: false, error: fileValidation.error },
        { status: 400 },
      );
    }

    // Convert file to buffer
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const fileName = file.name || "profile_picture.jpg";

    // Execute 2-step Resumable Upload + Profile picture update directly to Meta
    try {
      await uploadWhatsAppProfilePicture(
        credential.phoneNumberId,
        credential.accessToken,
        appId,
        buffer,
        mimeType,
        fileName,
      );

      // Fetch fresh profile picture URL directly from Meta
      const freshProfile = await getWhatsAppBusinessProfile(
        credential.phoneNumberId,
        credential.accessToken,
      );

      console.log("[AUDIT] PROFILE_PICTURE_UPDATED_META_DIRECT", {
        userId: user.id,
        phoneNumberId: credential.phoneNumberId,
        timestamp: new Date().toISOString(),
      });

      return NextResponse.json({
        success: true,
        message: "Profile picture updated successfully in Meta.",
        profilePictureUrl: freshProfile.profilePictureUrl || null,
      });
    } catch (metaErr) {
      const parsed = parseMetaError(metaErr);
      console.error("[Meta Profile Picture Upload Error]:", parsed.technicalMessage);

      return NextResponse.json(
        {
          success: false,
          error: parsed.userMessage,
          isTokenExpired: parsed.isTokenExpired,
        },
        { status: parsed.isTokenExpired ? 401 : 400 },
      );
    }
  } catch (error) {
    console.error("[POST /api/whatsapp/profile/picture Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: "An unexpected error occurred while uploading the profile picture.",
      },
      { status: 500 },
    );
  }
}

/**
 * DELETE /api/whatsapp/profile/picture
 * Removes the WhatsApp Business Profile Picture directly in Meta Cloud API.
 */
export async function DELETE() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 },
      );
    }

    // Rate limit: max 10 picture remove attempts per minute
    const rateLimit = checkRateLimit(`profile_picture_delete:${user.id}`, {
      limit: 10,
      windowMs: 60 * 1000,
    });
    if (!rateLimit.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: "Too many picture removal attempts. Please wait a minute.",
        },
        { status: 429 },
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (
      !credential ||
      !credential.phoneNumberId ||
      !credential.accessToken
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "No connected WhatsApp Business Account found.",
        },
        { status: 400 },
      );
    }

    try {
      // Attempt Meta Graph API delete/cleanup directly
      const deleteResult = await deleteWhatsAppProfilePicture(
        credential.phoneNumberId,
        credential.accessToken,
      );

      console.log("[AUDIT] PROFILE_PICTURE_REMOVED_META_DIRECT", {
        userId: user.id,
        phoneNumberId: credential.phoneNumberId,
        timestamp: new Date().toISOString(),
      });

      return NextResponse.json({
        success: true,
        message: "Profile picture removed successfully from Meta.",
        profilePictureUrl: null,
        metaNote: deleteResult.metaNote,
      });
    } catch (metaErr) {
      const parsed = parseMetaError(metaErr);
      console.error("[Meta Profile Picture Delete Error]:", parsed.technicalMessage);

      return NextResponse.json(
        {
          success: false,
          error: parsed.userMessage,
          isTokenExpired: parsed.isTokenExpired,
        },
        { status: parsed.isTokenExpired ? 401 : 400 },
      );
    }
  } catch (error) {
    console.error("[DELETE /api/whatsapp/profile/picture Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: "An unexpected error occurred while removing the profile picture.",
      },
      { status: 500 },
    );
  }
}
