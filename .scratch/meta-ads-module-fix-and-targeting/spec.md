# Spec: Meta Ads Module Fixes, Ad Account Selection Details & Geolocation Targeting Search

Status: ready-for-agent

## Problem Statement

Users of the WhatsApp Portal face multiple critical blockers when attempting to use the Meta Ads (Click-to-WhatsApp) module:

1. **Pipeline Breakages in Ad Creation**: When users submit the ad creation form, the pipeline consistently fails due to parameter mismatches in the Meta Marketing API. Specifically:
   - The system passes the internal WhatsApp Cloud API numeric `phoneNumberId` (e.g. `1039485729104`) into `promoted_object.whatsapp_phone_number`, which Meta rejects as invalid.
   - Campaigns fail validation because Meta Marketing API v24.0+ requires `is_adset_budget_sharing_enabled: false` when managing ad-set level budgets on AUCTION campaigns.
   - Client-side ephemeral `blob:` URLs from image selections are sent directly to the server, which cannot resolve browser memory URLs.

2. **Inadequate Ad Account Selection Context**: When connecting Meta Ads, users are shown an uninformative list or manual text field for Ad Account ID. Users cannot clearly see vital details (account name, currency, timezone, active status) or inspect which WhatsApp Business Account (WABA) or Facebook Page is officially connected to that Ad Account according to Meta's Business Graph. Furthermore, users need a strict single-selection mechanism ensuring only 1 active Ad Account is configured at a time.

3. **Inflexible / Non-Standard Geolocation Targeting**: Currently, users can only pick static country codes from a basic dropdown. There is no way to search for specific cities, states/regions, postal codes, or radius-based targets using Meta's official Geolocation Targeting Search (`/search?type=adgeolocation`).

---

## Solution

Revamp and stabilize the Meta Ads module by adhering 100% to official Meta Marketing API (Graph API v26.0) specifications:

1. **Fix All Remaining Creation Pipeline Errors**:
   - Update `promoted_object` to pass `{ page_id: pageId }` directly, allowing Meta to resolve the connected WhatsApp Business Account through the official Page linkage.
   - Explicitly include `is_adset_budget_sharing_enabled: false` and `special_ad_categories: []` on all campaign creation payloads.
   - Enforce proper server-side media ingestion using `multipart/form-data` uploads to `/api/whatsapp/ads/upload-media` or valid public HTTP/HTTPS URLs.
   - Standardize `page_welcome_message` formatting with strict validation against character constraints.

2. **Rich Single Ad Account Selection & Official WABA Linkage Discovery**:
   - Provide an interactive Ad Account selector that fetches all accessible Ad Accounts via `GET /me/adaccounts` with fields `id,name,account_id,account_status,currency,timezone_name,business{id,name,owned_whatsapp_business_accounts{id,name,phone_numbers{id,display_phone_number,verified_name}}}`.
   - Display account status badges (Active, Disabled, Pending Settlement), account currency, timezone, and any directly linked WhatsApp Business Accounts discovered via official Meta Business Graph relationships (strictly without non-standard heuristics).
   - Enforce single selection (exactly 1 Ad Account selected and saved to user credentials).

3. **Targeting Location Search via Meta `/search` Endpoint**:
   - Introduce an asynchronous location search input in the Ad Creation Wizard querying `GET /api/whatsapp/ads/locations/search?q={term}&country_code={code}`.
   - Backend queries Meta's official `GET /search?type=adgeolocation&q={term}&location_types=["country","region","city","zip"]`.
   - Returns structured suggestions displaying city name, region/state, postal code, and country.
   - Users can select multiple targeted locations (and optional radius in miles/kilometers for cities).
   - The ad creation pipeline maps selected location objects directly into the official `targeting.geo_locations` format (`countries`, `regions`, `cities`, `zips`, `location_types`).

---

## User Stories

