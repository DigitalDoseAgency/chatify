# Issue 03: Orchestrator Pipeline Bug Fixes

Status: implemented
Type: task

## Description

Fix all remaining pipeline blockers in `lib/meta/ads-orchestrator.ts` and `app/api/whatsapp/ads/route.ts` to ensure 100% compliance with official Meta Marketing API specifications.

## Requirements

1. **`promoted_object` Fix**:
   - Update `createMarketingAdSet` in `lib/meta/ads-orchestrator.ts` to set `promoted_object: { page_id: pageId }`.
   - Remove passing numeric `phoneNumberId` as `whatsapp_phone_number`.

2. **Campaign Budget Sharing & Special Ad Categories**:
   - Ensure `createMarketingCampaign` sends:
     - `"is_adset_budget_sharing_enabled": false`
     - `"special_ad_categories": []`
     - `"buying_type": "AUCTION"`

3. **Targeting Payload Integration**:
   - Update `createMarketingAdSet` and `createFullClickToWhatsAppAd` to accept structured `geo_locations` (countries, regions, cities, zips, custom_locations).

4. **Rollback Safety**:
   - Ensure that if any step in the 5-stage pipeline fails after campaign creation, the created campaign is automatically deleted from Meta to prevent orphan objects.
