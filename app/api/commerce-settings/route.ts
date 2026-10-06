import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
  updateBusinessCredentials,
} from "@/lib/db/queries/business-credentials";
import {
  getPhoneCommerceSettings,
  updatePhoneCommerceSettings,
} from "@/lib/meta/commerce-settings";

export const dynamic = "force-dynamic";

/**
 * GET /api/commerce-settings
 * Reads WhatsApp commerce settings for the tenant's primary phone number.
 */
export async function GET() {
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
    if (!credential || !credential.phoneNumberId) {
      return NextResponse.json(
        {
          success: false,
          error: "Phone number not configured. Please connect WhatsApp Business Account.",
        },
        { status: 400 }
      );
    }

    const token = getEffectiveMetaAdsToken(credential) || credential.accessToken;
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Access Token missing.",
        },
        { status: 400 }
      );
    }

    // Attempt live fetch from Meta
    const metaResult = await getPhoneCommerceSettings(
      credential.phoneNumberId,
      token
    );

    let isCartEnabled = credential.isCartEnabled;
    let isCatalogVisible = credential.isCatalogVisible;

    if (metaResult.success) {
      isCartEnabled = metaResult.isCartEnabled;
      isCatalogVisible = metaResult.isCatalogVisible;

      // Sync local DB if changed
      if (
        isCartEnabled !== credential.isCartEnabled ||
        isCatalogVisible !== credential.isCatalogVisible
      ) {
        await updateBusinessCredentials(credential.id, {
          isCartEnabled,
          isCatalogVisible,
        });
      }
    }

    return NextResponse.json({
      success: true,
      phoneNumberId: credential.phoneNumberId,
      isCartEnabled,
      isCatalogVisible,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to retrieve commerce settings",
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/commerce-settings
 * Updates WhatsApp commerce settings on Meta and synchronizes the local database.
 */
export async function POST(request: NextRequest) {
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
    if (!credential || !credential.phoneNumberId) {
      return NextResponse.json(
        {
          success: false,
          error: "Phone number not configured. Please connect WhatsApp Business Account.",
        },
        { status: 400 }
      );
    }

    const token = getEffectiveMetaAdsToken(credential) || credential.accessToken;
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Access Token missing.",
        },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { isCartEnabled, isCatalogVisible } = body;

    const payload: { isCartEnabled?: boolean; isCatalogVisible?: boolean } = {};
    if (typeof isCartEnabled === "boolean") {
      payload.isCartEnabled = isCartEnabled;
    }
    if (typeof isCatalogVisible === "boolean") {
      payload.isCatalogVisible = isCatalogVisible;
    }

    // Call Meta to update commerce settings
    const metaResult = await updatePhoneCommerceSettings(
      credential.phoneNumberId,
      token,
      payload
    );

    if (!metaResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: metaResult.error || "Failed to update commerce settings on Meta.",
        },
        { status: 400 }
      );
    }

    // Update local database record
    await updateBusinessCredentials(credential.id, {
      isCartEnabled: metaResult.isCartEnabled,
      isCatalogVisible: metaResult.isCatalogVisible,
    });

    return NextResponse.json({
      success: true,
      message: "Commerce settings updated successfully.",
      phoneNumberId: credential.phoneNumberId,
      isCartEnabled: metaResult.isCartEnabled,
      isCatalogVisible: metaResult.isCatalogVisible,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to update commerce settings",
      },
      { status: 500 }
    );
  }
}
