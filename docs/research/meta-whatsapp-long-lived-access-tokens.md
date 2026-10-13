# Research: Meta Long-Lived Access Tokens & Zero-Fallback Token Storage Architecture

> **Target Repository**: `whatsapp-portal`  
> **Source Class**: Primary Documentation ([Meta for Developers](https://developers.facebook.com/docs/facebook-login/guides/access-tokens/get-long-lived/), [WhatsApp Business Platform Embedded Signup](https://developers.facebook.com/docs/whatsapp/business-messaging/embedded-signup), [Meta Graph API v22.0 - v26.0 Reference](https://developers.facebook.com/docs/graph-api/reference/v26.0/debug_token), Meta System User Documentation)  
> **Date**: October 2026  
> **Status**: Completed & Verified Against Live Meta Graph API v26.0  

---

## 1. Executive Summary

In Meta WhatsApp Cloud API and Meta Marketing API integrations, access tokens govern every API call—including outbound messaging, media downloads, webhook subscriptions, and profile management.

The application previously suffered from a critical vulnerability: **silent fallback to short-lived tokens**.
When obtaining tokens via OAuth redirect or WhatsApp Embedded Signup:
1. An authorization `code` is exchanged for an initial access token (standard User Access Token valid for only 1 to 2 hours).
2. The code then called `getLongLivedAccessToken(shortLivedToken)` to upgrade to a 60-day long-lived token via `grant_type=fb_exchange_token`.
3. **The Silent Fallback Flaw**: If the `fb_exchange_token` exchange failed for any reason (network fluctuation, Meta API rate-limiting, misconfigured secrets, or parameter mismatch), `getLongLivedAccessToken` caught the error, logged a console warning, and returned `{ access_token: shortLivedToken }`.
4. The caller routes (`/api/whatsapp/embedded-signup`, `/api/whatsapp/callback`, and `/api/ads/auth/callback`) took this returned token and saved it directly into PostgreSQL `business_credentials.access_token`.
5. 1 to 2 hours later, the short-lived token expired. All subsequent WhatsApp messaging failed with Meta OAuth error `Error 190: Error validating access token: Session has expired`.

This document details the primary-source specifications for obtaining, exchanging, and validating long-lived tokens, audits all token fallbacks in the codebase, and defines the zero-fallback architecture.

---

## 2. Primary Source Analysis: Meta Access Token Lifecycles

Meta classifies access tokens into distinct categories with rigorous expiration mechanics:

### 2.1 Token Categories & Lifespans

| Token Type | Issuer Endpoint | Default Lifespan | Renewal Mechanism | Behavior in SaaS / Multi-tenant |
| :--- | :--- | :--- | :--- | :--- |
| **Short-Lived User Access Token** | `GET /oauth/access_token?code={code}` | **1 – 2 hours** (typically 3600 – 7200s) | Cannot be refreshed in place; must be exchanged via `fb_exchange_token`. | **UNSUITABLE FOR DATABASE STORAGE**. Will cause complete outage within hours. |
| **Long-Lived User Access Token** | `GET /oauth/access_token?grant_type=fb_exchange_token` | **~60 days** (`expires_in: 5184000`) | User re-login or SDK background refresh during user activity. | Standard for user-consented integrations. |
| **Business Integration System User Token** | `GET /oauth/access_token?code={code}` (via Facebook Login for Business) | **Permanent / Non-Expiring** (`expires_at: 0`) | None needed; valid until app uninstalled or permissions revoked. | Ideal for Tech Providers managing customer WABAs On-Behalf-Of (OBO). |
| **System User Access Token** | Meta Business Suite -> System Users -> Generate Token | **Permanent / Non-Expiring** (`expires_at: 0`) | None needed; manually revocable. | Ideal for direct company infrastructure and backend daemon processes. |

> **Source**: [Meta Access Tokens Guide](https://developers.facebook.com/docs/facebook-login/guides/access-tokens/) & [Meta System Users Documentation](https://developers.facebook.com/docs/business-sdk/getting-started/system-users).

---

## 3. How to Obtain and Upgrade to a Long-Lived Access Token

### Step 1: Authorization Code Exchange
When a user completes Facebook OAuth or Embedded Signup (`FB.login`), Meta issues an authorization code.
The backend exchanges this code via server-to-server HTTP GET/POST:

```http
GET https://graph.facebook.com/v26.0/oauth/access_token
  ?client_id={META_APP_ID}
  &client_secret={META_APP_SECRET}
  &redirect_uri={REDIRECT_URI}
  &code={AUTHORIZATION_CODE}
```
*Note*: For WhatsApp Embedded Signup via JavaScript SDK, `redirect_uri` can be omitted (empty string) per Meta Embedded Signup specifications.

**Response**:
```json
{
  "access_token": "EAA...",
  "token_type": "bearer",
  "expires_in": 7200
}
```

### Step 2: Long-Lived Token Exchange (`grant_type=fb_exchange_token`)
To convert this short-lived token into a long-lived 60-day token:

```http
GET https://graph.facebook.com/v26.0/oauth/access_token
  ?grant_type=fb_exchange_token
  &client_id={META_APP_ID}
  &client_secret={META_APP_SECRET}
  &fb_exchange_token={SHORT_LIVED_TOKEN}
```

**Meta Graph API Response**:
```json
{
  "access_token": "EAA...",
  "token_type": "bearer",
  "expires_in": 5184000
}
```
*Note*: If the input token is already a Business Integration System User token, Meta either returns a long-lived bearer token with `expires_at: 0` or returns the same token.

### Step 3: Token Introspection & Longevity Verification (`/debug_token`)
Before writing any token to the database, verify its expiration and validity using Meta's official token inspection endpoint:

```http
GET https://graph.facebook.com/v26.0/debug_token
  ?input_token={TOKEN_TO_VERIFY}
  &access_token={META_APP_ID}|{META_APP_SECRET}
```

**Response Payload**:
```json
{
  "data": {
    "app_id": "2143065663087974",
    "type": "USER",
    "application": "Your Meta App Name",
    "data_access_expires_at": 1799587869,
    "expires_at": 0,
    "is_valid": true,
    "scopes": [
      "whatsapp_business_management",
      "whatsapp_business_messaging",
      "pages_show_list",
      "ads_management"
    ]
  }
}
```

### Verification Criteria for Long-Lived Tokens:
1. `is_valid === true` (Token is active and unrevoked).
2. `expires_at === 0` (Permanent System User / Business Integration token) **OR** `expires_at - now > 86400 * 30` (Remaining validity exceeds 30 days).
3. If `expires_at > 0` and remaining seconds `< 86400` (less than 24 hours), the token is short-lived. **Storing it in the database MUST be rejected.**

---

## 4. Forensic Codebase Audit: Identified Fallbacks

### Defect 1: Silent Fallback in `getLongLivedAccessToken`
- **Location**: `lib/meta/client.ts:185-192`
- **Current Vulnerable Implementation**:
  ```typescript
  if (!response.ok || data.error) {
    // Fall back to short-lived token if exchange fails
    console.warn(
      "[Meta OAuth Warning] Failed to exchange for long-lived token, falling back to short-lived token:",
      data.error?.message,
    );
    return { access_token: shortLivedToken, token_type: "bearer" };
  }
  ```
- **Consequence**: When long-lived exchange fails, the function silently suppresses the error and returns the short-lived token. The consuming route saves this short-lived token into the database, leading to session expiration within 1 to 2 hours.

### Defect 2: Lack of Longevity Assertion in Onboarding Endpoints
- **Locations**:
  - `app/api/whatsapp/embedded-signup/route.ts`
  - `app/api/whatsapp/callback/route.ts`
  - `app/api/ads/auth/callback/route.ts`
- **Problem**: None of the routes verified that the received token was genuinely long-lived or permanent before calling `upsertBusinessCredentials` or `updateMetaAdsCredentials`.

### Defect 3: Arbitrary Fallback in Messaging Limit Assignment
- **Location**: `app/api/whatsapp/embedded-signup/route.ts:119`
- **Problem**: `messageLimitByMeta: messageLimit || "TIER_250"` relied on a static string fallback instead of strictly resolving the tier from Meta's Graph API.

---

## 5. Implementation Plan: Zero-Fallback Long-Lived Token Architecture

1. **Refactor `getLongLivedAccessToken` (`lib/meta/client.ts`)**:
   - Eliminate the silent fallback completely.
   - If the HTTP response is not ok or `data.error` is present, throw a descriptive `Error`.
   - Never return `shortLivedToken` on failure.

2. **Add `ensureLongLivedAccessToken` Verification Function (`lib/meta/client.ts`)**:
   - Accepts a token (from code exchange or input).
   - First inspects the token via `debugAccessToken`:
     - If already permanent (`expires_at === 0`) or long-lived (`expires_at - now > 30 days`), validates scopes and returns it.
     - If short-lived or unverified, executes `getLongLivedAccessToken` via `fb_exchange_token`.
     - Inspects the newly exchanged token to guarantee that `expires_at === 0` or `expires_in > 86400 * 30`.
   - Throws an explicit error if the token cannot be upgraded or verified as long-lived.

3. **Enforce in All Route Handlers**:
   - `app/api/whatsapp/embedded-signup/route.ts`: Use `ensureLongLivedAccessToken`. Fail cleanly with HTTP 400/502 if long-lived token cannot be obtained.
   - `app/api/whatsapp/callback/route.ts`: Use `ensureLongLivedAccessToken`. Redirect with descriptive error if long-lived exchange fails.
   - `app/api/ads/auth/callback/route.ts`: Use `ensureLongLivedAccessToken`. Redirect with descriptive error if long-lived exchange fails.

4. **Database Verification**:
   - Verify that all active records in `business_credentials` contain verified long-lived/permanent tokens (`expires_at === 0`).
