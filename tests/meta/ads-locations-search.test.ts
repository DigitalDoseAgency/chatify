import { describe, it, expect, mock, beforeEach } from "bun:test";
import {
  buildGeoLocationsPayload,
  normalizeLocationResults,
  searchTargetingLocations,
  type MetaGeoLocationResult,
  type TargetingLocationSelection,
} from "@/lib/meta/targeting-search";
import { NextRequest } from "next/server";

// Mock auth module
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => ({
    id: "mock-user-123",
    email: "business@example.com",
    role: "business",
  }),
  requireBusiness: async () => ({
    id: "mock-user-123",
    email: "business@example.com",
    role: "business",
  }),
  getEffectiveUserId: (user: any) =>
    user?.role === "agent" && user?.tenantUserId ? user.tenantUserId : user?.id,
}));

// Mock business credentials
mock.module("@/lib/db/queries/business-credentials", () => ({
  getBusinessCredentialsByUserId: async () => ({
    id: "mock-cred-123",
    userId: "mock-user-123",
    accessToken: "mock_token_xyz",
    adAccountId: "act_123456",
  }),
  getEffectiveMetaAdsToken: (cred?: any) =>
    cred?.metaAdsAccessToken?.trim() || cred?.accessToken?.trim() || null,
  updateBusinessCredentials: async () => ({ id: "mock-cred-123" }),
  getBusinessCredentialsByPhoneNumberId: async () => null,
  getBusinessCredentialsByWabaId: async () => null,
}));

describe("Meta Targeting Search & Geolocation Helpers (Unit & API Tests)", () => {
  describe("normalizeLocationResults", () => {
    it("normalizes raw Meta adgeolocation search data into clean MetaGeoLocationResult array", () => {
      const rawData = [
        {
          key: "2420379",
          name: "Los Angeles",
          type: "city",
          country_code: "US",
          country_name: "United States",
          region: "California",
          region_id: 3847,
          supports_region: true,
          supports_city: true,
        },
        {
          key: "3847",
          name: "California",
          type: "region",
          country_code: "US",
          country_name: "United States",
        },
        {
          key: "US:90028",
          name: "90028",
          type: "zip",
          country_code: "US",
          country_name: "United States",
          region: "California",
          region_id: 3847,
        },
        {
          key: "US",
          name: "United States",
          type: "country",
          country_code: "US",
          country_name: "United States",
        },
      ];

      const normalized = normalizeLocationResults(rawData);
      expect(normalized).toHaveLength(4);

      expect(normalized[0]).toEqual({
        key: "2420379",
        name: "Los Angeles",
        type: "city",
        countryCode: "US",
        countryName: "United States",
        region: "California",
        regionId: 3847,
        supportsCity: true,
        supportsRegion: true,
      });

      expect(normalized[2]).toEqual({
        key: "US:90028",
        name: "90028",
        type: "zip",
        countryCode: "US",
        countryName: "United States",
        region: "California",
        regionId: 3847,
        supportsCity: false,
        supportsRegion: false,
      });
    });

    it("handles empty or null raw inputs gracefully", () => {
      expect(normalizeLocationResults([])).toEqual([]);
      expect(normalizeLocationResults(null as any)).toEqual([]);
      expect(normalizeLocationResults(undefined as any)).toEqual([]);
    });
  });

  describe("buildGeoLocationsPayload", () => {
    it("compiles structured selections into Meta Ad Set geo_locations schema", () => {
      const selection: TargetingLocationSelection = {
        countries: ["US", "GB"],
        regions: [{ key: "3847" }],
        cities: [
          {
            key: "2420379",
            radius: 25,
            distance_unit: "mile",
          },
        ],
        zips: [{ key: "US:90028" }],
        customLocations: [
          {
            latitude: 37.7749,
            longitude: -122.4194,
            radius: 10,
            distance_unit: "mile",
          },
        ],
      };

      const payload = buildGeoLocationsPayload(selection);

      expect(payload.countries).toEqual(["US", "GB"]);
      expect(payload.regions).toEqual([{ key: "3847" }]);
      expect(payload.cities).toEqual([
        {
          key: "2420379",
          radius: 25,
          distance_unit: "mile",
        },
      ]);
      expect(payload.zips).toEqual([{ key: "US:90028" }]);
      expect(payload.custom_locations).toEqual([
        {
          latitude: 37.7749,
          longitude: -122.4194,
          radius: 10,
          distance_unit: "mile",
        },
      ]);
      expect(payload.location_types).toEqual(["home", "recent"]);
    });

    it("falls back to default US country targeting if selection is completely empty", () => {
      const payload = buildGeoLocationsPayload({});
      expect(payload.countries).toEqual(["US"]);
      expect(payload.location_types).toEqual(["home", "recent"]);
    });
  });

  describe("GET /api/whatsapp/ads/locations/search", () => {
    it("rejects search when query string 'q' is missing or empty", async () => {
      const { GET } = await import("@/app/api/whatsapp/ads/locations/search/route");
      const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/locations/search");
      const res = await GET(req);
      const data = await res.json();

      expect(res.status).toBe(400);
      expect(data.success).toBe(false);
      expect(data.error).toContain("Search query 'q' is required");
    });
  });
});
