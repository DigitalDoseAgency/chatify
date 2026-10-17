# WhatsApp Marketing Messages API Migration Guide: Sunsetting Cloud API Marketing Delivery

**Target System:** WhatsApp Business Platform, Meta Graph API v20.0+ / v26.0  
**Primary Source:** Official Meta Graph API Documentation, WhatsApp Business Platform Developer Guides & Changelogs  
**Status:** Comprehensive Technical Research & Architecture Specification  
**Publication Date:** October 2026  

---

## Executive Summary & Official Sunset Timeline

Meta has formally announced an architectural shift in how promotional and marketing traffic is delivered across the WhatsApp Business Platform:

> **Official Deprecation Notice:**  
> **On October 13, 2027**, Meta will sunset support for dispatching **Marketing Template Messages** through the standard WhatsApp Cloud API endpoint (`/{phone-number-id}/messages`).  
> All marketing traffic will consolidate exclusively onto the **Marketing Messages API for WhatsApp (MM API)** (formerly tested in pilot phases as *MM Lite*).

### What Is Changing vs. What Remains Unchanged

| Channel / Message Category | Current Cloud API (`/messages`) | Post-Sunset Architecture (Oct 13, 2027+) | Action Required |
| :--- | :--- | :--- | :--- |
| **Marketing Messages** (Promotions, Announcements, Discounts, Re-engagement) | Supported today | **DEPRECATED & SUNSET** on `/messages`. Routed strictly via `/{phone-number-id}/marketing_messages` | **Migrate endpoint & payload logic** |
| **Utility Messages** (Order confirmations, shipment updates, account alerts) | Supported | Remains on standard Cloud API (`/messages`) | None (stays on Cloud API) |
| **Authentication Messages** (OTPs, Zero-Tap, Copy-Code, Verification) | Supported | Remains on standard Cloud API (`/messages`) | None (stays on Cloud API) |
| **Service Messages** (24hr customer-initiated chat, replies, bot flows) | Supported | Remains on standard Cloud API (`/messages`) | None (stays on Cloud API) |
| **Interactive Messages** (Buttons, Lists, Catalogs, Flows inside 24hr window) | Supported | Remains on standard Cloud API (`/messages`) | None (stays on Cloud API) |

---

## 1. Why Meta Is Transitioning to the Marketing Messages API (MM API)

The standard WhatsApp Cloud API treats marketing messages as generic outbound template calls without delivery pacing or audience relevance matching. In contrast, the **Marketing Messages API** connects WhatsApp delivery directly into Meta's advertising and audience optimization engine.

### Key Architectural Advantages of the MM API

1. **Algorithmic Quality-Based Delivery Optimization:**
   - Instead of blasting bulk batches simultaneously, the MM API routes traffic through Meta's machine learning delivery pipelines.
   - Delivery is paced and prioritized for recipients during times they are most receptive to engagement, resulting in up to **~9% higher read and click-through rates**.
2. **Configurable Time-to-Live (TTL):**
   - Marketing campaigns can define an explicit message expiration window (`message_send_ttl_seconds`, ranging from **12 hours to 30 days**).
   - If an offline handset reconnects after a flash sale or weekend promotion has ended, Meta automatically drops the delivery instead of confusing the user with expired offers.
3. **Rich Media Formats (Exclusive GIF Support):**
   - The MM API natively introduces support for **animated image (GIF) headers**, which are unavailable for marketing templates on the legacy Cloud API.
4. **Automated Creative Optimization (ACO):**
   - Meta's engine can dynamically apply subtle image animations, contrast enhancements, and tailored visual treatments to creative assets to improve CTR.
5. **Spend Control via Max Price Bidding (`optimization_spec`):**
   - Senders can specify a bid cap (`bid_amount` per 1,000 deliveries) using `LOWEST_COST_WITH_BID_CAP`, preventing cost overruns in high-competition delivery windows.
6. **Full-Funnel Conversion Measurement:**
   - Direct integration with Meta Pixel and Conversions API (CAPI) enables attribution of downstream user actions (e.g. *Add to Cart*, *Purchase*, *Lead Form Submitted*) back to specific WhatsApp marketing dispatches.

---

## 2. API Endpoint Specification & Payloads

### 2.1 Dedicated Endpoint Comparison

#### Standard Cloud API Endpoint (Utility, Authentication, Service):
```http
POST https://graph.facebook.com/v26.0/{phone-number-id}/messages
Authorization: Bearer {access-token}
Content-Type: application/json
```

