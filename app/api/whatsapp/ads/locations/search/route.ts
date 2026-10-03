import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  getEffectiveMetaAdsToken,
} from "@/lib/db/queries/business-credentials";
import {
  searchTargetingLocations,
  type LocationTypeFilter,
} from "@/lib/meta/targeting-search";

export const dynamic = "force-dynamic";

/**
 * GET /api/whatsapp/ads/locations/search
 * Proxies geographic targeting search requests to Meta Graph API (/search?type=adgeolocation).
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in.", locations: [] },
        { status: 401 }
      );
    }

    if (user.role === "agent") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Business access required.", locations: [] },
        { status: 403 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(user.id);

    if (!credential) {
      return NextResponse.json(
        {
          success: false,
          error: "Business credentials not found. Please connect your WhatsApp account in Settings.",
          locations: [],
        },
        { status: 400 }
      );
    }

    const token = getEffectiveMetaAdsToken(credential);
    if (!token) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Marketing API access token is missing from credentials.",
          locations: [],
        },
        { status: 400 }
      );
    }

    const { searchParams } = new URL(req.url);
    const query = (searchParams.get("q") || "").trim();
    const countryCode = searchParams.get("country_code") || undefined;
    const regionIdParam = searchParams.get("region_id");
    const regionId = regionIdParam ? parseInt(regionIdParam, 10) : undefined;
    const locationTypesRaw = searchParams.get("location_types");

    if (!query) {
      return NextResponse.json(
        {
          success: false,
          error: "Search query 'q' is required.",
          locations: [],
        },
        { status: 400 }
      );
    }

    let locationTypes: LocationTypeFilter[] | undefined = undefined;
    if (locationTypesRaw) {
      try {
        locationTypes = JSON.parse(locationTypesRaw);
      } catch {
        locationTypes = locationTypesRaw
          .split(",")
          .map((t) => t.trim()) as LocationTypeFilter[];
      }
    }

    const limitParam = searchParams.get("limit");
    const limit = limitParam ? Math.min(parseInt(limitParam, 10) || 25, 100) : 25;

    const result = await searchTargetingLocations({
      accessToken: token,
      query,
      locationTypes,
      countryCode,
      regionId: isNaN(regionId as number) ? undefined : regionId,
      limit,
    });

    if (!result.success) {
      return NextResponse.json(
        {
          success: false,
          error: result.error || "Failed to search locations on Meta Graph API.",
          locations: [],
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      locations: result.locations,
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Internal Server Error";
    console.error("[GET /api/whatsapp/ads/locations/search Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: message,
        locations: [],
      },
      { status: 500 }
    );
  }
}
