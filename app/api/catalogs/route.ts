import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  checkCatalogPermission,
  getBusinessPortfolioId,
  getAccessibleCatalogs,
  getConnectedWabaCatalog,
  createCatalog,
  getWhatsAppCommerceSettings,
} from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * GET /api/catalogs
 * Returns accessible catalogs, active storefront catalog, and permission status.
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

    if (!credential || !credential.wabaId || !credential.accessToken) {
      return NextResponse.json(
        {
          success: false,
          error: "WhatsApp Business Account not connected. Please connect in Settings.",
          isConfigured: false,
        },
        { status: 400 }
      );
    }

    const url = new URL(req.url);
    const forceRefresh = url.searchParams.get("refresh") === "true";

    // 1. Check token permissions (catalog_management)
    const permissionStatus = await checkCatalogPermission(credential.accessToken);

    // 2. Resolve Business Portfolio ID
    const businessId = await getBusinessPortfolioId(
      credential.wabaId,
      credential.accessToken
    );

    // 3. Resolve active catalog currently connected to WABA
    const activeWabaCatalog = await getConnectedWabaCatalog(
      credential.wabaId,
      credential.accessToken,
      forceRefresh
    );

    // 4. Fetch all accessible catalogs under the business portfolio
    const catalogs = businessId
      ? await getAccessibleCatalogs(businessId, credential.accessToken, forceRefresh)
      : [];

    // Mark active catalog
    const effectiveActiveId = activeWabaCatalog?.id || credential.selectedCatalogId || null;
    const enrichedCatalogs = catalogs.map((cat) => ({
      ...cat,
      is_active: cat.id === effectiveActiveId,
    }));

    // If active catalog wasn't in the accessible list, include it
    if (activeWabaCatalog && !enrichedCatalogs.some((c) => c.id === activeWabaCatalog.id)) {
      enrichedCatalogs.unshift({
        ...activeWabaCatalog,
        is_active: true,
      });
    }

    // 5. Fetch Commerce Settings
    let commerceSettings = {
      is_cart_enabled: credential.isCartEnabled,
      is_catalog_visible: credential.isCatalogVisible,
    };

    if (credential.phoneNumberId) {
      try {
        commerceSettings = await getWhatsAppCommerceSettings(
          credential.phoneNumberId,
          credential.accessToken
        );
      } catch {
        // Fall back to database values
      }
    }

    return NextResponse.json({
      success: true,
      businessId,
      catalogs: enrichedCatalogs,
      activeCatalog: activeWabaCatalog,
      selectedCatalogId: effectiveActiveId,
      hasCatalogPermission: permissionStatus.hasPermission,
      grantedScopes: permissionStatus.grantedScopes,
      missingScopes: permissionStatus.missingScopes,
      commerceSettings,
    });
  } catch (err: any) {
    console.error("[GET /api/catalogs Error]:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to load catalogs" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/catalogs
 * Creates a new Product Catalog under the business portfolio.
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
    const name = body?.name?.trim();

    if (!name) {
      return NextResponse.json(
        { success: false, error: "Catalog name is required." },
        { status: 400 }
      );
    }

    const businessId = await getBusinessPortfolioId(
      credential.wabaId,
      credential.accessToken
    );

    if (!businessId) {
      return NextResponse.json(
        {
          success: false,
          error: "Could not resolve Meta Business Portfolio ID for this account.",
        },
        { status: 400 }
      );
    }

    const result = await createCatalog(
      businessId,
      name,
      credential.accessToken
    );

    return NextResponse.json({
      success: true,
      id: result.id,
      name,
    });
  } catch (err: any) {
    console.error("[POST /api/catalogs Error]:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to create catalog" },
      { status: 500 }
    );
  }
}
