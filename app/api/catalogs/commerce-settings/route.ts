import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  updateCommerceSettings,
} from "@/lib/db/queries/business-credentials";
import {
  getWhatsAppCommerceSettings,
  updateWhatsAppCommerceSettings,
  getConnectedWabaCatalog,
} from "@/lib/meta/catalog";
import { getWabaPhoneNumbers } from "@/lib/meta/client";

export const dynamic = "force-dynamic";

/**
 * GET /api/catalogs/commerce-settings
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

    const tenantUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(tenantUserId);

    if (!credential || !credential.phoneNumberId || !credential.accessToken) {
      return NextResponse.json({
        success: true,
        settings: {
          is_cart_enabled: credential?.isCartEnabled ?? true,
          is_catalog_visible: credential?.isCatalogVisible ?? true,
        },
      });
    }

    const url = new URL(req.url);
    const targetPhoneId = url.searchParams.get("phone_number_id") || credential.phoneNumberId;

    const settings = await getWhatsAppCommerceSettings(
      targetPhoneId,
      credential.accessToken
    );

    return NextResponse.json({
      success: true,
      settings,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to fetch commerce settings" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/catalogs/commerce-settings
 * Toggles is_cart_enabled and/or is_catalog_visible on Meta and in DB.
 * Validates catalog connection prerequisite and supports multi-phone sync.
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

    const tenantUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(tenantUserId);

    if (!credential || !credential.phoneNumberId || !credential.accessToken) {
      return NextResponse.json(
        { success: false, error: "WhatsApp credentials not configured." },
        { status: 400 }
      );
    }

    const accessToken = credential.accessToken;
    const body = await req.json();
    const isCartEnabled =
      typeof body.is_cart_enabled === "boolean" ? body.is_cart_enabled : undefined;
    const isCatalogVisible =
      typeof body.is_catalog_visible === "boolean" ? body.is_catalog_visible : undefined;
    const syncAllPhoneNumbers = Boolean(body.sync_all_phone_numbers || body.syncAllPhoneNumbers);
    const targetPhoneNumberId = (body.phone_number_id || body.phoneNumberId || credential.phoneNumberId) as string;

    const forceLocal = Boolean(body.force_local || body.forceLocal);

    // Prerequisite Guard: Cannot make catalog visible if no active catalog is attached to WABA
    if (isCatalogVisible === true) {
      let activeCatalogId = credential.selectedCatalogId;
      if (!activeCatalogId && credential.wabaId) {
        const activeWabaCatalog = await getConnectedWabaCatalog(
          credential.wabaId,
          accessToken
        );
        activeCatalogId = activeWabaCatalog?.id || null;
      }

      if (!activeCatalogId) {
        return NextResponse.json(
          {
            success: false,
            error:
              "Cannot enable storefront catalog visibility because no product catalog is connected to this WhatsApp Business Account. Please link a catalog first.",
          },
          { status: 400 }
        );
      }
    }

    // 1. Update on Meta phone number(s) unless forceLocal is requested
    let metaSynced = false;
    let metaWarning: string | null = null;

    if (!forceLocal) {
      try {
        if (syncAllPhoneNumbers && credential.wabaId) {
          const phoneNumbers = await getWabaPhoneNumbers(
            credential.wabaId,
            accessToken
          );
          const phoneIds =
            phoneNumbers && phoneNumbers.length > 0
              ? phoneNumbers.map((p: any) => p.id)
              : [targetPhoneNumberId];

          await Promise.all(
            phoneIds.map((phoneId: string) =>
              updateWhatsAppCommerceSettings(
                phoneId,
                {
                  is_cart_enabled: isCartEnabled,
                  is_catalog_visible: isCatalogVisible,
                },
                accessToken
              )
            )
          );
        } else {
          await updateWhatsAppCommerceSettings(
            targetPhoneNumberId,
            {
              is_cart_enabled: isCartEnabled,
              is_catalog_visible: isCatalogVisible,
            },
            accessToken
          );
        }
        metaSynced = true;
      } catch (metaErr: any) {
        const isPermission =
          metaErr.message?.includes("#10") ||
          metaErr.message?.toLowerCase().includes("permission") ||
          metaErr.message?.toLowerCase().includes("asset assignment");

        console.warn(
          `[POST /api/catalogs/commerce-settings] Meta WhatsApp Cloud API sync issue for tenant ${tenantUserId}:`,
          metaErr.message
        );

        if (isPermission) {
          metaWarning =
            metaErr.message ||
            "(#10) Application does not have permission for this action. Your Meta access token requires 'whatsapp_business_management' permission and Full Control (Manage WABA) asset assignment in Meta Business Suite.";
        } else {
          metaWarning = metaErr.message || "Meta WhatsApp sync could not be completed.";
        }
      }
    }

    // 2. Persist in database so portal state remains intact
    await updateCommerceSettings(tenantUserId, {
      isCartEnabled,
      isCatalogVisible,
    });

    return NextResponse.json({
      success: true,
      meta_synced: metaSynced,
      warning:
        metaWarning ||
        (forceLocal
          ? "Commerce settings saved locally in portal. Meta WhatsApp sync was bypassed."
          : undefined),
      settings: {
        is_cart_enabled: isCartEnabled ?? credential.isCartEnabled,
        is_catalog_visible: isCatalogVisible ?? credential.isCatalogVisible,
      },
    });
  } catch (err: any) {
    const isPermissionError =
      err.message?.includes("#10") ||
      err.message?.toLowerCase().includes("permission") ||
      err.message?.toLowerCase().includes("asset assignment");

    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to update commerce settings",
        code: isPermissionError ? 10 : undefined,
        can_save_locally: isPermissionError,
      },
      { status: isPermissionError ? 403 : 500 }
    );
  }
}
