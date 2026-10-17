import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  getCatalogProducts,
  createProductItemBatch,
  ProductInput,
} from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * GET /api/catalogs/[catalogId]/products
 * Returns paginated product items for the specified catalog.
 */
export async function GET(
  req: NextRequest,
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

    const { catalogId } = await context.params;
    if (!catalogId) {
      return NextResponse.json(
        { success: false, error: "Catalog ID is required." },
        { status: 400 }
      );
    }

    const tenantUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(tenantUserId);

    if (!credential || !credential.accessToken) {
      return NextResponse.json(
        { success: false, error: "WhatsApp credentials not found." },
        { status: 400 }
      );
    }

    const url = new URL(req.url);
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "50", 10), 100);
    const after = url.searchParams.get("after") || undefined;
    const forceRefresh = url.searchParams.get("refresh") === "true";

    const { products, paging } = await getCatalogProducts(
      catalogId,
      credential.accessToken,
      { limit, after, forceRefresh }
    );

    return NextResponse.json({
      success: true,
      catalogId,
      products,
      paging,
    });
  } catch (err: any) {
    console.error("[GET /api/catalogs/[catalogId]/products Error]:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to fetch products" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/catalogs/[catalogId]/products
 * Creates a new product item in the specified catalog using items_batch.
 */
export async function POST(
  req: NextRequest,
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

    const { catalogId } = await context.params;
    if (!catalogId) {
      return NextResponse.json(
        { success: false, error: "Catalog ID is required." },
        { status: 400 }
      );
    }

    const tenantUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(tenantUserId);

    if (!credential || !credential.accessToken) {
      return NextResponse.json(
        { success: false, error: "WhatsApp credentials not found." },
        { status: 400 }
      );
    }

    const body = await req.json();

    // Mandatory fields validation
    if (!body?.retailer_id?.trim()) {
      return NextResponse.json(
        { success: false, error: "Product SKU / Retailer ID is required." },
        { status: 400 }
      );
    }
    if (!body?.title?.trim()) {
      return NextResponse.json(
        { success: false, error: "Product Title is required." },
        { status: 400 }
      );
    }
    if (!body?.description?.trim()) {
      return NextResponse.json(
        { success: false, error: "Product Description is required." },
        { status: 400 }
      );
    }
    if (!body?.price?.toString().trim()) {
      return NextResponse.json(
        { success: false, error: "Product Price is required." },
        { status: 400 }
      );
    }
    if (!body?.currency?.trim()) {
      return NextResponse.json(
        { success: false, error: "Currency code (e.g. USD, INR) is required." },
        { status: 400 }
      );
    }
    if (!body?.image_link?.trim()) {
      return NextResponse.json(
        { success: false, error: "Product image URL is required." },
        { status: 400 }
      );
    }
    if (!body?.link?.trim()) {
      return NextResponse.json(
        { success: false, error: "Product website link is required." },
        { status: 400 }
      );
    }

    const productInput: ProductInput = {
      retailer_id: body.retailer_id.trim(),
      title: body.title.trim(),
      description: body.description.trim(),
      price: body.price.toString().trim(),
      currency: body.currency.trim().toUpperCase(),
      availability: body.availability || "in stock",
      condition: body.condition || "new",
      image_link: body.image_link.trim(),
      link: body.link.trim(),
      brand: body.brand?.trim(),
      category: body.category?.trim(),
    };

    const result = await createProductItemBatch(
      catalogId,
      productInput,
      credential.accessToken
    );

    return NextResponse.json({
      success: true,
      catalogId,
      handle: result.handle,
      product: productInput,
    });
  } catch (err: any) {
    console.error("[POST /api/catalogs/[catalogId]/products Error]:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to create product item" },
      { status: 500 }
    );
  }
}
