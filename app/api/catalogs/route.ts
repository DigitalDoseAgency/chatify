import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import {
  getCatalogsByUserId,
  upsertCatalog,
  getActiveWabaCatalog,
} from "@/lib/db/queries/catalogs";
import {
  listOwnedCatalogs,
  getWabaConnectedCatalogs,
} from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * GET /api/catalogs
 * Retrieves all accessible product catalogs for the tenant.
 * Queries Meta Graph API v26.0 for owned catalogs and connected WABA catalog.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in.", catalogs: [] },
        { status: 401 }
      );
    }

    if (user.role === "agent") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Business access required.", catalogs: [] },
        { status: 403 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential) {
      return NextResponse.json(
        {
          success: false,
          error: "Business credentials not configured. Please connect WhatsApp Business Account.",
          catalogs: [],
        },
        { status: 400 }
      );
    }

    const token = getEffectiveMetaAdsToken(credential) || credential.accessToken;
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Access Token missing. Please authenticate with Meta.",
          catalogs: [],
        },
        { status: 400 }
      );
    }

    // Identify connected catalog on WABA
    let connectedCatalogId: string | null = null;
    if (credential.wabaId) {
      const wabaResult = await getWabaConnectedCatalogs(credential.wabaId, token);
      if (wabaResult.success && wabaResult.connectedCatalogs.length > 0) {
        connectedCatalogId = wabaResult.connectedCatalogs[0].id;
      }
    }

    // If no direct WABA response, fallback to local DB active record
    if (!connectedCatalogId) {
      const localActive = await getActiveWabaCatalog(user.id);
      if (localActive) {
        connectedCatalogId = localActive.id;
      }
    }

    // Discover catalogs from Meta if businessId or adAccountId or me/businesses available
    const businessId = (credential as any).facebookPageId || (credential as any).adAccountId?.replace("act_", "") || credential.wabaId;
    let metaCatalogs: any[] = [];

    if (businessId) {
      const ownedResult = await listOwnedCatalogs(businessId, token);
      if (ownedResult.success) {
        metaCatalogs = ownedResult.catalogs;
      }
    }

    // Also fetch local DB catalogs
    const localCatalogs = await getCatalogsByUserId(user.id);

    // Merge meta catalogs with local records and upsert new ones
    const catalogMap = new Map<string, any>();

    for (const loc of localCatalogs) {
      catalogMap.set(loc.id, {
        id: loc.id,
        name: loc.name,
        vertical: loc.vertical,
        productCount: loc.productCount,
        isLinkedToWaba: loc.id === connectedCatalogId,
      });
    }

    for (const mc of metaCatalogs) {
      const isLinked = mc.id === connectedCatalogId;
      catalogMap.set(mc.id, {
        id: mc.id,
        name: mc.name,
        vertical: mc.vertical,
        productCount: mc.productCount,
        isLinkedToWaba: isLinked,
      });

      // Cache / persist discovered catalog
      await upsertCatalog({
        id: mc.id,
        userId: user.id,
        businessId: businessId || null,
        name: mc.name,
        vertical: mc.vertical || "commerce",
        productCount: mc.productCount || 0,
        isLinkedToWaba: isLinked,
        wabaId: isLinked ? credential.wabaId : null,
      });
    }

    const catalogsList = Array.from(catalogMap.values());

    return NextResponse.json({
      success: true,
      catalogs: catalogsList,
      connectedCatalogId,
      wabaId: credential.wabaId || null,
      phoneNumberId: credential.phoneNumberId || null,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to retrieve catalogs",
        catalogs: [],
      },
      { status: 500 }
    );
  }
}
