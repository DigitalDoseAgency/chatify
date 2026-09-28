# Issue 06: Test Suite & End-to-End Validation

Status: implemented
Type: task

## Description

Create automated test suites verifying location search endpoint behavior, orchestrator payload compilation, and account selection.

## Requirements

1. **Location Search Tests (`tests/meta/ads-locations-search.test.ts`)**:
   - Test query validation, parameter pass-through to Meta `/search`, normalization of city/region/country/zip records.
   - Test `buildGeoLocationsPayload` output format.

2. **Orchestrator Payload Tests (`tests/meta/ads-orchestrator-payloads.test.ts`)**:
   - Test `createMarketingCampaign` payload includes `is_adset_budget_sharing_enabled: false`.
   - Test `createMarketingAdSet` payload includes `promoted_object: { page_id }` and structured `geo_locations`.
   - Test `formatPageWelcomeMessage` strict character validation.

3. **Ad Accounts Tests (`tests/meta/ads-accounts-api.test.ts`)**:
   - Test parsing account status and official WABA extraction.