#### Dedicated Marketing Messages API Endpoint (Marketing Campaigns):
```http
POST https://graph.facebook.com/v26.0/{phone-number-id}/marketing_messages
Authorization: Bearer {access-token}
Content-Type: application/json
```

### 2.2 Permissions Required
- `whatsapp_business_messaging`: Required to send messages via both endpoints.
- `whatsapp_business_management`: Required to create, retrieve, and inspect template statuses.
- Meta App Dashboard onboarding approval: Must accept the *Marketing Messages Terms of Service* in the App Dashboard.

---

### 2.3 Dispatch Request Payloads

#### Standard Marketing Template Dispatch Payload:
```json
POST https://graph.facebook.com/v26.0/109876543210987/marketing_messages
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "15551234567",
  "type": "template",
  "template": {
    "name": "summer_sale_promo_2026",
    "language": {
      "code": "en_US"
    },
    "components": [
      {
        "type": "header",
        "parameters": [
          {
            "type": "image",
            "image": {
              "link": "https://assets.digitaldose.com/promotions/summer_banner.gif"
            }
          }
        ]
      },
      {
        "type": "body",
        "parameters": [
          {
            "type": "text",
            "text": "Alex"
          },
          {
            "type": "text",
            "text": "25% OFF"
          }
        ]
      },
      {
        "type": "button",
        "sub_type": "url",
        "index": "0",
        "parameters": [
          {
            "type": "text",
            "text": "SUMMER25"
          }
        ]
      }
    ]
  }
}
```

#### Advanced Payload with Bidding & Optimization Controls (`optimization_spec`):
```json
POST https://graph.facebook.com/v26.0/109876543210987/marketing_messages
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "15551234567",
  "type": "template",
  "template": {
    "name": "high_value_retargeting_offer",
    "language": {
      "code": "en_US"
    },
    "components": [
      {
        "type": "body",
        "parameters": [
          { "type": "text", "text": "VIP Customer" }
        ]
      }
    ]
  },
  "optimization_spec": {
    "bid_strategy": "LOWEST_COST_WITH_BID_CAP",
    "bid_amount": 15.50
  }
}
```

> [!NOTE]
> `bid_amount` is expressed as the maximum price in the account currency per 1,000 deliveries (CPM model). Meta charges the actual market delivery price up to this ceiling. The older `bid_spec` property is fully deprecated.

---

### 2.4 Time-to-Live (TTL) Configuration on Marketing Templates

TTL for marketing messages is configured at the template level via the `message_send_ttl_seconds` property:

```http
POST https://graph.facebook.com/v26.0/{whatsapp-business-account-id}/message_templates
{
  "name": "flash_sale_48h",
  "category": "MARKETING",
  "language": "en_US",
  "message_send_ttl_seconds": 172800,
  "components": [
    {
      "type": "BODY",
      "text": "Flash Sale: Grab 50% off for the next 48 hours only! Use code FLASH50."
    }
  ]
}
```

#### TTL Constraints by Category:
- **`MARKETING` Templates**: Permitted range is **43,200 to 2,592,000 seconds** (12 hours up to 30 days).
- **`AUTHENTICATION` Templates**: Permitted range is **60 to 600 seconds** (1 to 10 minutes).
- **`UTILITY` Templates**: Typically defaults to standard network delivery or immediate dispatch.

---

### 2.5 API Synchronous Response Structure

When Meta accepts the request for delivery, it returns an HTTP `200 OK` status with an accepted receipt containing the WhatsApp message ID (`wamid`):

```json
{
  "messaging_product": "whatsapp",
  "contacts": [
    {
      "input": "15551234567",
      "wa_id": "15551234567"
    }
  ],
  "messages": [
    {
      "id": "wamid.HBgLMTU1NTEyMzQ1NjcVAgARGBIyMEYzOTRGMzJFNkNGQUZGNEUA",
      "message_status": "accepted"
    }
  ]
}
```

> [!IMPORTANT]
> The synchronous `200 OK` indicates acceptance into Meta's delivery optimization queue. Actual transmission (`sent`), receipt (`delivered`), interaction (`read`), or drop/timeout (`failed`) is reported asynchronously via Webhooks.

---

## 3. Webhooks & Status Lifecycle Integration

The MM API reports status updates to the same Webhook endpoint configured for WhatsApp Cloud API. However, developers must account for specific enum and payload variations.

### 3.1 Status Webhook Payload with `marketing_lite`

