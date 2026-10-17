import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  updateProductItem,
  deleteProductItem,
  ProductInput,
} from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/catalogs/[catalogId]/products/[productId]
 * Updates product item attributes.
 */
export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ catalogId: string; productId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const { catalogId, productId } = await context.params;
    if (!catalogId || !productId) {
      return NextResponse.json(
        { success: false, error: "Catalog ID and Product ID are required." },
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
    const updateData: Partial<ProductInput> = {};

    if (body.title) updateData.title = body.title.trim();
    if (body.description) updateData.description = body.description.trim();
    if (body.price) updateData.price = body.price.toString().trim();
    if (body.currency) updateData.currency = body.currency.trim().toUpperCase();
    if (body.availability) updateData.availability = body.availability;
    if (body.condition) updateData.condition = body.condition;
    if (body.link) updateData.link = body.link.trim();
    if (body.image_link) updateData.image_link = body.image_link.trim();
    if (body.brand) updateData.brand = body.brand.trim();

    await updateProductItem(
      productId,
      updateData,
      credential.accessToken,
      catalogId
    );

    return NextResponse.json({
      success: true,
      productId,
      updated: updateData,
    });
  } catch (err: any) {
    console.error("[PATCH /api/catalogs/[catalogId]/products/[productId] Error]:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to update product item" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/catalogs/[catalogId]/products/[productId]
 * Deletes a product item from Meta.
 */
export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ catalogId: string; productId: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const { catalogId, productId } = await context.params;
    if (!catalogId || !productId) {
      return NextResponse.json(
        { success: false, error: "Catalog ID and Product ID are required." },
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

    await deleteProductItem(productId, catalogId, credential.accessToken);

    return NextResponse.json({
      success: true,
      deletedProductId: productId,
    });
  } catch (err: any) {
    console.error("[DELETE /api/catalogs/[catalogId]/products/[productId] Error]:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to delete product item" },
      { status: 500 }
    );
  }
}
