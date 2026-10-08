import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import {
  getCatalogsByUserId,
  upsertCatalog,
  getActiveWabaCatalog,
  setWabaActiveCatalog,
} from "@/lib/db/queries/catalogs";
import {
  listOwnedCatalogs,
  getWabaConnectedCatalogs,
  connectCatalogToWaba,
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

    const effectiveUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(effectiveUserId);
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

    // 1. Identify connected catalog on WABA from live Meta Cloud API
    let connectedCatalogId: string | null = null;
    let wabaConnectedCatalogs: Array<{ id: string; name?: string; vertical?: string }> = [];

    if (credential.wabaId) {
      const wabaResult = await getWabaConnectedCatalogs(credential.wabaId, token);
      if (wabaResult.success && wabaResult.connectedCatalogs.length > 0) {
        wabaConnectedCatalogs = wabaResult.connectedCatalogs;
        connectedCatalogId = wabaResult.connectedCatalogs[0].id;
        // Keep active link synced in database
        await setWabaActiveCatalog(effectiveUserId, connectedCatalogId, credential.wabaId);
      }
    }

    // 2. If no direct WABA response, fallback to local DB active record
    if (!connectedCatalogId) {
      const localActive = await getActiveWabaCatalog(effectiveUserId);
      if (localActive) {
        connectedCatalogId = localActive.id;
      }
    }

    // 3. Discover catalogs from Meta if businessId or adAccountId or wabaId available
    const businessId = (credential as any).facebookPageId || (credential as any).adAccountId?.replace("act_", "") || credential.wabaId;
    let metaCatalogs: any[] = [];

    if (businessId) {
      const ownedResult = await listOwnedCatalogs(businessId, token);
      if (ownedResult.success) {
        metaCatalogs = ownedResult.catalogs;
      }
    }

    // 4. Also fetch local DB catalogs
    const localCatalogs = await getCatalogsByUserId(effectiveUserId);

    // 5. Connect by default: If WhatsApp account is connected but has no catalog linked yet,
    // automatically link the first available owned/local catalog by default
    if (!connectedCatalogId && credential.wabaId) {
      const candidate = metaCatalogs[0] || localCatalogs[0];
      if (candidate) {
        try {
          const linkResult = await connectCatalogToWaba(credential.wabaId, candidate.id, token);
          if (linkResult.success) {
            connectedCatalogId = candidate.id;
            await setWabaActiveCatalog(effectiveUserId, candidate.id, credential.wabaId);
          } else {
            // Default to candidate even if API warns, to establish default connection
            connectedCatalogId = candidate.id;
            await setWabaActiveCatalog(effectiveUserId, candidate.id, credential.wabaId);
          }
        } catch {
          connectedCatalogId = candidate.id;
        }
      }
    }

    // 6. Merge all catalogs: local records, owned Meta catalogs, and WABA connected catalogs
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
        userId: effectiveUserId,
        businessId: businessId || null,
        name: mc.name,
        vertical: mc.vertical || "commerce",
        productCount: mc.productCount || 0,
        isLinkedToWaba: isLinked,
        wabaId: isLinked ? credential.wabaId : null,
      });
    }

    for (const wc of wabaConnectedCatalogs) {
      const isLinked = wc.id === connectedCatalogId;
      const existing = catalogMap.get(wc.id);
      const name = wc.name || existing?.name || `WhatsApp Catalog ${wc.id}`;
      const vertical = wc.vertical || existing?.vertical || "commerce";
      const productCount = existing?.productCount || 0;

      catalogMap.set(wc.id, {
        id: wc.id,
        name,
        vertical,
        productCount,
        isLinkedToWaba: isLinked,
      });

      await upsertCatalog({
        id: wc.id,
        userId: effectiveUserId,
        businessId: businessId || null,
        name,
        vertical,
        productCount,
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
