import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  updateCommerceSettings,
} from "@/lib/db/queries/business-credentials";
import {
  switchWabaCatalog,
  getBusinessPortfolioId,
} from "@/lib/meta/catalog";
import { getWabaPhoneNumbers } from "@/lib/meta/client";

export const dynamic = "force-dynamic";

/**
 * POST /api/catalogs/switch
 * Atomically switches the Active Storefront Catalog on WABA and syncs phone settings.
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

    if (!credential || !credential.wabaId || !credential.accessToken) {
      return NextResponse.json(
        { success: false, error: "WhatsApp Business Account not connected." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const newCatalogId = body?.catalogId?.trim();

    if (!newCatalogId) {
      return NextResponse.json(
        { success: false, error: "Target catalog ID is required." },
        { status: 400 }
      );
    }

    // Resolve verified phone numbers under this WABA to sync commerce settings
    const verifiedPhoneIds: string[] = [];
    try {
      const numbers = await getWabaPhoneNumbers(
        credential.wabaId,
        credential.accessToken
      );
      for (const phone of numbers) {
        if (phone.id) verifiedPhoneIds.push(phone.id);
      }
    } catch (e) {
      console.warn("[POST /api/catalogs/switch] Failed to fetch WABA phone numbers:", e);
      if (credential.phoneNumberId) {
        verifiedPhoneIds.push(credential.phoneNumberId);
      }
    }

    const businessId = await getBusinessPortfolioId(
      credential.wabaId,
      credential.accessToken
    );

    // Atomically unlink old catalog, link new catalog, and sync phone commerce settings
    const switchResult = await switchWabaCatalog({
      wabaId: credential.wabaId,
      currentCatalogId: credential.selectedCatalogId,
      newCatalogId,
      accessToken: credential.accessToken,
      businessId: businessId || undefined,
      verifiedPhoneNumbers: verifiedPhoneIds,
    });

    // Update tenant database record
    await updateCommerceSettings(tenantUserId, {
      selectedCatalogId: newCatalogId,
      isCatalogVisible: true,
      isCartEnabled: true,
    });

    return NextResponse.json({
      success: true,
      catalogId: switchResult.catalogId,
      message: "Successfully switched active storefront catalog.",
    });
  } catch (err: any) {
    console.error("[POST /api/catalogs/switch Error]:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to switch catalog" },
      { status: 500 }
    );
  }
}
