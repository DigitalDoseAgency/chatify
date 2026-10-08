# Research & Investigation: Meta Graph API Page Node & WhatsApp Linkage

> **Target Endpoint**: `app/api/whatsapp/ads/verify/route.ts`  
> **Error Encountered**: `OAuthException (#100) Tried accessing nonexisting field (connected_whatsapp_phone_number) on node type (Page)`  
> **Source Class**: Primary sources (Meta Graph API v26.0 Official Reference, Meta Marketing API Specs, Live Graph API Diagnostics)  
> **Date**: September 2026  
> **Author**: Antigravity Research Agent  

---

## Executive Summary

During Meta Ads configuration and diagnostic verification in the WhatsApp Portal (`/settings` -> **Meta Ads & Conversions API (CAPI)** and `/ads` -> **AdCreationWizard** preflight check), the Facebook Page verification step failed with the following error:

```text
(#100) Tried accessing nonexisting field (connected_whatsapp_phone_number)
```

Through primary-source documentation research and direct probe calls against Meta Graph API v26.0 (`https://graph.facebook.com/v26.0/{page-id}`), we have confirmed:

1. **Non-Existent Field**: `connected_whatsapp_phone_number` is **not** a valid field on the Meta Graph API `Page` node. Querying it immediately triggers HTTP 400 Bad Request with Meta error code `100` (`OAuthException`).
2. **Documented Meta Page Fields**:
   - The primary identifiers on a Facebook Page are `id`, `name`, `link`, `is_published`.
   - The only documented WhatsApp boolean fields on the `Page` node are `has_whatsapp_number` and `has_whatsapp_business_number`.
   - On Meta's **New Pages Experience (NPE)**, direct reading of WhatsApp number data on the `Page` node is deprecated/redacted for platform privacy; querying `has_whatsapp_number` or `has_whatsapp_business_number` returns `200 OK` (omitting or returning `null` rather than throwing Error 100).
3. **How Meta Ads Validates WhatsApp Linkage**:
   - When creating "Ads that Click to WhatsApp" (CTWA) via the Marketing API, the ad set `promoted_object` requires `{"page_id": "<PAGE_ID>"}` with `destination_type: "WHATSAPP"`.
   - Meta's advertising backend automatically verifies asset linkage between the Facebook Page, Ad Account, and WhatsApp Business Account (WABA) at the Business Portfolio level upon ad set submission.
   - Meta does **not** provide or require a `connected_whatsapp_phone_number` field on the public Page node to run ads.

---

## 1. Live Primary-Source Probe Evidence

To verify the exact behavior of Meta Graph API v26.0, we executed probe requests against the live Facebook Page ID (`109590238181666` - "DigitalDose") using the active credentials in `.env.local` / `business_credentials`.

### Test 1: Original Code Query (`connected_whatsapp_phone_number`)
**Request**:
```http
GET https://graph.facebook.com/v26.0/109590238181666?fields=id,name,connected_whatsapp_phone_number&access_token=EAAedG1uUJWYBS...
```
**Meta Graph API Response**:
```json
HTTP/1.1 400 Bad Request
{
  "error": {
    "message": "(#100) Tried accessing nonexisting field (connected_whatsapp_phone_number)",
    "type": "OAuthException",
    "code": 100,
    "fbtrace_id": "AhhixjAiJ6u4dX6BYUNwuJl"
  }
}
```
*Conclusion*: Meta immediately aborts the entire query when an invalid field name is requested, preventing the client from even reading the valid `id` and `name` of the Page.

---

### Test 2: Canonical Page Identification (`id,name`)
**Request**:
```http
GET https://graph.facebook.com/v26.0/109590238181666?fields=id,name&access_token=EAAedG1uUJWYBS...
```
**Meta Graph API Response**:
```json
HTTP/1.1 200 OK
{
  "id": "109590238181666",
  "name": "DigitalDose"
}
```
*Conclusion*: The Facebook Page ID is 100% valid, actively exists on Facebook, and is fully accessible with the current access token.

---

### Test 3: Documented WhatsApp Boolean Fields (`has_whatsapp_number,has_whatsapp_business_number`)
**Request**:
```http
GET https://graph.facebook.com/v26.0/109590238181666?fields=id,name,has_whatsapp_number,has_whatsapp_business_number&access_token=EAAedG1uUJWYBS...
```
**Meta Graph API Response**:
```json
HTTP/1.1 200 OK
{
  "id": "109590238181666",
  "name": "DigitalDose"
}
```
*Conclusion*: Unlike `connected_whatsapp_phone_number`, requesting `has_whatsapp_number` and `has_whatsapp_business_number` does **not** fail with Error 100. Because this Page is on the New Pages Experience (NPE), Meta accepts the fields without error, returning `id` and `name`.

