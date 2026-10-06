import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import {
  getCatalogById,
  upsertCatalog,
} from "@/lib/db/queries/catalogs";
import { upsertCatalogProductsBatch } from "@/lib/db/queries/catalog-products";
import { fetchCatalogProducts } from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * POST /api/catalogs/[catalogId]/sync
 * Synchronizes product inventory from Meta Graph API v26.0 into PostgreSQL.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ catalogId: string }> | { catalogId: string } }
) {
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

    const resolvedParams = await Promise.resolve(context.params);
    const catalogId = resolvedParams.catalogId?.trim();
    if (!catalogId) {
      return NextResponse.json(
        { success: false, error: "Missing catalogId in path." },
        { status: 400 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential) {
      return NextResponse.json(
        { success: false, error: "Business credentials not configured." },
        { status: 400 }
      );
    }

    const token = getEffectiveMetaAdsToken(credential) || credential.accessToken;
    if (!token) {
      return NextResponse.json(
        { success: false, error: "Meta Access Token missing." },
        { status: 400 }
      );
    }

    // Verify catalog exists or can be accessed
    const localCatalog = await getCatalogById(catalogId, user.id);

    // Fetch products from Meta Graph API v26.0
    const metaResult = await fetchCatalogProducts(catalogId, token, { limit: 100 });
    if (!metaResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: metaResult.error || "Failed to fetch products from Meta.",
        },
        { status: 400 }
      );
    }

    const rawProducts = metaResult.products || [];

    // Map and transform into local schema records
    const productRecords = rawProducts.map((p: any) => ({
      id: p.id,
      catalogId,
      userId: user.id,
      retailerId: p.retailer_id || p.id,
      name: p.name || "Untitled Product",
      description: p.description || null,
      price: String(p.price || "0"),
      currency: p.currency || "USD",
      imageUrl: p.image_url || "",
      url: p.url || null,
      availability: p.availability || "in stock",
      condition: p.condition || "new",
      brand: p.brand || null,
      category: p.category || null,
    }));

    // Upsert into database
    const syncedCount = await upsertCatalogProductsBatch(productRecords);

    // Update catalog total count
    await upsertCatalog({
      id: catalogId,
      userId: user.id,
      name: localCatalog?.name || `Catalog ${catalogId}`,
      productCount: syncedCount,
    });

    return NextResponse.json({
      success: true,
      message: `Successfully synchronized ${syncedCount} products from Meta.`,
      catalogId,
      syncedCount,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to sync catalog products",
      },
      { status: 500 }
    );
  }
}
