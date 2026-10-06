import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import {
  upsertCatalog,
  setWabaActiveCatalog,
} from "@/lib/db/queries/catalogs";
import { connectCatalogToWaba } from "@/lib/meta/catalog";

export const dynamic = "force-dynamic";

/**
 * POST /api/catalogs/connect
 * Links a Meta Product Catalog to the tenant's WhatsApp Business Account (WABA).
 * Endpoint: POST https://graph.facebook.com/v26.0/{waba_id}/product_catalogs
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
        {
          success: false,
          error: "WABA not connected. Please connect your WhatsApp Business Account first.",
        },
        { status: 400 }
      );
    }

    const token = getEffectiveMetaAdsToken(credential) || credential.accessToken;
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Access Token missing. Please re-authenticate.",
        },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { catalogId, name, vertical, productCount } = body;

    if (!catalogId || typeof catalogId !== "string" || !catalogId.trim()) {
      return NextResponse.json(
        { success: false, error: "Parameter catalogId is required." },
        { status: 400 }
      );
    }

    const cleanCatalogId = catalogId.trim();

    // Call Meta Graph API v26.0 to link catalog to WABA
    const metaResult = await connectCatalogToWaba(
      credential.wabaId,
      cleanCatalogId,
      token
    );

    if (!metaResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: metaResult.error || "Failed to link catalog to WhatsApp Business Account.",
        },
        { status: 400 }
      );
    }

    // Persist catalog record locally
    await upsertCatalog({
      id: cleanCatalogId,
      userId: user.id,
      name: name?.trim() || `Catalog ${cleanCatalogId}`,
      vertical: vertical?.trim() || "commerce",
      productCount: typeof productCount === "number" ? productCount : 0,
      isLinkedToWaba: true,
      wabaId: credential.wabaId,
    });

    // Mark as the active WABA catalog
    await setWabaActiveCatalog(user.id, cleanCatalogId, credential.wabaId);

    return NextResponse.json({
      success: true,
      message: "Catalog successfully connected to WhatsApp Business Account.",
      catalogId: cleanCatalogId,
      wabaId: credential.wabaId,
    });
  } catch (err: any) {
    return NextResponse.json(
      {
        success: false,
        error: err.message || "Failed to connect catalog",
      },
      { status: 500 }
    );
  }
}
