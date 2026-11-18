# Meta Graph API v27.0 & WhatsApp Business Platform Changelog Research

**Date**: November 2026  
**Primary Source**: Official Meta for Developers Documentation (`developers.facebook.com`)  
**Scope**: Graph API v27.0, Marketing API v27.0, WhatsApp Business Platform (Cloud API & Management API)  
**Target Repository**: WhatsApp SaaS Portal (`META_API_VERSION: v26.0` &rarr; `v27.0`)  

---

## 1. Executive Summary

Meta officially released **Graph API v27.0** and **Marketing API v27.0** on **November 4, 2026**. Version 27.0 introduces changes across three key surfaces:
1. **Graph API Core Platform**: Strict restrictions on legacy request features (multi-ID, asynchronous batches, HTTP method overrides, field aliases) and new post-level AI self-disclosure controls.
2. **WhatsApp Business Platform / Cloud API**: Introduction of business calling permission modes (`call_permission_mode`), granular Embedded Signup error diagnostics (distinguishing active WhatsApp accounts), structural separation of WABA identity entities, and final enforcement of the Marketing Messages API.
3. **Meta Marketing API**: Deprecation of the legacy Catalog Batch endpoint (`/{catalog-id}/batch`), changes to Lookalike Audience delivery inheritance, and mobile targeting defaults for Sales campaigns.

---

## 2. Core Graph API v27.0 Platform Changes

### 2.1 Legacy Features Restriction (Enforced Across All Versions)
Starting November 4, 2026, Meta blocked **new applications** from utilizing legacy Graph API mechanisms, with existing apps barred from adding new implementations. Full removal is slated for Graph API v28.0:
- **Multi-ID Requests**: Querying multiple object IDs in a single root call (`GET /?ids=id1,id2`) is restricted.
- **Asynchronous Batch Requests**: Asynchronous batching (`include_headers`, async batching parameters) is deprecated. Standard synchronous batching (`POST /` with `batch` parameter) remains supported.
- **HTTP Method Overrides**: Overriding request verbs via URL query parameters (`?method=POST` on a GET request) or the `X-HTTP-Method-Override` header is blocked.
- **Field Aliasing**: Aliasing response keys (e.g., `fields=custom_name:first_name`) is blocked.
- **JSONP Callbacks**: JSONP callback execution (`?callback=...`) is restricted.
- **Date/Time Formatting Overrides**: URL-based date format overrides are deprecated in favor of ISO 8601 timestamps.

*Source: Meta for Developers — Graph API Changelog v27.0 (`developers.facebook.com/docs/graph-api/changelog/version27.0`)*

### 2.2 Pages API: AI-Generated Self-Disclosure
- **Endpoints**: `POST /{post-id}` and `POST /{page-post-id}`
- **New Parameter**: `is_ai_generated` (boolean, optional)
- **Behavior**: Apps can dynamically mark or clear self-disclosures indicating that content was generated using artificial intelligence (`true` to mark, `false` to remove, omitted to retain previous setting).

### 2.3 Page Insights Metrics Sunset
- **Deprecated Metric**: `total_video_consumption_rate` no longer returns data across all API versions as of early November 2026. This follows the v26.0 removal of 3-second video view and video reach metrics.

---

## 3. WhatsApp Business Platform & Cloud API (v27.0 Release Window)

### 3.1 Business Calling Settings (`call_permission_mode`)
- **Endpoints**: `GET/POST /{phone-number-id}/settings`
- **New Parameter**: `call_permission_mode`
- **Behavior**: Businesses can programmatically opt in or out of quality-based business-initiated calling.
- **Webhooks**: Changes to this configuration trigger the `account_settings_update` webhook.
- **Conversation Routing**: The entry point previously designated as "Incoming Call" is now unified under "Call" to account for bidirectional voice capabilities.

*Source: Meta for Developers — WhatsApp Business Platform Changelog (`developers.facebook.com/documentation/business-messaging/whatsapp/changelog`)*

### 3.2 Granular Embedded Signup Error Codes
Meta introduced refined error codes to replace generic failures (such as `2494064`) during partner-onboarded WhatsApp registration:
- **`3441069` & `3441070`**: Triggered when the phone number being registered is currently active on the consumer WhatsApp or WhatsApp Business mobile app. The business must delete the account inside the mobile app prior to Cloud API registration.
- **Sunset Notice**: Embedded Signup versions `v2` and `v3` are formally deprecated, requiring migration to `v4` or preview `v5`.

