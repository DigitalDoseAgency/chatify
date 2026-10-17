import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { invalidateCatalogCache } from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * POST /api/catalogs/[catalogId]/refresh
 * Purges the Redis cache for this catalog so subsequent reads query Meta directly.
 */
export async function POST(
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

    await invalidateCatalogCache({ catalogId });

    return NextResponse.json({
      success: true,
      message: `Cache cleared for catalog ${catalogId}`,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to refresh catalog cache" },
      { status: 500 }
    );
  }
}
