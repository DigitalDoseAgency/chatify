# Issue 02: Meta Geolocation Targeting Search API

Status: implemented
Type: task

## Description

Implement the backend service and API endpoint for querying Meta's official Targeting Search endpoint (`/search?type=adgeolocation`) to provide dynamic location suggestions for ad targeting.

## Requirements

1. **Helper Function (`lib/meta/targeting-search.ts`)**:
   - Create `searchTargetingLocations(params)` to query `GET https://graph.facebook.com/{version}/search`.
   - Support query parameters: `type=adgeolocation`, `q`, `location_types`, `country_code`, `region_id`, `limit`.
   - Normalize results into structured `MetaGeoLocationResult[]` objects (key, name, type, countryCode, countryName, region, regionId, supportsCity, supportsRegion).
   - Create helper `buildGeoLocationsPayload(selection)` to convert selected location items into Meta Ad Set `targeting.geo_locations` format.

2. **API Endpoint (`app/api/whatsapp/ads/locations/search/route.ts`)**:
   - `GET /api/whatsapp/ads/locations/search?q={query}&country_code={country}&location_types={types}`
   - Authenticate business user and resolve effective Meta Ads token.
   - Return `{ success: true, locations: MetaGeoLocationResult[] }`.
