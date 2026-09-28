import { META_API_VERSION } from "./constants";
import { metaAdsFetch } from "./ads-logger";

export type LocationTypeFilter =
  | "country"
  | "region"
  | "city"
  | "zip"
  | "custom_location"
  | "geo_market"
  | "electoral_district";

export interface RawMetaGeoLocation {
  key?: string;
  name?: string;
  type?: string;
  country_code?: string;
  country_name?: string;
  region?: string;
  region_id?: number;
  primary_city_id?: number;
  supports_region?: boolean;
  supports_city?: boolean;
}

export interface MetaGeoLocationResult {
  key: string;
  name: string;
  type: LocationTypeFilter;
  countryCode?: string;
  countryName?: string;
  region?: string;
  regionId?: number;
  primaryCityId?: number;
  supportsRegion: boolean;
  supportsCity: boolean;
}

export interface SearchLocationsParams {
  accessToken: string;
  query: string;
  locationTypes?: LocationTypeFilter[];
  countryCode?: string;
  regionId?: number;
  limit?: number;
}

/**
 * Normalizes raw Meta Graph API targeting search data into clean MetaGeoLocationResult array.
 */
export function normalizeLocationResults(
  rawData?: RawMetaGeoLocation[] | null
): MetaGeoLocationResult[] {
  if (!rawData || !Array.isArray(rawData)) {
    return [];
  }

  return rawData
    .filter((item): item is RawMetaGeoLocation => Boolean(item && item.key && item.name))
    .map((item) => ({
      key: String(item.key),
      name: String(item.name),
      type: (item.type || "city") as LocationTypeFilter,
      countryCode: item.country_code || undefined,
      countryName: item.country_name || undefined,
      region: item.region || undefined,
      regionId: typeof item.region_id === "number" ? item.region_id : undefined,
      primaryCityId:
        typeof item.primary_city_id === "number"
          ? item.primary_city_id
          : undefined,
      supportsRegion: Boolean(item.supports_region),
      supportsCity: Boolean(item.supports_city),
    }));
}

/**
 * Searches Meta Marketing API for geographic locations to use in Ad Set targeting.
 */
export async function searchTargetingLocations(
  params: SearchLocationsParams
): Promise<{ success: boolean; locations: MetaGeoLocationResult[]; error?: string }> {
  const {
    accessToken,
    query,
    locationTypes = ["country", "region", "city", "zip"],
    countryCode,
    regionId,
    limit = 25,
  } = params;

  const trimmedQuery = (query || "").trim();
  if (!trimmedQuery) {
    return { success: true, locations: [] };
  }

  const token = (accessToken || "").trim();
  if (!token) {
    return {
      success: false,
      locations: [],
      error: "Meta access token is missing or empty.",
    };
  }

  const queryParams = new URLSearchParams({
    type: "adgeolocation",
    q: trimmedQuery,
    location_types: JSON.stringify(locationTypes),
    limit: String(limit),
  });

  if (countryCode && countryCode.trim()) {
    queryParams.set("country_code", countryCode.trim().toUpperCase());
  }

  if (regionId) {
    queryParams.set("region_id", String(regionId));
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/search?${queryParams.toString()}`;

  try {
    const res = await metaAdsFetch<{
      data?: RawMetaGeoLocation[];
      error?: { message?: string; error_user_msg?: string };
    }>({
      url,
      method: "GET",
      accessToken: token,
      description: `Targeting Search (adgeolocation: "${trimmedQuery}")`,
    });

    const data = res.data || {};

    if (!res.ok || data.error) {
      const errMsg =
        data.error?.error_user_msg ||
        data.error?.message ||
        `Meta returned HTTP ${res.status}`;
      return {
        success: false,
        locations: [],
        error: errMsg,
      };
    }

    const rawList: RawMetaGeoLocation[] = Array.isArray(data.data) ? data.data : [];
    const normalized = normalizeLocationResults(rawList);

    return {
      success: true,
      locations: normalized,
    };
  } catch (err: unknown) {
    return {
      success: false,
      locations: [],
      error: err instanceof Error ? err.message : "Targeting search network error",
    };
  }
}

export interface CityTargetingItem {
  key: string;
  radius?: number;
  distance_unit?: "mile" | "kilometer";
}

export interface CustomLocationTargetingItem {
  latitude: number;
  longitude: number;
  radius: number;
  distance_unit?: "mile" | "kilometer";
  name?: string;
}

export interface TargetingLocationSelection {
  countries?: string[];
  regions?: Array<{ key: string }>;
  cities?: CityTargetingItem[];
  zips?: Array<{ key: string }>;
  customLocations?: CustomLocationTargetingItem[];
  locationTypes?: string[];
}

/**
 * Converts selected location items into Meta Marketing API geo_locations payload
 */
export function buildGeoLocationsPayload(
  selection: TargetingLocationSelection
): Record<string, unknown> {
  const geo: Record<string, unknown> = {};

  if (selection.countries && selection.countries.length > 0) {
    geo.countries = selection.countries;
  }
  if (selection.regions && selection.regions.length > 0) {
    geo.regions = selection.regions;
  }
  if (selection.cities && selection.cities.length > 0) {
    geo.cities = selection.cities;
  }
  if (selection.zips && selection.zips.length > 0) {
    geo.zips = selection.zips;
  }
  if (selection.customLocations && selection.customLocations.length > 0) {
    geo.custom_locations = selection.customLocations;
  }

  // Fallback to US if completely empty
  if (Object.keys(geo).length === 0) {
    geo.countries = ["US"];
  }

  geo.location_types = selection.locationTypes && selection.locationTypes.length > 0
    ? selection.locationTypes
    : ["home", "recent"];

  return geo;
}