### 3.3 Direct Send & Template Messaging Safeguards
- **Direct Send OTP Deprecation**: Automatic detection and extraction of OTP codes from unstructured plain-text messages is disabled. Apps must send structured `template` messages with interactive OTP copy buttons (`otp.code` parameter).
- **Message Pacing**: Direct Send broadcasts are now subject to portfolio-level pacing thresholds; delivery status updates return pacing events via status webhooks.

### 3.4 Marketing Messages API Enforcement
- **Routing**: Meta continues enforcing the transition of high-volume marketing broadcasts from standard `/{phone-number-id}/messages` to the dedicated `/{phone-number-id}/marketing_messages` endpoint, supporting campaign bid strategies (`optimization_spec`).

### 3.5 Extended Free CTWA Conversation Window
- **Attribution Window**: Free conversations initiated via Click-to-WhatsApp (CTWA) ads are extended up to **7 days** (168 hours) from the initial user-initiated message, up from the previous 72-hour attribution window.

---

## 4. Meta Marketing API v27.0 Changes

### 4.1 Catalog Batch Endpoint Deprecation
- **Deprecated**: `POST /{catalog-id}/batch`
- **Required Replacement**: `POST /{catalog-id}/items_batch` (Catalog Items Batch API) with status polling via `GET /{catalog-id}/check_batch_request_status`.

### 4.2 Lead Ads Phone OTP Verification
- **Endpoints**: `GET /{lead-gen-form-id}`, `POST /{page-id}/leadgen_forms`
- **New Parameter**: `phone_otp_verification_type`
- **Allowed Values**: `NOT_ENABLED`, `OTP_REQUIRED`, `OTP_OPTIONAL` (with `OTP_OPTIONAL` restricted to eligible ad accounts).

### 4.3 Ad Sets, Reach & Frequency Deprecations
- **Deprecated Parameter**: `meta_moment_maker_spec` is deprecated on ad sets and reach/frequency predictions. Requests in v27.0 passing this parameter fail with an API version validation error. Third-party apps must use the `product_type` parameter (`ADS_BURST` or `ADS_SUPER_BURST`).

### 4.4 Lookalike Audiences Location Inheritance
- In v27.0, developers cannot set geographic locations within `lookalike_spec`. Lookalike audiences now automatically inherit delivery locations from targeting ad sets.

### 4.5 Sales Ad Sets & Mobile Defaults
- New eligible Sales ad sets targeting specific mobile devices/operating systems now have *"Reach more people across other mobile devices"* enabled by default unless specifically disabled.

---

## 5. Application Impact & Codebase Audit (`whatsapp-portal`)

An audit of the repository's Meta integration layer against v27.0 requirements reveals the following status:

| Integration Area | File Location | v27.0 Status | Impact / Action Required |
| :--- | :--- | :--- | :--- |
| **API Version Declaration** | `lib/meta/constants.ts` | `v26.0` default | Bump default fallback `META_API_VERSION` from `v26.0` to `v27.0`. |
| **Catalog Batch Mutations** | `lib/meta/catalog.ts` | **COMPLIANT** | Already uses `/{catalogId}/items_batch` and `checkBatchStatus`. No breaking change from `/{catalog-id}/batch` deprecation. |
| **Marketing Messages Endpoint**| `lib/meta/constants.ts`<br>`lib/meta/messages.ts` | **COMPLIANT** | `resolveMetaMessagingEndpoint` already routes marketing templates to `/{phoneNumberId}/marketing_messages`. |
| **Marketing Ad Sets** | `lib/meta/ads-orchestrator.ts` | **COMPLIANT** | Does not utilize `meta_moment_maker_spec` or location in `lookalike_spec`. |
| **Conversions API (CAPI)** | `lib/meta/conversions.ts` | **COMPLIANT** | Standard server-to-server CAPI hashing via SHA-256 remains 100% compliant. |
| **Embedded Signup Diagnostics** | `components/settings/whatsapp/...` | **ENHANCEMENT** | Add mappings for error codes `3441069` and `3441070` to display actionable phone number deregistration guidance. |

---

## 6. Official References

1. **Meta Graph API Changelog v27.0**:  
   https://developers.facebook.com/docs/graph-api/changelog/version27.0
2. **Meta Marketing API Changelog v27.0**:  
   https://developers.facebook.com/docs/marketing-api/changelog/version27.0
3. **WhatsApp Business Platform Changelog**:  
   https://developers.facebook.com/documentation/business-messaging/whatsapp/changelog
4. **WhatsApp Cloud API Messages Endpoint**:  
   https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages
5. **Catalog Items Batch API Documentation**:  
   https://developers.facebook.com/docs/commerce-platform/catalog/batch-api
