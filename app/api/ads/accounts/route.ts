import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
  updateMetaAdsCredentials,
} from "@/lib/db/queries/business-credentials";
import {
  fetchUserAdAccounts,
  fetchUserFacebookPages,
  formatAdAccountId,
} from "@/lib/meta/ad-accounts";

export const dynamic = "force-dynamic";

/**
 * GET /api/ads/accounts
 * Retrieves accessible Meta Ad Accounts and Facebook Pages for the business tenant.
 * Uses the dedicated Meta Ads access token.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in.", adAccounts: [], pages: [] },
        { status: 401 }
      );
    }

    if (user.role === "agent") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Business access required.", adAccounts: [], pages: [] },
        { status: 403 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);

    const token = getEffectiveMetaAdsToken(credential);
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Ads account not connected. Please authenticate with Meta first.",
          adAccounts: [],
          pages: [],
        },
        { status: 400 }
      );
    }

    const [accountsResult, pagesResult] = await Promise.all([
      fetchUserAdAccounts(token),
      fetchUserFacebookPages(token),
    ]);

    return NextResponse.json({
      success: true,
      adAccounts: accountsResult.success ? accountsResult.adAccounts : [],
      pages: pagesResult.success ? pagesResult.pages : [],
      currentAdAccountId: credential?.adAccountId || null,
      currentFacebookPageId: credential?.facebookPageId || null,
      currentMetaDatasetId: credential?.metaDatasetId || null,
      error: !accountsResult.success ? accountsResult.error : undefined,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load Meta ad accounts.";
    console.error("[GET /api/ads/accounts Error]:", error);
    return NextResponse.json(
      { success: false, error: message, adAccounts: [], pages: [] },
      { status: 500 }
    );
  }
}

/**
 * POST /api/ads/accounts
 * Saves the business tenant's selected Meta Ad Account and Facebook Page.
 */
export async function POST(req: NextRequest) {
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

    const body = await req.json();

    const rawAdAccountId = body.adAccountId;
    const facebookPageId = body.facebookPageId ? String(body.facebookPageId).trim() : null;
    const metaDatasetId = body.metaDatasetId ? String(body.metaDatasetId).trim() : null;

    if (!rawAdAccountId || typeof rawAdAccountId !== "string" || !rawAdAccountId.trim()) {
      return NextResponse.json(
        {
          success: false,
          error: "Please provide a valid Meta Ad Account ID.",
        },
        { status: 400 }
      );
    }

    const formattedAdAccountId = formatAdAccountId(rawAdAccountId);

    await updateMetaAdsCredentials(user.id, {
      adAccountId: formattedAdAccountId,
      facebookPageId: facebookPageId || undefined,
      metaDatasetId: metaDatasetId || undefined,
    });

    return NextResponse.json({
      success: true,
      adAccountId: formattedAdAccountId,
      facebookPageId,
      metaDatasetId,
      message: `Ad Account ${formattedAdAccountId} successfully connected and saved.`,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update ad account.";
    console.error("[POST /api/ads/accounts Error]:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
