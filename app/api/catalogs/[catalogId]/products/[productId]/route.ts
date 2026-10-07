import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import {
  getProductById,
  upsertCatalogProductsBatch,
  deleteProductById,
} from "@/lib/db/queries/catalog-products";
import { dispatchItemsBatch } from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/catalogs/[catalogId]/products/[productId]
 * Updates an existing catalog product via Meta Graph API v26.0 items_batch.
 */
export async function PATCH(
  request: NextRequest,
  context: {
    params: Promise<{ catalogId: string; productId: string }>;
  }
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
    const productId = resolvedParams.productId?.trim();

    if (!catalogId || !productId) {
      return NextResponse.json(
        { success: false, error: "Missing catalogId or productId in path." },
        { status: 400 }
      );
    }

    const existingProduct = await getProductById(productId, user.id);
    if (!existingProduct) {
      return NextResponse.json(
        { success: false, error: "Product not found." },
        { status: 404 }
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
      name,
      description,
      price,
      currency,
      imageUrl,
      url,
      availability,
      condition,
      brand,
      category,
    } = body;

    const updatedData: any = {};
    if (name !== undefined) updatedData.name = name.trim();
    if (description !== undefined) updatedData.description = description?.trim() || null;
    if (price !== undefined) updatedData.price = String(price);
    if (currency !== undefined) updatedData.currency = String(currency).trim().toUpperCase();
    if (imageUrl !== undefined) updatedData.image_url = imageUrl.trim();
    if (url !== undefined) updatedData.url = url?.trim() || null;
    if (availability !== undefined) updatedData.availability = availability.trim();
    if (condition !== undefined) updatedData.condition = condition.trim();
    if (brand !== undefined) updatedData.brand = brand?.trim() || null;
    if (category !== undefined) updatedData.category = category?.trim() || null;

    // Dispatch UPDATE to Meta
    const batchResult = await dispatchItemsBatch(catalogId, token, [
      {
        method: "UPDATE",
        retailer_id: existingProduct.retailerId,
        data: updatedData,
      },
    ]);

    if (!batchResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: batchResult.error || "Failed to update product on Meta.",
        },
        { status: 400 }
      );
    }

    // Persist changes locally
    const mergedProduct = {
      ...existingProduct,
      name: updatedData.name ?? existingProduct.name,
      description: updatedData.description !== undefined ? updatedData.description : existingProduct.description,
      price: updatedData.price ?? existingProduct.price,
      currency: updatedData.currency ?? existingProduct.currency,
      imageUrl: updatedData.image_url ?? existingProduct.imageUrl,
      url: updatedData.url !== undefined ? updatedData.url : existingProduct.url,
      availability: updatedData.availability ?? existingProduct.availability,
      condition: updatedData.condition ?? existingProduct.condition,
      brand: updatedData.brand !== undefined ? updatedData.brand : existingProduct.brand,
      category: updatedData.category !== undefined ? updatedData.category : existingProduct.category,
    };

    await upsertCatalogProductsBatch([mergedProduct]);

    return NextResponse.json({
      success: true,
      message: "Product updated successfully via Meta Items Batch API.",
      product: mergedProduct,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to update product" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/catalogs/[catalogId]/products/[productId]
 * Deletes a product from the Meta Catalog via items_batch and removes it locally.
 */
export async function DELETE(
  request: NextRequest,
  context: {
    params: Promise<{ catalogId: string; productId: string }>;
  }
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
    const productId = resolvedParams.productId?.trim();

    if (!catalogId || !productId) {
      return NextResponse.json(
        { success: false, error: "Missing catalogId or productId in path." },
        { status: 400 }
      );
    }

    const existingProduct = await getProductById(productId, user.id);
    if (!existingProduct) {
      return NextResponse.json(
        { success: false, error: "Product not found." },
        { status: 404 }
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

    // Call Meta Items Batch API with DELETE
    const batchResult = await dispatchItemsBatch(catalogId, token, [
      {
        method: "DELETE",
        retailer_id: existingProduct.retailerId,
      },
    ]);

    if (!batchResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: batchResult.error || "Failed to delete product from Meta.",
        },
        { status: 400 }
      );
    }

    // Delete locally
    await deleteProductById(productId, user.id);

    // Decrement catalog total count
    try {
      const { getCatalogById, upsertCatalog } = await import("@/lib/db/queries/catalogs");
      const localCatalog = await getCatalogById(catalogId, user.id);
      if (localCatalog && localCatalog.productCount > 0) {
        await upsertCatalog({
          id: catalogId,
          userId: user.id,
          name: localCatalog.name,
          productCount: localCatalog.productCount - 1,
        });
      }
    } catch (e) {
      console.warn("[Products API]: Could not decrement catalog productCount:", e);
    }

    return NextResponse.json({
      success: true,
      message: "Product deleted successfully from Meta catalog.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to delete product" },
      { status: 500 }
    );
  }
}
