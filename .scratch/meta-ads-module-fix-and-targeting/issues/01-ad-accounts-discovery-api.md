# Issue 01: Ad Accounts Discovery & Official WABA Linkage API

Status: implemented
Type: task

## Description

Enhance the Meta Ad Accounts fetching helper and endpoint to query rich account metadata and official WhatsApp Business Account linkages directly from Meta's Business Graph API.

## Requirements

1. **Meta Graph API Query**:
   Update `fetchUserAdAccounts` in `lib/meta/ad-accounts.ts` to request:
   `GET /{version}/me/adaccounts?fields=id,name,account_id,account_status,currency,timezone_name,business{id,name,owned_whatsapp_business_accounts{id,name,phone_numbers{id,display_phone_number,verified_name}}}&limit=100`

2. **Data Normalization**:
   - Normalize `id` to ensure `act_` prefix.
   - Parse `account_status` (1 = Active, 2 = Disabled, 3 = Unsettled, 7 = Pending Review, etc.).
   - Extract `linkedWaba` information if provided by `business.owned_whatsapp_business_accounts`. If not provided or empty, set to `null` without adding any non-standard heuristic guessing.
   - Return clean TypeScript interface `MetaAdAccountItem`.

3. **API Endpoint (`/api/whatsapp/ads/accounts`)**:
   - Return the normalized list of Ad Accounts.
   - Provide clear error messaging if token lacks `ads_management` or `ads_read`.