### Ad Account Discovery & Configuration
1. As a business user, I want to see a list of all Meta Ad Accounts accessible by my access token, so that I can choose the correct ad account for my business.
2. As a business user, I want to view details for each ad account (Account Name, Account ID, Currency, Timezone, and Account Status), so that I know which account is active and funded.
3. As a business user, I want to see if an Ad Account belongs to a Business Manager with owned WhatsApp Business Accounts (via official Meta API), so that I can verify that my advertising assets are properly linked.
4. As a business user, I want to select exactly one Ad Account to be active for my portal, so that all subsequent campaigns and telemetry are tied to a single, predictable billing account.
5. As a business user, I want to see a clear warning if a selected Ad Account is disabled or unsettled on Meta, so that I don't attempt to run ads on an invalid account.

### Geolocation Targeting Search via Meta API
6. As an advertiser, I want to search for target locations by name or postal code (e.g. "San Francisco", "London", "90210", "Mumbai"), so that I can target specific geographical markets for my ads.
7. As an advertiser, I want the location search suggestions to display the location type (City, Region/State, Country, Postal Code) and parent jurisdiction, so that I select the exact intended location.
8. As an advertiser, I want to optionally filter my location searches by country code, so that search results are focused on my operating market.
9. As an advertiser, I want to add multiple location items (e.g. 2 cities and 1 region) to my ad set targeting, so that my ad reaches audiences across all selected areas.
10. As an advertiser, I want to adjust the radius (e.g. 25 miles) around a selected city, so that I can capture surrounding suburban areas.
11. As an advertiser, I want to remove individual selected locations from my list before creating the ad, so that I have full control over my target audience.

### Ad Creation Pipeline & Reliability
12. As an advertiser, I want the ad creation pipeline to succeed without `Invalid parameter` errors on `promoted_object`, so that my campaign, ad set, creative, and ad objects are published seamlessly to Meta.
13. As an advertiser, I want the campaign creation request to explicitly pass `is_adset_budget_sharing_enabled: false` and `special_ad_categories: []`, so that Meta's AUCTION budgeting requirements are satisfied.
14. As an advertiser, I want my uploaded ad image to be uploaded directly as binary data to Meta's `/adimages` endpoint, so that no broken `blob:` URLs cause server exceptions.
15. As an advertiser, I want my Welcome Message (Autofill or Icebreakers) to be formatted as valid `VISUAL_EDITOR` v2 JSON adhering to character limits, so that customers receive the exact greeting configured.
16. As an advertiser, I want the ad creation process to roll back (delete the created campaign) if a downstream step fails, so that orphan campaigns do not clutter my Meta Ads Manager.

---

## Implementation Decisions

### 1. Ad Account Selection & WABA Discovery
- **Endpoint**: `GET /api/whatsapp/ads/accounts`
- **Meta Graph API Call**: `GET /me/adaccounts?fields=id,name,account_id,account_status,currency,timezone_name,business{id,name,owned_whatsapp_business_accounts{id,name,phone_numbers{id,display_phone_number,verified_name}}}`
- **Behavior**:
  - Normalizes account IDs with `act_` prefix.
  - Extracts official WABA ownership only if present on `business.owned_whatsapp_business_accounts`. No fallback guessing or synthetic heuristics.
  - Updates `business_credentials` record with the chosen `ad_account_id` when the user saves their selection.
  - Ensures single selection only in the UI and API.

### 2. Meta Targeting Location Search Endpoint
- **Endpoint**: `GET /api/whatsapp/ads/locations/search`
- **Query Parameters**:
  - `q` (required): Search keyword string (e.g., "Austin", "94103", "Texas").
  - `country_code` (optional): 2-letter ISO country code.
  - `location_types` (optional): JSON array or comma-separated list of types.
- **Meta Graph API Call**:
  ```http
  GET https://graph.facebook.com/v26.0/search?type=adgeolocation&q={q}&location_types=["country","region","city","zip"]&country_code={country_code}&access_token={token}
  ```
