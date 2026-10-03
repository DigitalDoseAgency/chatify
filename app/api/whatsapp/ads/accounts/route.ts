import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
  updateMetaAdsCredentials,
} from "@/lib/db/queries/business-credentials";
import { fetchUserAdAccounts, formatAdAccountId } from "@/lib/meta/ad-accounts";

export const dynamic = "force-dynamic";

/**
 * GET /api/whatsapp/ads/accounts
 * Fetches the list of available Meta Ad Accounts for the connected user.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in.", adAccounts: [] },
        { status: 401 }
      );
    }

    if (user.role === "agent") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Business access required.", adAccounts: [] },
        { status: 403 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);

    if (!credential) {
      return NextResponse.json(
        {
          success: false,
          error: "WhatsApp Business account not connected. Please authenticate with Meta first.",
          adAccounts: [],
        },
        { status: 400 }
      );
    }

    const token = getEffectiveMetaAdsToken(credential);
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta API access token is missing from credentials.",
          adAccounts: [],
        },
        { status: 400 }
      );
    }

    const result = await fetchUserAdAccounts(token);

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || "Failed to fetch ad accounts from Meta.",
          adAccounts: [],
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      adAccounts: result.adAccounts,
      currentAdAccountId: credential.adAccountId || null,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to load Meta ad accounts.";
    console.error("[GET /api/whatsapp/ads/accounts Error]:", error);
    return NextResponse.json(
      { success: false, error: message, adAccounts: [] },
      { status: 500 }
    );
  }
}

/**
 * POST /api/whatsapp/ads/accounts
 * Stores the user's selected Meta Ad Account ID into business credentials.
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

    const credential = await getBusinessCredentialsByUserId(user.id);

    if (!credential) {
      return NextResponse.json(
        {
          success: false,
          error: "WhatsApp Business account not connected. Please authenticate with Meta first.",
        },
        { status: 400 }
      );
    }

    const body = await req.json();
    const rawAdAccountId = body.adAccountId;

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
    });

    return NextResponse.json({
      success: true,
      adAccountId: formattedAdAccountId,
      message: `Ad Account ${formattedAdAccountId} successfully connected and saved.`,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to update ad account.";
    console.error("[POST /api/whatsapp/ads/accounts Error]:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