When a marketing message sent via the MM API is delivered, Meta issues a status callback with distinct metadata:

```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "123456789012345",
      "changes": [
        {
          "field": "messages",
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "15550001122",
              "phone_number_id": "109876543210987"
            },
            "statuses": [
              {
                "id": "wamid.HBgLMTU1NTEyMzQ1NjcVAgARGBIyMEYzOTRGMzJFNkNGQUZGNEUA",
                "status": "delivered",
                "timestamp": "1776315600",
                "recipient_id": "15551234567",
                "conversation": {
                  "id": "e9b5f8a0c2d3e4f5",
                  "expiration_timestamp": "1776402000",
                  "origin": {
                    "type": "marketing_lite"
                  }
                },
                "pricing": {
                  "billable": true,
                  "pricing_model": "PMP",
                  "category": "marketing_lite"
                }
              }
            ]
          }
        }
      ]
    }
  ]
}
```

### 3.2 Critical Webhook Differences
1. **`conversation.origin.type`**: Set to `"marketing_lite"` (or `"marketing"`). Database schemas with rigid string checks must permit `"marketing_lite"`.
2. **`pricing.category`**: Returned as `"marketing_lite"`.
3. **`pricing.pricing_model`**: Typically `"PMP"` (Per-Message Pricing).
4. **Template Reclassification Events (`template_category_update`)**:
   - Meta continuously re-evaluates template categories algorithmically. If a template submitted under `UTILITY` is reclassified as `MARKETING`, a `template_category_update` webhook fires.
   - Applications must dynamically update their internal template registry to route future dispatches of that template to `/marketing_messages` rather than `/messages`.

---

## 4. Onboarding & Prerequisites

To begin dispatching via the MM API:

1. **Meta App Dashboard Terms Acceptance:**
   - Navigate to **App Dashboard > WhatsApp > Quickstart**.
   - Locate the card titled **“Improve ROI with Marketing Messages API for WhatsApp”** (or *“Improve ROI with marketing messages with optimizations”*).
   - Click **Get Started**, review the integration terms, and complete the click-through agreement.
2. **Ad Account & Pixel / CAPI Linkage (Optional but Recommended):**
   - Link the Meta Ad Account responsible for billing and campaign tracking to the WhatsApp Business Account (WABA).
   - Configure Meta Conversions API (CAPI) tokens to correlate message reads/clicks with website conversions.
3. **Template Synchronization Delay:**
   - When creating or modifying a marketing template, allow up to **10 minutes** for backend ad synchronization to complete across Meta's clusters before sending API requests. Dispatching immediately upon approval may trigger Graph API Error 100 (*Ad sync pending*).

---

## 5. Architectural Comparison: Cloud API vs. Marketing Messages API

```mermaid
graph TD
    A[Outbound Message Dispatcher] --> B{Message Type / Template Category}
    
    B -->|Utility Template| C["Standard Cloud API<br/>POST /{phone_id}/messages"]
    B -->|Authentication / OTP| C
    B -->|Inbound Response / 24h Window| C
    B -->|Interactive / Flow / Catalog| C
    
    B -->|Marketing Template| D["Marketing Messages API (MM API)<br/>POST /{phone_id}/marketing_messages"]
    
    C --> E[Immediate Meta Cloud Delivery]
    
    D --> F[Meta ML Delivery Optimization Engine]
    F --> G[Pacing & Audience Timing Analysis]
    F --> H[Creative Optimization / GIF Rendering]
    F --> I[TTL Expiration Tracking]
    
    E --> J[Customer WhatsApp Client]
    G --> J
    H --> J
    I -->|Active TTL| J
    I -->|Expired TTL| K[Silent Drop - No Stale Message]
    
    J --> L[Webhook Callback]
    L --> M[origin.type: marketing_lite]
    L --> N[origin.type: utility / authentication / service]
```

---

## 6. Migration Guide for the Current Codebase

### 6.1 Codebase Audit Findings

Our current codebase contains several direct calls to the legacy `/messages` endpoint for campaign and template dispatches:

1. **`lib/meta/messages.ts` (`sendWhatsAppCampaignMessage`)**:
   - Lines 355: Constructs `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`.
   - Used by BullMQ background campaign workers (`bullmq/worker.ts`).
2. **`lib/meta/whatsapp-messaging.ts` (`sendWhatsAppTemplateMessage`)**:
   - Line 265: Constructs `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`.
   - Used across inbox, campaigns, and API routes.
