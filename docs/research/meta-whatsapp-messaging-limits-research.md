# Research: Meta WhatsApp Business Messaging Limits & Graph API Integration

> **Target Project**: WhatsApp Web Portal (`whatsapp-portal`)  
> **Source Class**: High-trust primary sources ([Meta for Developers](https://developers.facebook.com/docs/whatsapp), Meta Graph API Reference v24.0–v26.0, WhatsApp Business Platform Webhooks Guide)  
> **Date**: September 2026  
> **Author**: Antigravity Research Agent  

---

## Table of Contents
1. [Executive Summary & Problem Statement](#1-executive-summary--problem-statement)
2. [Meta Official Architecture: The Messaging Limit Paradigm](#2-meta-official-architecture-the-messaging-limit-paradigm)
   - [2.1. Definition & Scope of Messaging Limits](#21-definition--scope-of-messaging-limits)
   - [2.2. The Architectural Transition: Portfolio-Level Limits](#22-the-architectural-transition-portfolio-level-limits)
   - [2.3. Deprecation of `messaging_limit_tier`](#23-deprecation-of-messaging_limit_tier)
   - [2.4. New Canonical Field: `whatsapp_business_manager_messaging_limit`](#24-new-canonical-field-whatsapp_business_manager_messaging_limit)
3. [Messaging Limit Tiers, Enums & Scaling Rules](#3-messaging-limit-tiers-enums--scaling-rules)
   - [3.1. Official Enum Values & Capacities](#31-official-enum-values--capacities)
   - [3.2. Tier Transition from 1K to 2K](#32-tier-transition-from-1k-to-2k)
   - [3.3. Automatic Scaling & Quality Triggers](#33-automatic-scaling--quality-triggers)
4. [Official Graph API & Webhook Specifications](#4-official-graph-api--webhook-specifications)
   - [4.1. Querying WABA Node](#41-querying-waba-node)
   - [4.2. Querying Phone Number Node](#42-querying-phone-number-node)
   - [4.3. Webhook: `business_capability_update`](#43-webhook-business_capability_update)
   - [4.4. Webhook: `phone_number_quality_update`](#44-webhook-phone_number_quality_update)
5. [Codebase Audit & Root Cause Analysis](#5-codebase-audit--root-cause-analysis)
   - [5.1. Defect 1: Querying Deprecated `messaging_limit_tier` on Phone Endpoint](#51-defect-1-querying-deprecated-messaging_limit_tier-on-phone-endpoint)
   - [5.2. Defect 2: Hardcoded Fallback to `"TIER_1K"` on Connect & Sync](#52-defect-2-hardcoded-fallback-to-tier_1k-on-connect--sync)
   - [5.3. Defect 3: Missing `TIER_2K` and Outdated Tier Mapping in `formatMessagingTier`](#53-defect-3-missing-tier_2k-and-outdated-tier-mapping-in-formatmessagingtier)
   - [5.4. Defect 4: Webhook Listens Only for Deprecated `max_daily_conversation_per_phone`](#54-defect-4-webhook-listens-only-for-deprecated-max_daily_conversation_per_phone)
   - [5.5. Defect 5: Missing DB Persistence in Quality Update Webhook](#55-defect-5-missing-db-persistence-in-quality-update-webhook)
   - [5.6. Defect 6: Dashboard Live Sync Guard Fails Silently](#56-defect-6-dashboard-live-sync-guard-fails-silently)
6. [Implementation Blueprint for Bug Fix](#6-implementation-blueprint-for-bug-fix)
   - [6.1. Update Meta API Client & Profile Queries](#61-update-meta-api-client--profile-queries)
   - [6.2. Revise `formatMessagingTier` Utility](#62-revise-formatmessagingtier-utility)
   - [6.3. Modernize Webhook Payload Handlers](#63-modernize-webhook-payload-handlers)
   - [6.4. Adjust Database Sync in Dashboard & Profile Routes](#64-adjust-database-sync-in-dashboard--profile-routes)
7. [Primary Source Citations & References](#7-primary-source-citations--references)

---

## 1. Executive Summary & Problem Statement

In `whatsapp-portal`, users have reported that the actual messaging limit assigned to their WhatsApp Business Account by Meta is not showing up properly (often defaulting to "Tier 1 (1K / 24h)" or remaining static and failing to reflect actual Meta limits like 250, 2,000, 10,000, etc.).

Primary source investigation against Meta's Graph API documentation (v24.0, v25.0, v26.0) and WhatsApp Business Platform engineering specifications reveals the root causes:

1. **Meta Deprecated Phone-Level `messaging_limit_tier`**: Meta transitioned messaging limits from individual phone numbers to the **Business Portfolio / WABA level**. In newer Graph API versions (including v26.0 configured in this project), Meta no longer reliably populates or returns `messaging_limit_tier` on the phone number node, causing API calls to return `undefined` or `null`.
2. **Hardcoded Fallbacks Masking the Absence**: Because Meta returned `undefined`, `lib/meta/client.ts` and `app/(dashboard)/profile/page.tsx` fell back to hardcoded strings like `"TIER_1K"`.
3. **Meta Shifted Tier 1 from 1K to 2K**: Meta's standard verified baseline is now `TIER_2K` (2,000 conversations/24h), while unverified accounts start at `TIER_250` (250 conversations/24h). The project's helper `formatMessagingTier` in `lib/meta/constants.ts` completely lacks handling for `TIER_2K`.
4. **Outdated Webhook Field**: The webhook in `app/api/whatsapp/webhook/route.ts` reads `value.max_daily_conversation_per_phone` in `business_capability_update`, which Meta deprecated and phased out in favor of `value.max_daily_conversations_per_business`.

---

## 2. Meta Official Architecture: The Messaging Limit Paradigm

### 2.1. Definition & Scope of Messaging Limits
Per Meta documentation:
- **Messaging Limits** dictate the number of **unique WhatsApp user phone numbers** a business can message outside of an active customer service window (i.e. business-initiated messages using pre-approved templates) within a **moving 24-hour window**.
- **Customer Care Window (User-Initiated)**: Messages sent in response to an inbound customer query within 24 hours do **not** count towards this limit.
- Limits apply regardless of the message type (Marketing, Utility, or Authentication).

### 2.2. The Architectural Transition: Portfolio-Level Limits
Historically, Meta enforced messaging limits per registered phone number. In late 2024 through 2025/2026:
- Limits are now calculated and enforced at the **Business Portfolio level** (and mirrored onto the WhatsApp Business Account).
- All WhatsApp Business phone numbers belonging to the same portfolio/WABA share this cumulative daily conversation limit.

### 2.3. Deprecation of `messaging_limit_tier`
- Primary source notice: The field `messaging_limit_tier` on `/{phone-number-id}` and inside `/{waba-id}/phone_numbers` has been **deprecated**.
- In Graph API v24.0+: Requesting `messaging_limit_tier` may return `null`, omit the field entirely, or return stale data.

### 2.4. New Canonical Field: `whatsapp_business_manager_messaging_limit`
- Meta introduced **`whatsapp_business_manager_messaging_limit`** as the canonical property.
- Supported Nodes:
  - **WhatsApp Business Account (WABA)**: `GET https://graph.facebook.com/{version}/{waba-id}?fields=whatsapp_business_manager_messaging_limit`
  - **Business Portfolio**: `GET https://graph.facebook.com/{version}/{business-id}?fields=whatsapp_business_manager_messaging_limit`
  - **Phone Number Node**: `GET https://graph.facebook.com/{version}/{phone-number-id}?fields=whatsapp_business_manager_messaging_limit` (also accessible via edge expansion `whatsapp_business_account{whatsapp_business_manager_messaging_limit}`)

---

## 3. Messaging Limit Tiers, Enums & Scaling Rules

### 3.1. Official Enum Values & Capacities
The `whatsapp_business_manager_messaging_limit` field returns an enum string:

| Enum String | Daily Unique Recipient Limit (24h) | Account Status / Stage |
| :--- | :--- | :--- |
| `TIER_50` | 50 | Unverified trial / restricted sandbox mode |
| `TIER_250` | 250 | Default starting limit for unverified business portfolios |
| `TIER_2K` | 2,000 | Baseline for verified businesses (replaces legacy Tier 1 / 1K) |
| `TIER_10K` | 10,000 | Tier 2 |
| `TIER_100K` | 100,000 | Tier 3 |
| `TIER_UNLIMITED` | Unlimited | Tier 4 (high-volume verified enterprise) |
| `UNTIERED` | Variable / Custom | Special or unconstrained partner setups |

### 3.2. Tier Transition from 1K to 2K
- In earlier platform iterations, the entry tier after verification was 1,000 (`TIER_1K`).
- Meta upgraded the base verified tier to **2,000 (`TIER_2K`)** to give growing businesses more room before requiring tier promotions.
- Legacy integrations expecting `TIER_1K` fail to match or improperly parse `TIER_2K`.

### 3.3. Automatic Scaling & Quality Triggers
Meta automatically upgrades a portfolio to the next messaging limit tier when:
1. The business maintains a **Medium (YELLOW)** or **High (GREEN)** quality rating over the preceding 7 days.
2. The business sends at least **50% of its current tier limit** in cumulative volume to unique recipients within the rolling 7-day period.
3. If criteria are met, Meta automatically upgrades the tier within 24 hours of reaching the threshold without requiring manual support intervention.

Conversely, if an account's quality rating drops to **Low (RED)** (due to user spam reports or blocks), Meta may restrict the account or downgrade the tier.

---

## 4. Official Graph API & Webhook Specifications

### 4.1. Querying WABA Node
To obtain the portfolio limit from the WhatsApp Business Account:

```http
GET https://graph.facebook.com/v26.0/{waba-id}?fields=id,name,whatsapp_business_manager_messaging_limit&access_token={access-token}
```

**Response Payload:**
```json
{
  "id": "123456789012345",
  "name": "Acme Corp WhatsApp",
  "whatsapp_business_manager_messaging_limit": "TIER_2K"
}
```

### 4.2. Querying Phone Number Node
When querying a phone number, request both the direct field and the parent WABA field to guarantee compatibility across older and newer Meta app versions:

```http
GET https://graph.facebook.com/v26.0/{phone-number-id}?fields=id,display_phone_number,verified_name,quality_rating,code_verification_status,status,name_status,whatsapp_business_manager_messaging_limit,messaging_limit_tier,whatsapp_business_account{id,name,whatsapp_business_manager_messaging_limit}&access_token={access-token}
```

**Response Payload:**
```json
{
  "id": "987654321098765",
  "display_phone_number": "+1 555 123 4567",
  "verified_name": "Acme Corp",
  "quality_rating": "GREEN",
  "code_verification_status": "VERIFIED",
  "status": "CONNECTED",
  "whatsapp_business_manager_messaging_limit": "TIER_2K",
  "whatsapp_business_account": {
    "id": "123456789012345",
    "name": "Acme Corp WhatsApp",
    "whatsapp_business_manager_messaging_limit": "TIER_2K"
  }
}
```

### 4.3. Webhook: `business_capability_update`
When Meta increases or modifies messaging capacity, it dispatches the `business_capability_update` webhook event to subscribed apps.

- **Modern Parameter (v24.0+)**: `max_daily_conversations_per_business`
- **Legacy Parameter (Deprecated)**: `max_daily_conversation_per_phone`

**Sample Payload:**
```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "{waba-id}",
      "changes": [
        {
          "value": {
            "max_daily_conversations_per_business": "TIER_10K",
            "max_phone_numbers_per_business": 2,
            "max_daily_conversation_per_phone": 10000
          },
          "field": "business_capability_update"
        }
      ]
    }
  ]
}
```

### 4.4. Webhook: `phone_number_quality_update`
When phone number quality changes, Meta also emits `current_limit` in the payload:

**Sample Payload:**
```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "{waba-id}",
      "changes": [
        {
          "value": {
            "display_phone_number": "+1 555 123 4567",
            "event": "UPGRADED",
            "current_limit": "TIER_10K",
            "new_quality_score": "GREEN"
          },
          "field": "phone_number_quality_update"
        }
      ]
    }
  ]
}
```

---

## 5. Codebase Audit & Root Cause Analysis

A systematic search across `whatsapp-portal` highlights 6 distinct defects causing the limit bug:

### 5.1. Defect 1: Querying Deprecated `messaging_limit_tier` on Phone Endpoint
- **Location**: `lib/meta/profile.ts:244` (`getWhatsAppPhoneDetails`)
- **Current Code**:
  ```ts
  const fields = [
    "id",
    "display_phone_number",
    "verified_name",
    "quality_rating",
    "code_verification_status",
    "messaging_limit_tier", // <--- Deprecated by Meta in v24+
    "status",
    "name_status",
    ...
  ];
  ```
- **Result**: Meta omits `messaging_limit_tier` or returns `undefined`. As a result, `data.messaging_limit_tier` is undefined, and `messagingLimitTier` in `WhatsAppPhoneDetailsData` is `undefined`.

### 5.2. Defect 2: Hardcoded Fallback to `"TIER_1K"` on Connect & Sync
- **Location**: `lib/meta/client.ts:548-550` (`fetchActualWhatsAppAccountData`)
- **Current Code**:
  ```ts
  const messageLimit =
    discoveredPhoneDetails?.messaging_limit_tier || "TIER_1K";
  ```
- **Result**: When Meta doesn't return `messaging_limit_tier`, the portal assigns `"TIER_1K"`. An unverified account with a true limit of 250 (`TIER_250`) is incorrectly saved to the database as `"TIER_1K"`.

### 5.3. Defect 3: Missing `TIER_2K` and Outdated Tier Mapping in `formatMessagingTier`
- **Location**: `lib/meta/constants.ts:81-115`
- **Current Code**:
  ```ts
  export function formatMessagingTier(tier?: string | null): FormattedTier {
    const normalized = (tier || "").toUpperCase().trim();

    if (normalized.includes("250")) {
      return { raw: "TIER_250", limit: 250, display: "250 / 24h", badge: "Tier 0 (250 / 24h)" };
    }
    if (normalized.includes("1K") || normalized === "TIER_1000" || normalized === "1000") {
      return { raw: "TIER_1K", limit: 1000, display: "1K / 24h", badge: "Tier 1 (1K / 24h)" };
    }
    if (normalized.includes("10K") || normalized === "TIER_10000" || normalized === "10000") {
      return { raw: "TIER_10K", limit: 10000, display: "10K / 24h", badge: "Tier 2 (10K / 24h)" };
    }
    ...
    return { raw: "TIER_1K", limit: 1000, display: "1K / 24h", badge: "Tier 1 (1K / 24h)" };
  }
  ```
- **Result**:
  - `TIER_2K` is **completely missing**.
  - `TIER_50` is placed *after* other checks (and can be shadowed or fall through).
  - Default fallback is hardcoded to `TIER_1K` (1,000 / 24h) even when no tier data exists.

### 5.4. Defect 4: Webhook Listens Only for Deprecated `max_daily_conversation_per_phone`
- **Location**: `app/api/whatsapp/webhook/route.ts:257-274`
- **Current Code**:
  ```ts
  if (field === "business_capability_update") {
    const maxDaily = value.max_daily_conversation_per_phone; // <--- Deprecated
    const maxPhones = value.max_phone_numbers_per_business;

    if (maxDaily && credential?.id) {
      await db
        .update(businessCredentials)
        .set({ messageLimitByMeta: String(maxDaily), updatedAt: new Date() })
        .where(eq(businessCredentials.id, credential.id));
    }
  ```
- **Result**: In v24+, Meta provides `max_daily_conversations_per_business`. Because `value.max_daily_conversation_per_phone` is null/omitted in modern webhooks, the `if (maxDaily && credential?.id)` branch never executes, and updates to the user's limit are ignored.

### 5.5. Defect 5: Missing DB Persistence in Quality Update Webhook
- **Location**: `app/api/whatsapp/webhook/route.ts:195-204`
- **Current Code**:
  ```ts
  if (field === "phone_number_quality_update") {
    publishRealtimeEvent("account:status", userId, {
      type: "phone_number_quality_update",
      phoneNumberId,
      currentLimit: value.current_limit,
      newQualityScore: value.new_quality_score,
      event: value.event,
    }).catch(() => {});
    continue;
  }
  ```
- **Result**: Meta passes `value.current_limit` (e.g. `TIER_10K`), but the webhook only broadcasts it over the realtime event channel without persisting it into `businessCredentials.messageLimitByMeta`.

### 5.6. Defect 6: Dashboard Live Sync Guard Fails Silently
- **Location**: `app/(dashboard)/page.tsx:50-58`
- **Current Code**:
  ```ts
  if (
    phoneDetails?.messagingLimitTier &&
    phoneDetails.messagingLimitTier !== credential.messageLimitByMeta
  ) {
    await updateBusinessCredentials(credential.id, {
      messageLimitByMeta: phoneDetails.messagingLimitTier,
    });
    credential.messageLimitByMeta = phoneDetails.messagingLimitTier;
  }
  ```
- **Result**: Because `phoneDetails.messagingLimitTier` is undefined (due to Defect 1), this condition evaluates to false every time the dashboard loads. The stale database record is never refreshed.

---

## 6. Implementation Blueprint for Bug Fix

To permanently fix the bug and ensure accurate limits are queried, stored, and displayed:

### 6.1. Update Meta API Client & Profile Queries
1. In `lib/meta/profile.ts`:
   - Update `getWhatsAppPhoneDetails` fields to include `whatsapp_business_manager_messaging_limit` and `whatsapp_business_account{id,name,whatsapp_business_manager_messaging_limit}` alongside `messaging_limit_tier`.
   - Resolve the tier with waterfall priority:
     1. `data.whatsapp_business_manager_messaging_limit`
     2. `data.whatsapp_business_account?.whatsapp_business_manager_messaging_limit`
     3. `data.messaging_limit_tier`
2. In `lib/meta/client.ts`:
   - Update `getWabaPhoneNumbers`, `getPhoneNumberDetails`, and `getMeWhatsAppBusinessAccounts` to query `whatsapp_business_manager_messaging_limit`.
   - Also query the WABA node directly: `GET /{wabaId}?fields=id,name,whatsapp_business_manager_messaging_limit`.
   - In `fetchActualWhatsAppAccountData`, set `messageLimitByMeta` to the real detected limit (defaulting to `"TIER_250"` for unverified accounts instead of `"TIER_1K"` if no data is returned).

### 6.2. Revise `formatMessagingTier` Utility
Update `lib/meta/constants.ts` to support all current Meta enums and normalize numeric values:
```ts
export interface FormattedTier {
  raw: string;
  limit: number;
  display: string;
  badge: string;
}

export function formatMessagingTier(tier?: string | null): FormattedTier {
  const normalized = (tier || "").toUpperCase().trim();

  if (normalized.includes("50") && !normalized.includes("250")) {
    return { raw: "TIER_50", limit: 50, display: "50 / 24h", badge: "Trial (50 / 24h)" };
  }
  if (normalized.includes("250")) {
    return { raw: "TIER_250", limit: 250, display: "250 / 24h", badge: "Tier 0 (250 / 24h)" };
  }
  if (normalized.includes("2K") || normalized === "TIER_2000" || normalized === "2000") {
    return { raw: "TIER_2K", limit: 2000, display: "2K / 24h", badge: "Tier 1 (2K / 24h)" };
  }
  if (normalized.includes("1K") || normalized === "TIER_1000" || normalized === "1000") {
    return { raw: "TIER_1K", limit: 1000, display: "1K / 24h", badge: "Legacy Tier 1 (1K / 24h)" };
  }
  if (normalized.includes("10K") || normalized === "TIER_10000" || normalized === "10000") {
    return { raw: "TIER_10K", limit: 10000, display: "10K / 24h", badge: "Tier 2 (10K / 24h)" };
  }
  if (normalized.includes("100K") || normalized === "TIER_100000" || normalized === "100000") {
    return { raw: "TIER_100K", limit: 100000, display: "100K / 24h", badge: "Tier 3 (100K / 24h)" };
  }
  if (normalized.includes("UNLIMITED")) {
    return { raw: "TIER_UNLIMITED", limit: 1000000, display: "Unlimited", badge: "Tier 4 (Unlimited)" };
  }
  if (normalized === "UNTIERED") {
    return { raw: "UNTIERED", limit: 1000000, display: "Custom / Untiered", badge: "Untiered" };
  }

  // Parse raw integers (e.g. from webhook maxDaily)
  const numMatch = normalized.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    if (num <= 50) return { raw: "TIER_50", limit: 50, display: "50 / 24h", badge: "Trial (50 / 24h)" };
    if (num <= 250) return { raw: "TIER_250", limit: 250, display: "250 / 24h", badge: "Tier 0 (250 / 24h)" };
    if (num <= 1000) return { raw: "TIER_1K", limit: 1000, display: "1K / 24h", badge: "Tier 1 (1K / 24h)" };
    if (num <= 2000) return { raw: "TIER_2K", limit: 2000, display: "2K / 24h", badge: "Tier 1 (2K / 24h)" };
    if (num <= 10000) return { raw: "TIER_10K", limit: 10000, display: "10K / 24h", badge: "Tier 2 (10K / 24h)" };
    if (num <= 100000) return { raw: "TIER_100K", limit: 100000, display: "100K / 24h", badge: "Tier 3 (100K / 24h)" };
    return { raw: "TIER_UNLIMITED", limit: 1000000, display: "Unlimited", badge: "Tier 4 (Unlimited)" };
  }

  return { raw: "TIER_250", limit: 250, display: "250 / 24h", badge: "Standard (250 / 24h)" };
}
```

### 6.3. Modernize Webhook Payload Handlers
In `app/api/whatsapp/webhook/route.ts`:
1. `business_capability_update`:
   ```ts
   const rawDailyLimit =
     value.max_daily_conversations_per_business ||
     value.max_daily_conversation_per_phone;
   ```
   Persist `rawDailyLimit` directly into `businessCredentials.messageLimitByMeta`.
2. `phone_number_quality_update`:
   When `value.current_limit` is present, update `businessCredentials.messageLimitByMeta`:
   ```ts
   if (value.current_limit && credential?.id) {
     await db
       .update(businessCredentials)
       .set({ messageLimitByMeta: String(value.current_limit), updatedAt: new Date() })
       .where(eq(businessCredentials.id, credential.id));
   }
   ```

### 6.4. Adjust Database Sync in Dashboard & Profile Routes
In `app/(dashboard)/page.tsx` and `app/api/whatsapp/profile/sync/route.ts`:
- Ensure that if `phoneDetails.messagingLimitTier` is populated, it updates `businessCredentials`.
- If phone details does not contain the limit, fallback to fetching the WABA limit directly via `GET /{wabaId}?fields=whatsapp_business_manager_messaging_limit`.

---

## 7. Primary Source Citations & References

1. **Meta Graph API Reference - WhatsApp Business Account**:
   - URL: [https://developers.facebook.com/docs/graph-api/reference/whatsapp-business-account/](https://developers.facebook.com/docs/graph-api/reference/whatsapp-business-account/)
   - Key Field: `whatsapp_business_manager_messaging_limit`
   - Description: "Maximum number of unique WhatsApp user phone numbers that your Business Manager account can message, outside of a customer service window, within a moving 24-hour period. This limit is shared across all WhatsApp phone numbers owned by your business."
2. **Meta WhatsApp Business Platform - Messaging Limits Documentation**:
   - URL: [https://developers.facebook.com/docs/whatsapp/messaging-limits](https://developers.facebook.com/docs/whatsapp/messaging-limits)
   - Scope: Business Portfolio level limits, automatic scaling criteria (50% threshold in 7 rolling days with High/Medium quality).
3. **Meta WhatsApp Cloud API Webhooks Reference**:
   - URL: [https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/reference](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/reference)
   - `business_capability_update`: Migration from `max_daily_conversation_per_phone` to `max_daily_conversations_per_business`.
   - `phone_number_quality_update`: Emits `current_limit` and `new_quality_score`.
4. **Meta Graph API Reference - WhatsApp Business Phone Number**:
   - URL: [https://developers.facebook.com/docs/graph-api/reference/whatsapp-business-account/phone_numbers/](https://developers.facebook.com/docs/graph-api/reference/whatsapp-business-account/phone_numbers/)
   - Field deprecation notice for `messaging_limit_tier`.
