# Issue 04: Ad Creation Wizard UI Upgrades

Status: implemented
Type: task

## Description

Upgrade `components/ads/AdCreationWizard.tsx` with an interactive Geolocation Targeting Search input querying Meta's `/search` API, location tag chips, radius selector, and verified media uploads.

## Requirements

1. **Location Targeting Input**:
   - In Step 2 (Budget & Targeting), replace static country select with an asynchronous, debounced location search input.
   - Query `/api/whatsapp/ads/locations/search?q={query}&country_code={code}`.
   - Display search suggestions with icons indicating type (City, Region, Country, Zip) and full name hierarchy.

2. **Selected Locations Management**:
   - Show selected locations as chips with remove buttons.
   - For city selections, provide a radius slider/input (e.g. 10–50 miles or 17–80 km).

3. **Media Upload Reliability**:
   - Ensure image selection uploads binary files directly via `/api/whatsapp/ads/upload-media`, obtaining the `imageHash` or persistent URL without sending raw `blob:` URLs to the server.