3. **`app/api/whatsapp/webhook/route.ts`**:
   - Status handler (Lines 1350–1376): Correctly captures `statusObj.conversation.origin?.type` and `statusObj.pricing.category`, but upstream consumers must ensure `"marketing_lite"` is recognized alongside `"marketing"`.

---

### 6.2 Recommended Dual-Routing Architecture

Rather than replacing `/messages` globally, we implement **intelligent category-aware routing**:

```typescript
/**
 * Resolves the appropriate Meta Graph API endpoint based on template category and message type.
 * Ensures compliance with Meta's October 13, 2027 marketing message migration deadline.
 */
export function getMetaMessagingEndpoint(
  apiVersion: string,
  phoneNumberId: string,
  category?: "MARKETING" | "UTILITY" | "AUTHENTICATION" | string,
  isTemplate = true
): string {
  const isMarketing = isTemplate && category?.toUpperCase() === "MARKETING";
  
  if (isMarketing) {
    return `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/marketing_messages`;
  }
  
  return `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
}
```

### 6.3 Step-by-Step Implementation Checklist

- [ ] **Phase 1: Dual-Routing Helper in `lib/meta/whatsapp-messaging.ts` & `lib/meta/messages.ts`**
  - Update `sendWhatsAppTemplateMessage` to accept an optional `category?: MetaTemplateCategory` parameter.
  - If `category === "MARKETING"`, direct the `POST` request to `/{phoneNumberId}/marketing_messages`.
  - Maintain `/messages` for `UTILITY`, `AUTHENTICATION`, and non-template customer care messages.
- [ ] **Phase 2: BullMQ Worker Campaign Optimization (`bullmq/worker.ts`)**
  - Pass the template's approved category from the campaign metadata to `sendWhatsAppCampaignMessage`.
  - Allow campaign managers to configure optional `optimization_spec` (bid caps) and message TTL when scheduling marketing broadcasts.
- [ ] **Phase 3: Webhook Schema & Type Verification**
  - Validate that `conversation.origin.type === "marketing_lite"` and `pricing.category === "marketing_lite"` are mapped to the marketing analytics funnel and do not throw validation errors in database queries.
- [ ] **Phase 4: Dynamic Reclassification Listener**
  - In `app/api/whatsapp/webhook/route.ts`, when `template_category_update` is received, persist the `new_category` in our database so that any template changed from `UTILITY` to `MARKETING` is immediately routed through `/marketing_messages`.
- [ ] **Phase 5: Terms Acceptance Verification**
  - Ensure operations / tenant onboarding documentation instructs businesses to accept the Marketing Messages Terms in their Meta App Dashboard before executing marketing campaigns.

---

## 7. Frequently Asked Questions (FAQ)

### Q1: Is Meta deprecating the entire WhatsApp Cloud API?
**No.** Meta is **not** deprecating the Cloud API. The deprecation applies solely to sending **marketing templates** over the standard `/messages` endpoint. The Cloud API remains the primary infrastructure for all utility, authentication, customer service, and conversational commerce messaging.

### Q2: Can we send Utility or Authentication templates to `/marketing_messages`?
**No.** Sending non-marketing templates to `/marketing_messages` will result in a Graph API Error 100 (*Category mismatch*). Non-marketing messages must remain on `/messages`.

### Q3: Do phone numbers or WABA IDs change?
**No.** Senders use the exact same Phone Number ID, WhatsApp Business Account ID, and System User Access Tokens. Both `/messages` and `/marketing_messages` operate concurrently on the same phone number.

### Q4: Does the MM API require different pricing?
**No.** The underlying country-specific rate card for marketing messages remains consistent. However, the MM API offers additional cost controls via `optimization_spec` bid caps.

### Q5: What is the deadline to migrate?
**October 13, 2027.** Senders can migrate today and take advantage of delivery pacing, GIF headers, and higher conversion rates well in advance of the sunset date.

---

## References & Official Sources
- [Meta Developers: Marketing Messages API for WhatsApp](https://developers.facebook.com/docs/whatsapp/marketing-messages)
- [Meta Developers: Send Marketing Messages Guide](https://developers.facebook.com/docs/whatsapp/marketing-messages/send)
- [Meta Developers: WhatsApp Cloud API Messages Endpoint Reference](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages)
- [Meta Developers: Message Templates Overview & Guidelines](https://developers.facebook.com/docs/whatsapp/message-templates)
- [Meta Developers: Webhooks for WhatsApp Business Platform](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks)