- **Response Format**:
  ```json
  {
    "success": true,
    "locations": [
      {
        "key": "2420379",
        "name": "Los Angeles",
        "type": "city",
        "countryCode": "US",
        "countryName": "United States",
        "region": "California",
        "regionId": 3847
      }
    ]
  }
  ```

### 3. Pipeline Bug Fixes in Orchestrator
- **`promoted_object`**: Set strictly to `{ "page_id": pageId }`.
- **`campaigns`**: Set `"is_adset_budget_sharing_enabled": false`, `"special_ad_categories": []`, `"buying_type": "AUCTION"`.
- **`adsets`**:
  - `"destination_type": "WHATSAPP"`
  - `"optimization_goal": "CONVERSATIONS"`
  - `"billing_event": "IMPRESSIONS"`
  - `"bid_strategy": "LOWEST_COST_WITHOUT_CAP"`
  - `targeting.geo_locations` compiled from structured selections:
    ```json
    {
      "countries": ["US"],
      "regions": [{ "key": "3847" }],
      "cities": [{ "key": "2420379", "radius": 25, "distance_unit": "mile" }],
      "zips": [{ "key": "US:90028" }],
      "location_types": ["home", "recent"]
    }
    ```
- **`adcreatives`**:
  - `object_story_spec.page_id`: `pageId`
  - `link_data.call_to_action`: `{ "type": "WHATSAPP_MESSAGE", "value": { "app_destination": "WHATSAPP", "link": "https://wa.me/{phone}" } }`
  - `link_data.page_welcome_message`: stringified `VISUAL_EDITOR` v2 JSON.

### 4. UI Component Enhancements
- **`AdCreationWizard.tsx`**:
  - Replace static country dropdown in Step 2 with an interactive **Location Search & Tag Picker**.
  - As the user types, debounced fetch calls `/api/whatsapp/ads/locations/search`.
  - Selected locations are displayed as removable chips with optional radius adjustment for cities.
- **`SelectAdAccountAndPageModal.tsx` & `MetaAdsConfigCard.tsx`**:
  - Display rich cards for each ad account with name, ID, status badge, currency, timezone, and linked WABA if returned by Meta.
  - Radio-style single selection with immediate save feedback.

---

## Testing Decisions

### 1. External Behavior Testing
- All tests will target public API endpoints and orchestrator functions at their highest external interface seam.
- Tests will verify HTTP status codes, structured JSON payloads, parameter compliance with Meta Graph API v26.0, and error translations.

### 2. Modules to Test
- `tests/meta/ads-locations-search.test.ts`: Test querying the location search API, filtering parameters, error handling, and output transformation.
- `tests/meta/ads-orchestrator-payloads.test.ts`: Test compilation of `promoted_object`, `geo_locations`, `is_adset_budget_sharing_enabled`, and `page_welcome_message`.
- `tests/meta/ads-account-selection.test.ts`: Test fetching ad accounts, parsing account statuses, extracting official WABA links, and single-selection persistence.

### 3. Prior Art in Codebase
- Follow existing patterns in `tests/meta/ads-accounts-api.test.ts` and `tests/meta/ads-oauth-flow.test.ts`.

---

## Out of Scope

- Multi-Ad Account load-balancing or pooling (the portal strictly supports 1 active Ad Account per business).
- Non-ODAX legacy campaign creation (all campaigns follow modern Meta ODAX specs).
- Custom lookalike audience uploading via CSV (only standard demographic and geolocation targeting via `/search` is in scope).
- Non-WhatsApp ad destinations (e.g. Lead Forms, Instant Experiences, External Websites).

---

## Further Notes

- All Meta Graph API calls must use `metaAdsFetch` to ensure logging and debugging visibility across requests.
- When querying Meta for Ad Accounts, if the token does not have access to the Business Manager or WABAs, the UI gracefully displays the ad account without WABA information and relies on Page-level WhatsApp verification.
