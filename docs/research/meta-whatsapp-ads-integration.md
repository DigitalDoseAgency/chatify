# Research: Meta Click-to-WhatsApp (CTWA) Ads Architecture & Location Targeting Search Specification

> **Target Project**: WhatsApp Web Portal (`whatsapp-portal`)  
> **Source Class**: High-trust primary documentation ([Meta for Developers Marketing API](https://developers.facebook.com/docs/marketing-api), [Meta Targeting Search API](https://developers.facebook.com/docs/marketing-api/targeting-search), [WhatsApp Business Platform Cloud API](https://developers.facebook.com/docs/whatsapp/cloud-api), [Conversions API for Business Messaging](https://developers.facebook.com/docs/marketing-api/conversions-api/business-messaging), Graph API v26.0 / Latest Specifications)  
> **Date**: September 2026  
> **Author**: Antigravity Research Agent  

---

## Table of Contents
1. [Executive Summary & Concept Architecture](#1-executive-summary--concept-architecture)
2. [Diagnostic & Root-Cause Analysis: Why the Current Ads Module Failed](#2-diagnostic--root-cause-analysis-why-the-current-ads-module-failed)
3. [The Meta `/search` Targeting & Geolocation Endpoint (Deep Dive)](#3-the-meta-search-targeting--geolocation-endpoint-deep-dive)
   - [3.1 Overview & Endpoint Specification](#31-overview--endpoint-specification)
   - [3.2 Query Parameters for `type=adgeolocation`](#32-query-parameters-for-typeadgeolocation)
   - [3.3 Location Types & Hierarchy](#33-location-types--hierarchy)
   - [3.4 Response Schemas for All Location Types](#34-response-schemas-for-all-location-types)
   - [3.5 Mapping `/search` Results to Ad Set `targeting.geo_locations`](#35-mapping-search-results-to-ad-set-targetinggeo_locations)
   - [3.6 Auxiliary Targeting Search Sub-Types (`adcountry`, `adzipcode`, `adgeolocationmeta`, `adradiussuggestion`, `adinterest`)](#36-auxiliary-targeting-search-sub-types)
   - [3.7 TypeScript Schemas & Integration Code for `/search`](#37-typescript-schemas--integration-code-for-search)
4. [The Official 5-Tier Marketing API Pipeline for Click-to-WhatsApp Ads](#4-the-official-5-tier-marketing-api-pipeline-for-click-to-whatsapp-ads)
   - [4.1 Step 1: Media Asset Ingestion (`adimages` / `advideos`)](#41-step-1-media-asset-ingestion-adimages--advideos)
   - [4.2 Step 2: Campaign Creation (ODAX Objectives & Budget Sharing Rules)](#42-step-2-campaign-creation-odax-objectives--budget-sharing-rules)
   - [4.3 Step 3: Ad Set Configuration (Destination, Promoted Object & Budgeting)](#43-step-3-ad-set-configuration-destination-promoted-object--budgeting)
   - [4.4 Step 4: Ad Creative & `page_welcome_message` (Autofill vs. Icebreakers)](#44-step-4-ad-creative--page_welcome_message-autofill-vs-icebreakers)
   - [4.5 Step 5: Ad Instantiation & Delivery Lifecycle](#45-step-5-ad-instantiation--delivery-lifecycle)
   - [4.6 Atomic Rollback Strategy for Orphaned Meta Objects](#46-atomic-rollback-strategy-for-orphaned-meta-objects)
5. [Platform Asset Hierarchy, Linkage & Permissions Matrix](#5-platform-asset-hierarchy-linkage--permissions-matrix)
   - [5.1 Asset Hierarchy & Linkage Requirements](#51-asset-hierarchy--linkage-requirements)
   - [5.2 Permissions Matrix & Access Scopes](#52-permissions-matrix--access-scopes)
   - [5.3 System User Permanent Tokens vs. User OAuth Tokens](#53-system-user-permanent-tokens-vs-user-oauth-tokens)
6. [Inbound Referral Webhook & 72-Hour Free Conversation Window](#6-inbound-referral-webhook--72-hour-free-conversation-window)
   - [6.1 Webhook Payload Specification (`messages[0].referral`)](#61-webhook-payload-specification-messages0referral)
   - [6.2 The 72-Hour Free Conversation Window Billing Rules](#62-the-72-hour-free-conversation-window-billing-rules)
   - [6.3 Click ID (`ctwa_clid`) Persistence & Attribution Lifecycle](#63-click-id-ctwa_clid-persistence--attribution-lifecycle)
7. [Meta Conversions API (CAPI) for Business Messaging](#7-meta-conversions-api-capi-for-business-messaging)
8. [Ad Telemetry, Insights API & Status Management](#8-ad-telemetry-insights-api--status-management)
9. [Primary Source Citations & Documentation References](#9-primary-source-citations--documentation-references)

---

## 1. Executive Summary & Concept Architecture

In Meta's advertising architecture, **"WhatsApp Ads"** are officially designated as **Ads that Click to WhatsApp (CTWA)** or **Click-to-Message Ads**. 

Rather than injecting banner ads into private WhatsApp chat lists (which Meta never does), CTWA ads run across **Facebook Feeds, Instagram Feeds, Stories, Reels, Explore, and Search**. When a user taps the call-to-action button (e.g., *"Send WhatsApp Message"*), Meta opens a WhatsApp conversation directly with the advertiser's verified WhatsApp Business Phone Number, pre-filling a custom greeting or presenting interactive Icebreaker prompts.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        META PLATFORMS SURFACES                         │
│         (Facebook / Instagram Feed, Stories, Reels, Explore)           │
│                                                                        │
│   ┌──────────────────────────────────────────────────────────────┐     │
│   │ [AD CREATIVE]: Image / Video + Primary Copy + Headline       │     │
│   │ CTA Button: [ Send WhatsApp Message ]                        │     │
│   └──────────────────────────────┬───────────────────────────────┘     │
└──────────────────────────────────┼─────────────────────────────────────┘
                                   │ User Clicks Ad CTA
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                        WHATSAPP CHAT INITIATION                        │
│                                                                        │
│   • Opens WhatsApp chat directly with Business Phone Number            │
│   • Displays In-Thread Context (Ad thumbnail, headline)                │
│   • Pre-fills Autofill message OR presents Icebreaker buttons          │
│   • User taps Send                                                     │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ Inbound Message + referral payload
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│                 WHATSAPP CLOUD API WEBHOOK PROCESSING                  │
│                                                                        │
│   • Ingests messages[0].referral (headline, source_id, ctwa_clid)      │
│   • Unlocks 72-Hour Free Conversation Window (No Meta chat fees)       │
│   • Triggers automated Flow Builder or routes to Live Chat agent       │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │ Customer converts (Lead / Purchase)
                                   ▼
┌────────────────────────────────────────────────────────────────────────┐
│             META CONVERSIONS API (CAPI) BUSINESS MESSAGING             │
│                                                                        │
│   • Sends conversion event with ctwa_clid + hashed phone back to Meta  │
│   • Closes feedback loop for Meta Ad Delivery algorithm (CPA drop)     │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Diagnostic & Root-Cause Analysis: Why the Current Ads Module Failed

Based on deep inspection of the portal's source code against official Graph API v26.0 documentation, the existing module suffered from several fatal blockers:

### 1. Fatal Mismatch in `promoted_object` (`phoneNumberId` vs Phone Number)
- **Problem**: In `app/api/whatsapp/ads/route.ts`, the creation handler called `createFullClickToWhatsAppAd` passing `whatsappPhoneNumber: credential.phoneNumberId`.
- **Root Cause**: `credential.phoneNumberId` stores the **WABA Phone Number ID** (e.g., `1039485729104`), NOT the E.164 phone number (e.g., `15550293849`).
- **Meta Rule**: Meta's `promoted_object` for `destination_type: "WHATSAPP"` expects `page_id: "<PAGE_ID>"`. Meta automatically resolves the connected WhatsApp account through the Page. Passing an internal Phone Number ID string as `whatsapp_phone_number` caused Meta Graph API to reject the Ad Set creation with `Invalid parameter: promoted_object.whatsapp_phone_number`.
- **Fix**: Primary specification requires passing `{ page_id: pageId }` in `promoted_object`. Only provide `whatsapp_phone_number` if multiple numbers are attached to the Page, and ensure it is formatted as international digits (E.164 without `+`), never the Cloud API numeric Phone Number ID.

### 2. Missing Ad Set Budget Sharing Flag (`is_adset_budget_sharing_enabled`)
- **Problem**: Meta Marketing API v24.0+ enforces that when creating an AUCTION campaign where budgets are defined at the Ad Set level (Ad-set Budget Optimization / ABO), the campaign payload must explicitly specify `is_adset_budget_sharing_enabled: false`. If missing or invalid, Meta rejects campaign creation with Error Subcode `4834011`.
- **Fix**: Pass `"is_adset_budget_sharing_enabled": false` and `"special_ad_categories": []` on every campaign creation request.

### 3. Facebook Page ↔ WhatsApp Business Account Linkage Failures
- **Problem**: Attempting to create an ad set with `destination_type: "WHATSAPP"` fails with Error `100 / Subcode 1487246` ("The selected WhatsApp phone number is not linked to your Facebook Page") or Error `100 / Subcode 2446886` ("Your Facebook Page is not linked to a WhatsApp account").
- **Root Cause**: The Facebook Page has not been formally linked to the WABA phone number inside Meta Business Suite (*Page Settings → Linked Accounts → WhatsApp*) or WhatsApp Manager (*Profile → Social Accounts*).
- **Fix**: The pre-flight verification endpoint (`/api/whatsapp/ads/verify`) must verify `has_whatsapp_number` / `has_whatsapp_business_number` on `GET /{page-id}?fields=id,name,has_whatsapp_number,has_whatsapp_business_number` before allowing the user to proceed.

### 4. Ephemeral Browser Blob URLs in Server-Side Uploads
- **Problem**: Users selecting an image in the frontend would pass `blob:http://localhost:3000/...` to the backend. The server cannot fetch client-side browser memory blobs, throwing `TypeError: Failed to parse URL` or network exceptions.
- **Fix**: Client must upload files using `multipart/form-data` to `/api/whatsapp/ads/upload-media` or use permanent HTTP/HTTPS media URLs.

### 5. Scope & Token Permission Deficits
- **Problem**: Using the default WhatsApp Cloud API user token for Marketing API endpoints leads to `(#100) Missing permissions: ads_management`.
- **Fix**: Token verification must check `GET /me/permissions` for `ads_management` and `pages_manage_ads`. Dedicated System User tokens generated in Business Settings with `ads_management` are required for reliable server-to-server operations.

---

## 3. The Meta `/search` Targeting & Geolocation Endpoint (Deep Dive)

The Meta Marketing API provides the **Targeting Search** endpoint to programmatically search, discover, and validate geographic locations, postal codes, and detailed targeting options before saving them to an Ad Set.

### 3.1 Overview & Endpoint Specification

- **HTTP Method**: `GET`
- **Endpoint URL**: `https://graph.facebook.com/{API_VERSION}/search`
- **Authentication**: Bearer Token with `ads_management` or `ads_read` permission.

```http
GET https://graph.facebook.com/v26.0/search?type=adgeolocation&q=San%20Francisco&location_types=["city"]&access_token={ACCESS_TOKEN}
```

---

### 3.2 Query Parameters for `type=adgeolocation`

| Parameter | Type | Required? | Description & Examples |
| :--- | :--- | :--- | :--- |
| `type` | `string` | **Yes** | Must be set to `adgeolocation` for geographic location searches. |
| `q` | `string` | **Yes** | Search keyword (e.g., `"London"`, `"California"`, `"90210"`, `"India"`). UTF-8 encoded. |
| `location_types` | `string` (JSON array) | Optional | Filters results to specific levels in the geographic hierarchy: `["country"]`, `["region"]`, `["city"]`, `["zip"]`, `["custom_location"]`, `["geo_market"]`, `["electoral_district"]`. |
| `country_code` | `string` | Optional | ISO 3166-1 alpha-2 two-letter country code (e.g., `"US"`, `"IN"`, `"GB"`, `"AE"`, `"CA"`). Restricts search results to within that specific country. |
| `region_id` | `integer` | Optional | Restricts searches to within a specific region/state ID (e.g., `3847` for California). |
| `locale` | `string` | Optional | Locale string for localized name formatting (e.g., `en_US`, `es_LA`, `fr_FR`). Default is `en_US`. |
| `limit` | `integer` | Optional | Maximum number of results to return (default: `25`, max: `1000`). |

---

### 3.3 Location Types & Hierarchy

Meta organizes geographic locations in a strict 8-tier hierarchy:

```
[ COUNTRY ]  (e.g., United States -> key: "US")
     │
     ▼
[ REGION ]   (e.g., California -> key: "3847")
     │
     ▼
[ METRO_AREA / GEO_MARKET ] (e.g., San Francisco-Oakland-San Jose DMA -> key: "DMA:807")
     │
     ▼
[ CITY ]     (e.g., San Francisco -> key: "2420379")
     │
     ▼
[ SUBCITY / NEIGHBORHOOD ]  (e.g., Mission District)
     │
     ▼
[ ZIP / POSTAL CODE ]       (e.g., 94103 -> key: "US:94103")
     │
     ▼
[ CUSTOM_LOCATION ]         (Lat/Long Coordinates + Radius)
```

#### Detailed Breakdown of Supported Types:
1. **`country`**: Two-letter ISO country codes (e.g. `US`, `GB`, `IN`, `AE`, `DE`).
2. **`region`**: States, provinces, administrative regions, or prefectures (e.g., California, Maharashtra, Ontario). Returns a numeric string `key`.
3. **`city`**: Metropolitan cities and municipalities. Returns a unique numeric string `key`, associated `region`, and `country_code`. Supports radius expansion (10–50 miles or 17–80 km).
4. **`zip`**: Postal/Zip codes. Returns a formatted key with syntax `{country_code}:{zip_code}` (e.g., `"US:90028"`, `"IN:400001"`).
5. **`custom_location`**: Direct coordinate pairs (`latitude`, `longitude`) with a specified radius.
6. **`geo_market`**: Designated Market Areas (Nielsen DMAs in the US).
7. **`electoral_district`**: Congressional or electoral boundaries.

---

### 3.4 Response Schemas for All Location Types

When `GET /search?type=adgeolocation` is called, Meta returns a `data` array of objects. Depending on the `type` returned, the fields vary:

#### 1. City Response Example (`type: "city"`)
```json
{
  "data": [
    {
      "key": "2420379",
      "name": "Los Angeles",
      "type": "city",
      "country_code": "US",
      "country_name": "United States",
      "region": "California",
      "region_id": 3847,
      "supports_region": true,
      "supports_city": true
    },
    {
      "key": "2421905",
      "name": "San Francisco",
      "type": "city",
      "country_code": "US",
      "country_name": "United States",
      "region": "California",
      "region_id": 3847,
      "supports_region": true,
      "supports_city": true
    }
  ]
}
```

#### 2. Region / State Response Example (`type: "region"`)
```json
{
  "data": [
    {
      "key": "3847",
      "name": "California",
      "type": "region",
      "country_code": "US",
      "country_name": "United States",
      "supports_region": true,
      "supports_city": true
    },
    {
      "key": "3875",
      "name": "Texas",
      "type": "region",
      "country_code": "US",
      "country_name": "United States",
      "supports_region": true,
      "supports_city": true
    }
  ]
}
```

#### 3. Zip / Postal Code Response Example (`type: "zip"`)
```json
{
  "data": [
    {
      "key": "US:90028",
      "name": "90028",
      "type": "zip",
      "country_code": "US",
      "country_name": "United States",
      "region": "California",
      "region_id": 3847,
      "primary_city_id": 2420379
    }
  ]
}
```

#### 4. Country Response Example (`type: "country"`)
```json
{
  "data": [
    {
      "key": "US",
      "name": "United States",
      "type": "country",
      "country_code": "US",
      "country_name": "United States",
      "supports_region": true,
      "supports_city": true
    },
    {
      "key": "IN",
      "name": "India",
      "type": "country",
      "country_code": "IN",
      "country_name": "India",
      "supports_region": true,
      "supports_city": true
    }
  ]
}
```

---

### 3.5 Mapping `/search` Results to Ad Set `targeting.geo_locations`

Once location keys are obtained from the search endpoint, they must be formatted into the Ad Set's `targeting.geo_locations` object. Meta does not accept a flat array of IDs; they must be separated into their respective structural keys:

```json
{
  "targeting": {
    "geo_locations": {
      "countries": ["US", "IN"],
      "regions": [
        { "key": "3847" }
      ],
      "cities": [
        {
          "key": "2420379",
          "radius": 25,
          "distance_unit": "mile"
        }
      ],
      "zips": [
        { "key": "US:90028" }
      ],
      "custom_locations": [
        {
          "latitude": 37.7749,
          "longitude": -122.4194,
          "radius": 10,
          "distance_unit": "mile",
          "name": "Downtown San Francisco Office"
        }
      ],
      "location_types": ["home", "recent"]
    },
    "excluded_geo_locations": {
      "zips": [
        { "key": "US:90210" }
      ]
    },
    "age_min": 18,
    "age_max": 65
  }
}
```

#### Distance Unit Constraints:
- `distance_unit`: Can be `"mile"` or `"kilometer"`.
- `radius` for Cities: Minimum `10` miles (17 km), Maximum `50` miles (80 km).
- `radius` for Custom Locations (Coordinates): Minimum `1` mile (1 km), Maximum `50` miles (80 km).
- `location_types`: Default is `["home", "recent"]` ("People living in or recently in this location"). Can also be `["home"]` ("People living in this location") or `["recent"]` ("People recently in this location") or `["travel_in"]` ("People traveling in this location").

---

### 3.6 Auxiliary Targeting Search Sub-Types

In addition to `type=adgeolocation`, Meta provides dedicated targeting search endpoints for autocomplete, metadata enrichment, and interest targeting:

#### 1. Dedicated Zip Code Search (`type=adzipcode` or `type=adgeolocation.adzipcode`)
Optimized for high-speed autocomplete on postal code inputs.
```http
GET https://graph.facebook.com/v26.0/search?type=adzipcode&q=941&country_code=US&access_token={ACCESS_TOKEN}
```

#### 2. Location Metadata Enrichment (`type=adgeolocationmeta`)
Used to validate and resolve metadata for existing location keys in bulk.
```http
GET https://graph.facebook.com/v26.0/search?type=adgeolocationmeta&cities=["2420379"]&regions=["3847"]&access_token={ACCESS_TOKEN}
```

#### 3. Radius Suggestions (`type=adradiussuggestion`)
Returns Meta's recommended radius around a specific city or coordinate based on population density.
```http
GET https://graph.facebook.com/v26.0/search?type=adradiussuggestion&city=2420379&access_token={ACCESS_TOKEN}
```

#### 4. Interest Targeting Search (`type=adinterest`)
Used to search for behavioral and topical interests (e.g., `"E-commerce"`, `"Real Estate"`, `"Fitness"`).
```http
GET https://graph.facebook.com/v26.0/search?type=adinterest&q=real%20estate&access_token={ACCESS_TOKEN}
```
**Response**:
```json
{
  "data": [
    {
      "id": "6003139272991",
      "name": "Real estate",
      "audience_size_lower_bound": 350000000,
      "audience_size_upper_bound": 412000000,
      "path": ["Interests", "Business and industry", "Real estate"],
      "topic": "Real estate"
    }
  ]
}
```

---

### 3.7 TypeScript Schemas & Integration Code for `/search`

Below is the complete TypeScript implementation for querying the `/search` endpoint and compiling selected locations into Meta Ad Set targeting format:

```typescript
// lib/meta/targeting-search.ts
import { metaAdsFetch } from "./ads-logger";
import { META_API_VERSION } from "./constants";

export type LocationTypeFilter =
  | "country"
  | "region"
  | "city"
  | "zip"
  | "custom_location"
  | "geo_market"
  | "electoral_district";

export interface MetaGeoLocationResult {
  key: string;
  name: string;
  type: LocationTypeFilter;
  country_code?: string;
  country_name?: string;
  region?: string;
  region_id?: number;
  primary_city_id?: number;
  supports_region?: boolean;
  supports_city?: boolean;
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
 * Searches Meta Marketing API for geographic locations to use in Ad Set targeting.
 */
export async function searchTargetingLocations(
  params: SearchLocationsParams
): Promise<{ success: boolean; data: MetaGeoLocationResult[]; error?: string }> {
  const {
    accessToken,
    query,
    locationTypes = ["country", "region", "city", "zip"],
    countryCode,
    regionId,
    limit = 25,
  } = params;

  if (!query || !query.trim()) {
    return { success: true, data: [] };
  }

  const queryParams = new URLSearchParams({
    type: "adgeolocation",
    q: query.trim(),
    location_types: JSON.stringify(locationTypes),
    limit: String(limit),
  });

  if (countryCode) {
    queryParams.set("country_code", countryCode.trim().toUpperCase());
  }

  if (regionId) {
    queryParams.set("region_id", String(regionId));
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/search?${queryParams.toString()}`;

  try {
    const res = await metaAdsFetch<{
      data?: MetaGeoLocationResult[];
      error?: { message?: string; error_user_msg?: string };
    }>({
      url,
      method: "GET",
      accessToken,
      description: `Targeting Search (adgeolocation: "${query}")`,
    });

    if (!res.ok || res.data?.error) {
      return {
        success: false,
        data: [],
        error: res.data?.error?.error_user_msg || res.data?.error?.message || `HTTP ${res.status}`,
      };
    }

    return {
      success: true,
      data: res.data?.data || [],
    };
  } catch (err: unknown) {
    return {
      success: false,
      data: [],
      error: err instanceof Error ? err.message : "Targeting search network error",
    };
  }
}

export interface TargetingLocationSelection {
  countries?: string[];
  regions?: Array<{ key: string }>;
  cities?: Array<{ key: string; radius?: number; distance_unit?: "mile" | "kilometer" }>;
  zips?: Array<{ key: string }>;
  customLocations?: Array<{ latitude: number; longitude: number; radius: number; distance_unit?: "mile" | "kilometer" }>;
}

/**
 * Converts selected location items into Meta Marketing API geo_locations payload
 */
export function buildGeoLocationsPayload(selection: TargetingLocationSelection) {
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

  // Fallback to US if empty
  if (Object.keys(geo).length === 0) {
    geo.countries = ["US"];
  }

  geo.location_types = ["home", "recent"];
  return geo;
}
```

---

## 4. The Official 5-Tier Marketing API Pipeline for Click-to-WhatsApp Ads

Publishing a Click to WhatsApp ad follows a deterministic 5-step dependency chain:

```
[ Step 1: Upload Media ] ────────► Image Hash / Video ID
                                          │
[ Step 2: Create Campaign ] ──────► Campaign ID
                                          │
[ Step 3: Create Ad Set ] ────────► Ad Set ID (destination_type: WHATSAPP)
                                          │
[ Step 4: Create Ad Creative ] ───► Creative ID (page_welcome_message)
                                          │
[ Step 5: Create Ad ] ────────────► Ad ID (Status: ACTIVE / PAUSED)
```

---

### 4.1 Step 1: Media Asset Ingestion (`adimages` / `advideos`)

Before building the creative, image or video assets must be stored in the Ad Account's media library.

#### For Image Files (`multipart/form-data`):
```http
POST https://graph.facebook.com/v26.0/act_{AD_ACCOUNT_ID}/adimages
Authorization: Bearer {ACCESS_TOKEN}
Content-Type: multipart/form-data

filename=@ad_banner.jpg
```
**Response**:
```json
{
  "images": {
    "ad_banner.jpg": {
      "hash": "7f8b9c2d1e0a4f5b6c7d8e9f0a1b2c3d",
      "url": "https://scontent.xx.fbcdn.net/..."
    }
  }
}
```

---

### 4.2 Step 2: Campaign Creation (ODAX Objectives & Budget Sharing Rules)

Under Meta's Outcome-Driven Ad Experiences (ODAX), CTWA campaigns must use one of the following objectives:
- `OUTCOME_ENGAGEMENT` *(Standard & Recommended for WhatsApp Conversations)*
- `OUTCOME_LEADS`
- `OUTCOME_SALES`
- `OUTCOME_TRAFFIC`

#### Strict Campaign Rules:
- `special_ad_categories`: Must be specified as `[]` or `["NONE"]`.
- `buying_type`: Must be `"AUCTION"`.
- `is_adset_budget_sharing_enabled`: Must be set to `false` when managing budgets at the Ad Set level.

```http
POST https://graph.facebook.com/v26.0/act_{AD_ACCOUNT_ID}/campaigns
Authorization: Bearer {ACCESS_TOKEN}
Content-Type: application/json

{
  "name": "Q4 WhatsApp Lead Gen Campaign",
  "objective": "OUTCOME_ENGAGEMENT",
  "status": "PAUSED",
  "special_ad_categories": [],
  "buying_type": "AUCTION",
  "is_adset_budget_sharing_enabled": false
}
```
**Response**:
```json
{
  "id": "120209876543210001"
}
```

---

### 4.3 Step 3: Ad Set Configuration (Destination, Promoted Object & Budgeting)

The Ad Set defines budget, audience targeting, schedule, and the WhatsApp destination parameters.

#### Strict Ad Set Rules for CTWA:
- `destination_type`: Strictly `"WHATSAPP"`.
- `optimization_goal`: Strictly `"CONVERSATIONS"`.
- `billing_event`: Strictly `"IMPRESSIONS"`.
- `bid_strategy`: `"LOWEST_COST_WITHOUT_CAP"` (Highest volume).
- `promoted_object`: Must contain `page_id`. Do NOT pass the WABA numeric `phoneNumberId`.

```http
POST https://graph.facebook.com/v26.0/act_{AD_ACCOUNT_ID}/adsets
Authorization: Bearer {ACCESS_TOKEN}
Content-Type: application/json

{
  "name": "Ad Set - WhatsApp Conversations - Urban Target",
  "campaign_id": "120209876543210001",
  "daily_budget": 2000,
  "billing_event": "IMPRESSIONS",
  "optimization_goal": "CONVERSATIONS",
  "bid_strategy": "LOWEST_COST_WITHOUT_CAP",
  "destination_type": "WHATSAPP",
  "promoted_object": {
    "page_id": "104928374650192"
  },
  "targeting": {
    "geo_locations": {
      "countries": ["US"],
      "cities": [
        {
          "key": "2420379",
          "radius": 25,
          "distance_unit": "mile"
        }
      ],
      "location_types": ["home", "recent"]
    },
    "age_min": 21,
    "age_max": 60,
    "publisher_platforms": ["facebook", "instagram", "messenger"],
    "facebook_positions": ["feed", "story", "facebook_reels"],
    "instagram_positions": ["stream", "story", "reels"]
  },
  "status": "PAUSED"
}
```
> [!NOTE]
> `daily_budget` is denominated in the currency's smallest unit (e.g., `2000` = $20.00 USD or ₹20.00 INR depending on the Ad Account currency setting).

**Response**:
```json
{
  "id": "120209876543210002"
}
```

---

### 4.4 Step 4: Ad Creative & `page_welcome_message` (Autofill vs. Icebreakers)

The Ad Creative specifies the visual assets, ad copy, CTA button (`WHATSAPP_MESSAGE`), and the automated greeting experience (`page_welcome_message`).

#### Format Rules:
- `call_to_action.type`: Must be `"WHATSAPP_MESSAGE"`.
- `call_to_action.value`: Must contain `{"app_destination": "WHATSAPP", "link": "https://wa.me/{PHONE}"}`.
- `page_welcome_message`: Must be a valid JSON string adhering to the `VISUAL_EDITOR` v2 specification.
  - Greeting text limit: Max 300 characters.
  - Autofill message limit: Max 300 characters.
  - Icebreaker title limit: Max 80 characters.
  - Icebreaker response limit: Max 300 characters.
  - Icebreaker count limit: Max 4 items.

#### Mode A: Autofill Message Structure
```http
POST https://graph.facebook.com/v26.0/act_{AD_ACCOUNT_ID}/adcreatives
Authorization: Bearer {ACCESS_TOKEN}
Content-Type: application/json

{
  "name": "Creative - WhatsApp Promo Autofill",
  "object_story_spec": {
    "page_id": "104928374650192",
    "link_data": {
      "message": "Experience premium service. Chat with our specialists directly on WhatsApp!",
      "link": "https://wa.me/15551234567",
      "caption": "wa.me",
      "name": "Chat with us on WhatsApp",
      "description": "Instant support and exclusive offers",
      "image_hash": "7f8b9c2d1e0a4f5b6c7d8e9f0a1b2c3d",
      "call_to_action": {
        "type": "WHATSAPP_MESSAGE",
        "value": {
          "app_destination": "WHATSAPP",
          "link": "https://wa.me/15551234567"
        }
      },
      "page_welcome_message": "{\"type\":\"VISUAL_EDITOR\",\"version\":2,\"landing_screen_type\":\"welcome_message\",\"media_type\":\"text\",\"text_format\":{\"customer_action_type\":\"autofill_message\",\"message\":{\"text\":\"Welcome to our store! How can we help you?\",\"autofill_message\":{\"content\":\"Hi! I would like more information on your products.\"}}}}"
    }
  }
}
```

#### Mode B: Icebreakers Structure
```json
{
  "page_welcome_message": "{\"type\":\"VISUAL_EDITOR\",\"version\":2,\"landing_screen_type\":\"welcome_message\",\"media_type\":\"text\",\"text_format\":{\"customer_action_type\":\"ice_breakers\",\"message\":{\"text\":\"Hi {{user_first_name}}! Choose an option below to get started:\",\"ice_breakers\":[{\"title\":\"View Pricing Plans\",\"response\":\"I would like to view your pricing plans.\"},{\"title\":\"Book a Consultation\",\"response\":\"Can I book a 15-minute consultation with your team?\"},{\"title\":\"Track Existing Order\",\"response\":\"I need help tracking my order.\"}]}}}"
}
```

**Response**:
```json
{
  "id": "120209876543210003"
}
```

---

### 4.5 Step 5: Ad Instantiation & Delivery Lifecycle

Creates the final Ad object linking the Ad Set and the Ad Creative.

```http
POST https://graph.facebook.com/v26.0/act_{AD_ACCOUNT_ID}/ads
Authorization: Bearer {ACCESS_TOKEN}
Content-Type: application/json

{
  "name": "Ad - WhatsApp Conversations - Creative 1",
  "adset_id": "120209876543210002",
  "creative": {
    "creative_id": "120209876543210003"
  },
  "status": "PAUSED"
}
```
**Response**:
```json
{
  "id": "120209876543210004"
}
```

---

### 4.6 Atomic Rollback Strategy for Orphaned Meta Objects

If any step in the 5-stage pipeline fails (e.g., creative validation error after campaign creation), the pipeline must automatically issue a `DELETE` request against the newly created parent Campaign ID. This prevents orphan campaigns from accumulating in Meta Ads Manager.

```typescript
try {
  // Execute Step 4 & Step 5...
} catch (pipelineErr) {
  console.error(`Pipeline failed. Rolling back campaign ${campaignId}...`, pipelineErr);
  await metaAdsFetch({
    url: `https://graph.facebook.com/v26.0/${campaignId}`,
    method: "DELETE",
    accessToken,
    description: `Rollback Orphan Campaign (${campaignId})`,
  });
  throw pipelineErr;
}
```

---

## 5. Platform Asset Hierarchy, Linkage & Permissions Matrix

### 5.1 Asset Hierarchy & Linkage Requirements

```
                      ┌────────────────────────────┐
                      │    Meta Business Account   │
                      │   (Business Manager ID)    │
                      └──────────────┬─────────────┘
                                     │
            ┌─────────────────────────┼─────────────────────────┐
            ▼                         ▼                         ▼
 ┌────────────────────┐    ┌────────────────────┐    ┌────────────────────┐
 │   Meta Ad Account  │    │   Facebook Page    │    │  WhatsApp Business │
 │ (act_XXXXXXXXXXX)  │    │     (Page ID)      │    │   Account (WABA)   │
 └──────────┬─────────┘    └──────────┬─────────┘    └──────────┬─────────┘
            │                         │                         │
            │                         ▼                         ▼
            │              ┌──────────────────────────────────────────────┐
            │              │             WhatsApp Phone Number            │
            │              │       (Verified International Phone)         │
            │              └──────────────────────┬───────────────────────┘
            │                                     │
            └─────────────────────────────────────┘
              Page linked to verified WhatsApp Phone Number in Business Suite;
              Ad Account authorized to advertise on Page
```

### 5.2 Permissions Matrix & Access Scopes

| Permission / Scope | API Surface | Minimum Access Level | Purpose |
| :--- | :--- | :--- | :--- |
| `ads_management` | Marketing API | Advanced Access | Create, edit, pause, and delete Campaigns, Ad Sets, Creatives, and Ads. |
| `ads_read` | Marketing API | Advanced Access | Read campaign delivery states, budgets, and fetch Insights telemetry. |
| `pages_manage_ads` | Pages API | Advanced Access | Associate the Facebook Page with the Ad Creative and dispatch ads on its behalf. |
| `pages_read_engagement` | Pages API | Advanced Access | Read Page metadata, check WhatsApp linkage, and inspect post stats. |
| `pages_show_list` | Pages API | Advanced Access | List all Facebook Pages accessible by the token. |
| `whatsapp_business_management` | Cloud API | Advanced Access | Read WABA details, templates, phone numbers, and profile configuration. |
| `whatsapp_business_messaging` | Cloud API | Advanced Access | Ingest inbound messages, referral objects, and transmit outbound replies. |
| `whatsapp_business_manage_events` | Conversions API | Advanced Access | Authorize server-to-server CAPI conversion tracking for WhatsApp messaging events. |

---

### 5.3 System User Permanent Tokens vs. User OAuth Tokens

1. **System User Token (Recommended for Dedicated SaaS / Single Business)**:
   - Created in *Business Settings → Users → System Users*.
   - Assigned `Admin System User` role with full permissions on Ad Account, Facebook Page, WABA, and Dataset.
   - **Never expires (Permanent Token)**.
   - Does NOT require Meta App Review for internal enterprise use.

2. **Facebook Login OAuth Token (For Multi-Tenant SaaS Platforms)**:
   - Exchange temporary auth code for 60-day Long-Lived User Token:
     ```http
     GET https://graph.facebook.com/v26.0/oauth/access_token?
       grant_type=fb_exchange_token
       &client_id={APP_ID}
       &client_secret={APP_SECRET}
       &fb_exchange_token={SHORT_LIVED_TOKEN}
     ```

---

## 6. Inbound Referral Webhook & 72-Hour Free Conversation Window

When a user taps a Click to WhatsApp ad and sends their first message, Meta sends a webhook containing the `referral` object.

### 6.1 Webhook Payload Specification (`messages[0].referral`)

```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "109876543210987",
      "changes": [
        {
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "15551234567",
              "phone_number_id": "1039485729104"
            },
            "contacts": [
              {
                "profile": { "name": "John Doe" },
                "wa_id": "15559876543"
              }
            ],
            "messages": [
              {
                "from": "15559876543",
                "id": "wamid.HBgLMTU1NTk4NzY1NDMVAgASGBQzQT...",
                "timestamp": "1726300000",
                "type": "text",
                "text": {
                  "body": "Hi! I would like more information on your products."
                },
                "referral": {
                  "source_url": "https://fb.me/1A2b3C4d",
                  "source_id": "120209876543210004",
                  "source_type": "ad",
                  "headline": "Chat with us on WhatsApp",
                  "body": "Experience premium service. Chat with our specialists directly on WhatsApp!",
                  "media_type": "image",
                  "image_url": "https://scontent.xx.fbcdn.net/...",
                  "ctwa_clid": "ARAn1k9Q...XYZ123_cryptographic_click_id"
                }
              }
            ]
          },
          "field": "messages"
        }
      ]
    }
  ]
}
```

---

### 6.2 The 72-Hour Free Conversation Window Billing Rules

1. **Zero Meta Conversation Fees**:
   - Any conversation initiated from a Click to WhatsApp ad incurs **$0.00 Meta conversation charges for 72 hours**.
   - Both template messages and free-form customer service replies sent during this 72-hour window are 100% free of Meta conversation fees.
2. **Deterministic Tracking**:
   - When `messages[0].referral` is received, the portal records `isFreeTier: true` and `freeTierExpiresAt = timestamp + 72 hours`.

---

### 6.3 Click ID (`ctwa_clid`) Persistence & Attribution Lifecycle

The `ctwa_clid` is Meta's high-entropy cryptographic Click ID. The portal must persist `ctwa_clid` in the user/contact record:
- Stored on `contacts` or `conversations` table.
- Used when firing downstream conversion events (Purchases, Leads, Orders) to Meta Conversions API (CAPI).

---

## 7. Meta Conversions API (CAPI) for Business Messaging

By sending conversion events back to Meta with the stored `ctwa_clid`, Meta's ad delivery algorithm optimizes towards users who actually purchase or become qualified leads, drastically reducing Cost Per Acquisition (CPA).

### CAPI Event Payload (`POST https://graph.facebook.com/v26.0/{DATASET_ID}/events`):

```json
{
  "data": [
    {
      "event_name": "Purchase",
      "event_time": 1726305000,
      "action_source": "business_messaging",
      "messaging_channel": "whatsapp",
      "user_data": {
        "ctwa_clid": "ARAn1k9Q...XYZ123_cryptographic_click_id",
        "page_id": "104928374650192",
        "ph": ["9b61d63f577e0e91891f7ff01e41712c6cf79e828c26cc9d43d60beba677c7ef"]
      },
      "custom_data": {
        "currency": "USD",
        "value": 149.99,
        "order_id": "ORD-98421"
      }
    }
  ]
}
```

---

## 8. Ad Telemetry, Insights API & Status Management

### 8.1 Fetching Metrics from Insights API

```http
GET https://graph.facebook.com/v26.0/{AD_ID}/insights?fields=impressions,reach,spend,cpc,cpm,ctr,actions,cost_per_action_type&date_preset=maximum
Authorization: Bearer {ACCESS_TOKEN}
```

**Extracting WhatsApp Conversations Started**:
- Filter `actions` array for `action_type === "onsite_conversion.messaging_conversation_started_7d"` or `action_type === "onsite_conversion.messaging_first_reply"`.
- Filter `cost_per_action_type` for the corresponding action type to calculate cost per conversation.

### 8.2 Toggling Ad Status (`ACTIVE` / `PAUSED`)

```http
POST https://graph.facebook.com/v26.0/{AD_ID}
Authorization: Bearer {ACCESS_TOKEN}
Content-Type: application/json

{
  "status": "PAUSED"
}
```

---

## 9. Primary Source Citations & Documentation References

1. **Meta Marketing API Overview & Guides**:  
   [https://developers.facebook.com/docs/marketing-api](https://developers.facebook.com/docs/marketing-api)
2. **Meta Targeting Search API Documentation**:  
   [https://developers.facebook.com/docs/marketing-api/targeting-search](https://developers.facebook.com/docs/marketing-api/targeting-search)
3. **Ads that Click to WhatsApp (CTWA) Developer Guide**:  
   [https://developers.facebook.com/docs/whatsapp/ads](https://developers.facebook.com/docs/whatsapp/ads)
4. **Outcome-Driven Ad Experiences (ODAX) Specification**:  
   [https://developers.facebook.com/docs/marketing-api/guides/odax](https://developers.facebook.com/docs/marketing-api/guides/odax)
5. **Ad Creative Reference & `page_welcome_message` Schema**:  
   [https://developers.facebook.com/docs/marketing-api/reference/ad-creative](https://developers.facebook.com/docs/marketing-api/reference/ad-creative)
6. **Meta Conversions API (CAPI) for Business Messaging**:  
   [https://developers.facebook.com/docs/marketing-api/conversions-api/business-messaging](https://developers.facebook.com/docs/marketing-api/conversions-api/business-messaging)
7. **WhatsApp Business Cloud API Webhooks & Referral Object**:  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components#messages-object](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components#messages-object)
8. **Meta Graph API Ad Account Status Codes & Error Definitions**:  
   [https://developers.facebook.com/docs/marketing-api/error-reference](https://developers.facebook.com/docs/marketing-api/error-reference)
