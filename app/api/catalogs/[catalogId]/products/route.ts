import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import {
  getProductsByCatalogId,
  upsertCatalogProductsBatch,
} from "@/lib/db/queries/catalog-products";
import { dispatchItemsBatch } from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * GET /api/catalogs/[catalogId]/products
 * Queries cached products for a catalog with search and availability filter.
 */
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ catalogId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in.", products: [] },
        { status: 401 }
      );
    }

    const resolvedParams = await Promise.resolve(context.params);
    const catalogId = resolvedParams.catalogId?.trim();
    if (!catalogId) {
      return NextResponse.json(
        { success: false, error: "Missing catalogId in path.", products: [] },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || undefined;
    const availability = searchParams.get("availability") || undefined;
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!, 10) : 50;
    const offset = searchParams.get("offset") ? parseInt(searchParams.get("offset")!, 10) : 0;

    const products = await getProductsByCatalogId(catalogId, user.id, {
      search,
      availability,
      limit,
      offset,
    });

    return NextResponse.json({
      success: true,
      catalogId,
      products,
      count: products.length,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to retrieve products",
        products: [],
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/catalogs/[catalogId]/products
 * Creates or upserts a product in the Meta Catalog using Graph API v26.0 items_batch.
 */
export async function POST(
  request: NextRequest,
  context: { params: Promise<{ catalogId: string }> }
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

    const body = await request.json().catch(() => ({}));
    const {
      retailerId,
      name,
      description,
      price,
      currency = "USD",
      imageUrl,
      url,
      availability = "in stock",
      condition = "new",
      brand,
      category,
    } = body;

    // Validate required fields
    if (!retailerId?.trim() || !name?.trim() || price === undefined || !imageUrl?.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing required product fields: retailerId, name, price, and imageUrl are required.",
        },
        { status: 400 }
      );
    }

    const cleanRetailerId = retailerId.trim();
    const cleanName = name.trim();
    const cleanPrice = String(price);
    const cleanCurrency = String(currency).trim().toUpperCase();
    const cleanImageUrl = imageUrl.trim();

    if (!cleanImageUrl.startsWith("https://")) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid image URL: Meta requires a secure, publicly accessible HTTPS image URL.",
        },
        { status: 400 }
      );
    }

    if (!/^[A-Z]{3}$/.test(cleanCurrency)) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid currency code: Must be a valid 3-letter ISO 4217 code (e.g. USD, INR, EUR).",
        },
        { status: 400 }
      );
    }

    // Call Meta Items Batch API (v26.0)
    const batchResult = await dispatchItemsBatch(catalogId, token, [
      {
        method: "CREATE",
        retailer_id: cleanRetailerId,
        data: {
          name: cleanName,
          description: description?.trim() || null,
          price: cleanPrice,
          currency: cleanCurrency,
          image_url: cleanImageUrl,
          url: url?.trim() || null,
          availability: availability?.trim() || "in stock",
          condition: condition?.trim() || "new",
          brand: brand?.trim() || null,
          category: category?.trim() || null,
        },
      },
    ]);

    if (!batchResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: batchResult.error || "Failed to create product on Meta.",
        },
        { status: 400 }
      );
    }

    // Persist locally
    const productId = `prod_${cleanRetailerId.toLowerCase().replace(/[^a-z0-9_-]/g, "_")}`;
    const newProduct = {
      id: productId,
      catalogId,
      userId: user.id,
      retailerId: cleanRetailerId,
      name: cleanName,
      description: description?.trim() || null,
      price: cleanPrice,
      currency: cleanCurrency,
      imageUrl: cleanImageUrl,
      url: url?.trim() || null,
      availability: availability?.trim() || "in stock",
      condition: condition?.trim() || "new",
      brand: brand?.trim() || null,
      category: category?.trim() || null,
    };

    await upsertCatalogProductsBatch([newProduct]);

    // Update catalog total count
    try {
      const { getCatalogById, upsertCatalog } = await import("@/lib/db/queries/catalogs");
      const localCatalog = await getCatalogById(catalogId, user.id);
      if (localCatalog) {
        await upsertCatalog({
          id: catalogId,
          userId: user.id,
          name: localCatalog.name,
          productCount: (localCatalog.productCount || 0) + 1,
        });
      }
    } catch (e) {
      console.warn("[Products API]: Could not update catalog productCount:", e);
    }

    return NextResponse.json({
      success: true,
      message: "Product created successfully via Meta Items Batch API.",
      product: newProduct,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to create product" },
      { status: 500 }
    );
  }
}