---

### Test 4: Page Edges Probe
**Request A**: `GET /v26.0/109590238181666/whatsapp_business_accounts`
- **Response**: `HTTP 400` -> `(#100) Tried accessing nonexisting field (whatsapp_business_accounts)`

**Request B**: `GET /v26.0/109590238181666/whatsapp_numbers`
- **Response**: `HTTP 400` -> `Code 2500: Unknown path components: /whatsapp_numbers`

*Conclusion*: Facebook Page nodes do not expose a read edge for WhatsApp Business accounts or numbers. The only documented edge on `Page` is `/{page_id}/page_whatsapp_number_verification`, which is strictly `POST`-only and used to submit an SMS/OTP verification code when linking a number in Meta Business Suite.

---

## 2. Meta Official Documentation References

### 2.1 Graph API Page Reference
- **Source**: [Meta Graph API Page Reference](https://developers.facebook.com/docs/graph-api/reference/page/)
- **Documented Fields**:
  - `id`: Numeric string representing the Facebook Page.
  - `name`: Name of the Page.
  - `link`: Page's URL on Facebook.
  - `has_whatsapp_number`: Boolean indicating whether a WhatsApp number is linked. (Note: Deprecated/null on New Pages Experience).
  - `has_whatsapp_business_number`: Boolean indicating whether the WhatsApp number is a WhatsApp Business number.

### 2.2 Meta Marketing API: Ads That Click to WhatsApp
- **Source**: [Meta Marketing API WhatsApp Ads Guide](https://developers.facebook.com/docs/marketing-api/guides/whatsapp-ads)
- **Ad Set Structure**:
  ```json
  {
    "name": "WhatsApp Click Ad Set",
    "optimization_goal": "CONVERSATIONS",
    "billing_event": "IMPRESSIONS",
    "destination_type": "WHATSAPP",
    "promoted_object": {
      "page_id": "<FACEBOOK_PAGE_ID>"
    }
  }
  ```
- **Ad Creative Structure**:
  ```json
  {
    "name": "WhatsApp Ad Creative",
    "object_story_spec": {
      "page_id": "<FACEBOOK_PAGE_ID>",
      "link_data": {
        "call_to_action": {
          "type": "MESSAGE_PAGE",
          "value": {
            "app_destination": "WHATSAPP"
          }
        }
      }
    }
  }
  ```
- **Mechanism**: Meta requires the `page_id`. When the campaign is launched, Meta verifies server-side that the advertiser's Business Portfolio links the Page and WhatsApp phone number. If they are linked in Meta Business Manager, the ad serves with the WhatsApp messaging CTA.

---

## 3. Root Cause in Codebase

In [`app/api/whatsapp/ads/verify/route.ts`](file:///G:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/ads/verify/route.ts):

```typescript
// Lines 111-125 (Before):
const pageRes = await fetch(
  `https://graph.facebook.com/${version}/${facebookPageId}?fields=id,name,connected_whatsapp_phone_number&access_token=${token}`,
  { method: "GET" }
);
const pageData = await pageRes.json();
if (pageRes.ok && pageData.id) {
  pageResult.valid = true;
  pageResult.name = pageData.name || "";
  pageResult.whatsappLinked = Boolean(pageData.connected_whatsapp_phone_number);
} else {
  pageResult.error = pageData.error?.message || "Invalid Page ID or unauthorized";
}
```

Because `connected_whatsapp_phone_number` is invalid:
1. `pageRes.ok` was always `false` (HTTP 400).
2. `pageResult.valid` was set to `false`.
3. `pageResult.error` was set to `(#100) Tried accessing nonexisting field (connected_whatsapp_phone_number)`.
4. The UI displayed a false-negative red error even though the Facebook Page ID was completely valid and accessible.

---

## 4. Remediation Plan

1. **Update `app/api/whatsapp/ads/verify/route.ts`**:
   - Query documented fields: `fields=id,name,has_whatsapp_number,has_whatsapp_business_number`.
   - If `pageRes.ok && pageData.id`, set:
     - `pageResult.valid = true`
     - `pageResult.name = pageData.name || ""`
     - `pageResult.whatsappLinked = Boolean(pageData.has_whatsapp_number || pageData.has_whatsapp_business_number)`
   - Provide a safe fallback: even if `whatsappLinked` is false (due to New Pages Experience privacy omission), `pageResult.valid = true` confirms that the Page exists and is authorized for this token.
2. **Update UI in `components/whatsapp/MetaAdsConfigCard.tsx`**:
   - When `page.valid` is `true`, clearly display the verified page name and status ("Page Verified" or "WhatsApp Linked").
3. **Verify via automated tests and live verification probe**:
   - Confirm preflight checks return HTTP 200 without Error 100.
