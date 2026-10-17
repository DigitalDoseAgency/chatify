import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  updateCatalog,
  deleteCatalog,
  getBusinessPortfolioId,
} from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * PATCH /api/catalogs/[catalogId]
 * Renames an existing product catalog.
 */
export async function PATCH(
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
    const name = body?.name?.trim();

    if (!name) {
      return NextResponse.json(
        { success: false, error: "Catalog name is required." },
        { status: 400 }
      );
    }

    await updateCatalog(catalogId, name, credential.accessToken);

    return NextResponse.json({
      success: true,
      catalogId,
      name,
    });
  } catch (err: any) {
    console.error("[PATCH /api/catalogs/[catalogId] Error]:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to update catalog" },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/catalogs/[catalogId]
 * Deletes a product catalog from Meta.
 */
export async function DELETE(
  _req: NextRequest,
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

    // Safety guard: prevent deleting currently active storefront catalog
    if (credential.selectedCatalogId === catalogId) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Cannot delete the active storefront catalog. Please switch to another catalog first.",
        },
        { status: 400 }
      );
    }

    const businessId = credential.wabaId
      ? await getBusinessPortfolioId(credential.wabaId, credential.accessToken)
      : undefined;

    await deleteCatalog(catalogId, credential.accessToken, businessId || undefined);

    return NextResponse.json({
      success: true,
      deletedCatalogId: catalogId,
    });
  } catch (err: any) {
    console.error("[DELETE /api/catalogs/[catalogId] Error]:", err);
    return NextResponse.json(
      { success: false, error: err.message || "Failed to delete catalog" },
      { status: 500 }
    );
  }
}
