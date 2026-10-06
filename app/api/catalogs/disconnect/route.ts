import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import { unlinkWabaCatalog } from "@/lib/db/queries/catalogs";
import { disconnectCatalogFromWaba } from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * POST /api/catalogs/disconnect
 * Disconnects a Product Catalog from the tenant's WhatsApp Business Account (WABA).
 */
export async function POST(request: NextRequest) {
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

    const credential = await getBusinessCredentialsByUserId(user.id);
    if (!credential || !credential.wabaId) {
      return NextResponse.json(
        { success: false, error: "WABA not connected." },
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
    const { catalogId } = body;

    if (!catalogId) {
      return NextResponse.json(
        { success: false, error: "Parameter catalogId is required." },
        { status: 400 }
      );
    }

    const cleanCatalogId = catalogId.trim();

    // Call Meta to unlink
    await disconnectCatalogFromWaba(credential.wabaId, cleanCatalogId, token);

    // Update local database
    await unlinkWabaCatalog(user.id, cleanCatalogId);

    return NextResponse.json({
      success: true,
      message: "Catalog unlinked from WhatsApp Business Account.",
      catalogId: cleanCatalogId,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to disconnect catalog." },
      { status: 500 }
    );
  }
}
