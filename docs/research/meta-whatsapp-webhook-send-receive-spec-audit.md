# Research: Meta WhatsApp Business Platform — Outbound & Inbound Webhook Specification Audit

> **Target Codebase**: `whatsapp-portal` (`g:\Company DigitalDose\whatsapp-portal`)  
> **Source Class**: High-trust primary documentation ([Meta for Developers](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview/), Meta Graph API v20.0/v21.0/v22.0 Reference, WhatsApp Cloud API & Business Management API Specifications)  
> **Date**: September 2026  
> **Status**: Complete Architecture & Gap Analysis  

---

## Executive Summary

A comprehensive, end-to-end investigation of the **Meta WhatsApp Cloud API** and **Business Management API** specifications against the current codebase (`lib/meta/whatsapp-messaging.ts`, `lib/meta/messages.ts`, `app/api/messages/send/route.ts`, `app/api/whatsapp/webhook/route.ts`, and `bullmq/worker.ts`) reveals a series of structural mismatches and missing features across both **sending (outbound dispatch)** and **receiving (inbound webhook ingestion)**.

While previous fixes resolved database status transition monotonicity and inbound `metaMessageId` persistence, the current architecture still lacks:
1. **Outbound Correlative Metadata (`biz_opaque_callback_data`)**: Meta provides a 512-character pass-through string in all outbound messaging payloads that is echoed back verbatim in subsequent delivery status webhooks (`statuses[]`). Neither the individual message sender nor the broadcast campaign sender utilizes this parameter, breaking deterministic receipt correlation.
2. **Missing Outbound Message Types**: The outbound sending modules lack support for native `sticker`, `location`, `contacts` (vCards), `reaction` (business emoji reactions), and specialized `interactive` payloads (`flow`, `location_request_message`, `product`, and `product_list`).
3. **The Webhook Override Trap (`override_callback_uri`)**: Meta resolves webhook callback destinations in strict precedence: Phone Number override $\to$ WABA override $\to$ App Default Callback. If a WhatsApp phone number was previously managed by a BSP (Twilio, Gupshup, 360dialog, Wati) or another developer app, webhooks bypass the portal completely. The current codebase has no diagnostics or remediation for phone-level or WABA-level overrides.
4. **Missing Inbound Message Types (`order`, `interactive` subtypes, `unsupported`)**: When a customer checks out a shopping cart from a WhatsApp catalog, Meta emits an `order` message with structured items. The current webhook drops this into an unparsed placeholder string.
5. **Dropped Lifecycle Webhook Fields**: Critical operational webhooks—specifically `phone_number_name_update` (display name approval/rejection), `business_capability_update` (tier changes), `account_alerts` (policy warnings/bans), and `template_category_update` (utility vs. marketing reclassification)—are completely discarded because `route.ts` filters out everything where `change.field !== "messages"`.
6. **Top-Level Envelope Errors (`value.errors[]`)**: Meta delivers account-wide rate limits, template bans, and billing hold errors in `value.errors[]` at the change envelope level. These are currently ignored.

---

## 1. Outbound Messaging (Sending): Spec vs. Implementation

In the Meta WhatsApp Cloud API, outbound messages are posted to:
`POST https://graph.facebook.com/{API_VERSION}/{PHONE_NUMBER_ID}/messages`

### 1.1 Outbound Message Payload Matrix

The table below contrasts Meta's official API specifications with the current implementation in [`lib/meta/whatsapp-messaging.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts) and [`lib/meta/messages.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/messages.ts):

| Message Type | Official Meta Cloud API Spec | Current Codebase Status | Impact / Gap |
| :--- | :--- | :--- | :--- |
| **`text`** | Supports `body`, `preview_url` (boolean), `context.message_id`, `biz_opaque_callback_data`. | Implemented in `sendWhatsAppTextMessage`. | `preview_url` is hardcoded to `false` (cannot generate rich link preview cards). `biz_opaque_callback_data` omitted. |
| **`image` / `video` / `audio` / `document`** | Supports `id` or `link`, `caption`, `filename`, `voice` (audio PTT), `context.message_id`, `biz_opaque_callback_data`. | Implemented in `sendWhatsAppMediaMessage`. | Functional, but lacks `biz_opaque_callback_data`. |
| **`sticker`** | Meta requires `type: "sticker"` with `sticker: { id }` or `sticker: { link }` (static 512x512 or animated WebP $\le 500\text{ KB}$). | **Missing** | Cannot send stickers from chat UI or automated bots. |
| **`location`** | Meta requires `type: "location"`, `location: { latitude, longitude, name, address }`. | **Missing** | Agents or bot flows cannot send store locations, office addresses, or GPS coordinates. |
| **`contacts`** | Meta requires `type: "contacts"`, `contacts: [ { name: { formatted_name, ... }, phones: [ ... ], org: { ... } } ]`. | **Missing** | Cannot share business cards, support contact cards, or partner vCards natively. |
| **`reaction`** | Meta requires `type: "reaction"`, `reaction: { message_id: "<wamid>", emoji: "👍" }` (or `emoji: ""` to remove). | **Missing** | Agents cannot react with emojis to customer messages from the portal UI. |
| **`interactive: button`** | Supports up to 3 quick reply buttons with `id` and `title`. | Partially implemented. | No payload validation; `biz_opaque_callback_data` missing. |
| **`interactive: list`** | Supports up to 10 options divided across sections. | Partially implemented. | No payload validation; `biz_opaque_callback_data` missing. |
| **`interactive: location_request_message`** | Native button prompting the user to share their real-time device GPS location. | **Missing** | Cannot prompt customer for delivery/pickup location with a single tap. |
| **`interactive: product` / `product_list`** | Direct catalog shopping: single product or multi-product sections linked to a Meta Commerce Catalog (`catalog_id`). | **Missing** | Catalog commerce messages cannot be sent directly from the platform. |
| **`interactive: flow`** | WhatsApp Flows (native in-app forms, booking, surveys) via `action: { name: "flow", parameters: { flow_token, flow_id, ... } }`. | **Missing** | Flow trigger messages cannot be initiated from the messaging helper. |
| **`template`** | Supports `name`, `language: { code }`, `components: [ header, body, button, carousel ]`, `context.message_id`, `biz_opaque_callback_data`. | Implemented in `sendWhatsAppTemplateMessage` & `sendWhatsAppCampaignMessage`. | Missing `biz_opaque_callback_data` and `context.message_id` (cannot quote inbound messages with templates). |

---

### 1.2 The Missing Link: `biz_opaque_callback_data`

Meta's Cloud API provides a top-level parameter designed specifically for asynchronous webhook correlation:

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "16315551181",
  "type": "template",
  "biz_opaque_callback_data": "camp_9821_msg_45012",
  "template": {
    "name": "summer_promo",
    "language": { "code": "en_US" }
  }
}
```

#### Why this is essential:
1. **Zero-Overhead Webhook Routing**: When Meta delivers delivery receipts (`sent`, `delivered`, `read`, `failed`), it includes this exact string in `statuses[0].biz_opaque_callback_data`.
2. **Current Problem in Codebase**:
   - In [`app/api/whatsapp/webhook/route.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts#L566), the route attempts to read `statusObj.biz_opaque_callback_data`.
   - However, **neither** [`lib/meta/whatsapp-messaging.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts) nor [`lib/meta/messages.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/messages.ts) ever passes this parameter during dispatch!
   - As a result, when delivery receipts arrive, the webhook is forced to run redundant SQL lookups across `messages` and `campaign_messages` tables by `metaMessageId`.

---

### 1.3 Contextual Quoting (`context.message_id`)

Meta allows any outbound message (`text`, `media`, `interactive`, and `template`) to include:
```json
"context": {
  "message_id": "wamid.HBgLMTY..."
}
```
- While [`sendWhatsAppTextMessage`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts#L137) accepts `replyToMessageId`, [`sendWhatsAppTemplateMessage`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts#L191) and [`sendWhatsAppCampaignMessage`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/messages.ts#L107) omit `context` completely.
- When an agent responds to a customer inquiry after the 24-hour window using an approved utility template, the template cannot quote the customer's prior inquiry, disorienting the customer.

---

### 1.4 Link Previews (`preview_url: true`)

In [`sendWhatsAppTextMessage`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts#L134):
```typescript
text: {
  preview_url: false,
  body: text.trim(),
}
```
- By forcing `preview_url: false`, any links sent by agents (e.g. tracking links, invoices, product pages, calendar bookings) appear as raw text without title, thumbnail image, or site description.
- To fix this, `preview_url` must be configurable, defaulting to `true` when URLs (`http://` or `https://`) are detected in the body.

---

### 1.5 Read Receipts & Interaction Acknowledgments

Meta Cloud API specifies:
```http
POST /{PHONE_NUMBER_ID}/messages
{
  "messaging_product": "whatsapp",
  "status": "read",
  "message_id": "wamid.HBgLMTY..."
}
```
- In the current codebase, [`markWhatsAppMessageAsRead`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts#L664) is only called when an agent opens `/api/conversations/[id]/read`.
- When an automated flow bot or AI assistant responds to an incoming message, it does not mark the inbound message as read. As a result, customers see single or double gray checks instead of blue checks, giving the impression of an unattended bot.

---

## 2. Inbound Webhooks (Receiving): Spec vs. Implementation

### 2.1 The Webhook Routing Priority & Hidden Overrides (`override_callback_uri`)

A frequent cause of missing incoming messages or delivery receipts is **webhook overriding**.

Meta routes webhooks based on the following three-level hierarchy:

```
┌────────────────────────────────────────────────────────────────────────┐
│                      Meta Webhook Routing Hierarchy                     │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
                                   ▼
        ┌──────────────────────────────────────────────────────┐
        │ Level 1: Phone Number Level Override                 │
        │ Does /{PHONE_NUMBER_ID} have an active               │
        │ webhook_configuration.override_callback_uri?         │
        └──────────────────────────┬───────────────────────────┘
                                   │
                    ┌──────────────┴──────────────┐
                 YES│                             │NO
                    ▼                             ▼
        ┌───────────────────────┐   ┌──────────────────────────────────┐
        │ Delivered ONLY to     │   │ Level 2: WABA Level Override     │
        │ Phone Override URL    │   │ Does /{WABA_ID}/subscribed_apps  │
        │ (App is BYPASSED!)    │   │ have an override_callback_uri?   │
        └───────────────────────┘   └─────────────────┬────────────────┘
                                                      │
                                       ┌──────────────┴──────────────┐
                                    YES│                             │NO
                                       ▼                             ▼
                           ┌───────────────────────┐   ┌───────────────────────┐
                           │ Delivered ONLY to     │   │ Level 3: App Default  │
                           │ WABA Override URL     │   │ Delivered to default  │
                           │ (App is BYPASSED!)    │   │ App Webhook URL       │
                           └───────────────────────┘   └───────────────────────┘
```

#### Why This Breaks Webhooks Silently:
- If a client's WhatsApp Phone Number was previously registered with another BSP (e.g. Twilio, Gupshup, 360dialog, Wati) or configured using an embedded signup tool that set an `override_callback_uri`, Meta routes **all** inbound messages (`messages`, `statuses`, `message_echoes`) to that foreign URL.
- The Meta App Dashboard shows webhooks as "Verified", yet the portal server receives **zero inbound POST requests**.
- **Current Codebase Gap**: The project does not query `GET /{PHONE_NUMBER_ID}?fields=webhook_configuration` or `GET /{WABA_ID}/subscribed_apps?fields=override_callback_uri` during connection or troubleshooting, leaving no way to diagnose or clear an override.

---

### 2.2 Missing Inbound Message Types

In [`app/api/whatsapp/webhook/route.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts#L278-L372), the message parser handles `text`, `audio`, `image`, `video`, `document`, `sticker`, `location`, `contacts`, `interactive` (button/list/nfm), and `button`.

However, official Meta documentation specifies the following inbound types that are currently unhandled:

#### 1. Inbound Catalog Orders (`type: "order"`)
When a customer browses a business catalog and taps "Send Order to Business", Meta sends:
```json
{
  "from": "16315551181",
  "id": "wamid.HBgLMTY...",
  "timestamp": "1726354800",
  "type": "order",
  "order": {
    "catalog_id": "1234567890",
    "text": "Please deliver ASAP",
    "product_items": [
      {
        "product_retailer_id": "SKU_SHIRT_BLUE_L",
        "quantity": 2,
        "item_price": 29.99,
        "currency": "USD"
      }
    ]
  }
}
```
- **Current Behavior**: Line 370 falls into the catch-all `contentText = "[order message]"`.
- **Impact**: Catalog items, quantities, pricing, and notes are lost. No order record is created in the database.

#### 2. Inbound Location Request Responses (`type: "interactive"`)
When a user responds to an interactive `location_request_message`, Meta delivers:
```json
{
  "type": "interactive",
  "interactive": {
    "type": "location_request_message",
    "location_request_message": {
      "latitude": 37.4842,
      "longitude": -122.1488,
      "name": "Current Location",
      "address": "1 Hacker Way, Menlo Park, CA"
    }
  }
}
```
- **Current Behavior**: Ignored in `route.ts` line 348 (`nfm_reply` is checked, but not `location_request_message`), falling back to `"Interactive Message"`.

#### 3. Inbound Unsupported Messages (`type: "unsupported"`)
When a user sends an ephemeral voice message, live location pin, or initiates a WhatsApp call, Meta dispatches:
```json
{
  "type": "unsupported",
  "errors": [
    {
      "code": 131051,
      "title": "Unsupported message type",
      "message": "Message type is not supported by the WhatsApp Business API."
    }
  ]
}
```
- **Current Behavior**: Treated as unknown text `[unsupported message]`. Error code 131051 is not captured, and no friendly notice is displayed to the agent explaining why the customer's message could not be displayed.

---

### 2.3 Discarded Lifecycle & Quality Event Webhooks

In [`app/api/whatsapp/webhook/route.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts#L158-L190), the route only checks:
- `phone_number_quality_update`
- `message_template_status_update`
- `account_update`

Any change event with a different `field` name is immediately ignored via:
```typescript
if (field !== "messages") continue;
```

Meta publishes four other critical webhook fields that are completely dropped:

#### 1. `phone_number_name_update`
- **When Dispatched**: When Meta finishes reviewing a business phone number's display name change request.
- **Payload**:
  ```json
  {
    "field": "phone_number_name_update",
    "value": {
      "display_phone_number": "16315551181",
      "decision": "APPROVED", // or "DECLINED" / "EXPIRED"
      "requested_verified_name": "DigitalDose Support",
      "rejection_reason": "NAME_MISMATCH"
    }
  }
  ```
- **Consequence of Dropping**: The business owner never receives notification that their display name was approved or rejected without manually refreshing settings.

#### 2. `business_capability_update`
- **When Dispatched**: When Meta upgrades or downgrades messaging tier throughput (e.g. from Tier 1K to Tier 10K to Tier 100K) or modifies maximum registered phone numbers.
- **Payload**:
  ```json
  {
    "field": "business_capability_update",
    "value": {
      "max_daily_conversation_per_phone": 10000,
      "max_phone_numbers_per_business": 10
    }
  }
  ```
- **Consequence of Dropping**: Broadcast campaign throttles cannot adjust dynamically to updated tier limits.

#### 3. `account_alerts`
- **When Dispatched**: When Meta detects policy violations, spam reports, or temporary account holds.
- **Payload**:
  ```json
  {
    "field": "account_alerts",
    "value": {
      "entity_type": "WABA",
      "alert_type": "HIGH_BLOCK_RATE",
      "severity": "CRITICAL",
      "description": "Your account has a high block rate."
    }
  }
  ```
- **Consequence of Dropping**: The business remains unaware that an account-level violation has occurred until messages abruptly fail to send.

#### 4. `template_category_update`
- **When Dispatched**: When Meta automatically migrates an approved template from one category to another (e.g., from `UTILITY` to `MARKETING`), which directly impacts per-message billing rates.
- **Payload**:
  ```json
  {
    "field": "template_category_update",
    "value": {
      "message_template_id": "192837465",
      "message_template_name": "order_followup",
      "previous_category": "UTILITY",
      "new_category": "MARKETING"
    }
  }
  ```

---

### 2.4 Top-Level Webhook Envelope Errors (`value.errors[]`)

Meta webhooks can contain errors at three distinct levels:

```
┌───────────────────────────────────────────────────────────┐
│ Webhook Change Envelope (entry[].changes[].value)         │
│                                                           │
│ 1. value.errors[]        ◄── Top-Level (IGNORED BY CODE)  │
│    Account holds, rate-limits, billing blocks             │
│                                                           │
│ 2. value.messages[].errors[] ◄── Inbound Message Failure  │
│    Media decryption or corrupted payload                  │
│                                                           │
│ 3. value.statuses[].errors[] ◄── Delivery Failure (PARSED)│
│    Failed delivery receipts (e.g. 131047, 131030)         │
└───────────────────────────────────────────────────────────┘
```

- While `value.statuses[].errors[]` is parsed correctly, **`value.errors[]`** is completely ignored.
- When Meta temporarily halts outbound messaging due to an expired credit card or Graph API rate limit, `value.errors[]` is the only place Meta communicates the reason.

---

### 2.5 Inbound Encryption Key Changes (`identity` Object)

When a WhatsApp user reinstalls the app or migrates to a new phone, their end-to-end encryption identity key changes. Meta communicates this in the webhook envelope:

```json
{
  "identity": {
    "acknowledged": false,
    "created_timestamp": "1726354800",
    "hash": "4a7f9c2e..."
  }
}
```
- If the business application attempts to send messages to a recipient whose encryption identity has changed without acknowledging the change, Meta rejects subsequent outbound dispatches with **Error 131048: Identity changed**.
- The current webhook ignores the `identity` object.

---

## 3. End-to-End Correlation Architecture

The following diagram illustrates how outbound messages and inbound webhook events connect:

```mermaid
sequenceDiagram
    autonumber
    actor Agent as Agent / Campaign Queue
    participant MetaAPI as Meta Graph API (Cloud)
    participant Customer as Customer Device
    participant Webhook as Portal Webhook (/api/whatsapp/webhook)
    participant DB as PostgreSQL Database
    participant UI as Portal Web UI (Real-time)

    Note over Agent,MetaAPI: 1. OUTBOUND DISPATCH (Sending)
    Agent->>MetaAPI: POST /{PHONE_NUMBER_ID}/messages<br/>{ to, type, biz_opaque_callback_data, context }
    MetaAPI-->>Agent: HTTP 200 OK: { messages: [ { id: "wamid.HBgL..." } ] }
    Agent->>DB: createMessage() status="sent", metaMessageId="wamid.HBgL..."

    Note over MetaAPI,Customer: 2. CELLULAR / PACKET TRANSIT
    MetaAPI->>Customer: Delivers WhatsApp Message Packet
    Customer-->>MetaAPI: Device ACK: Received & Read

    Note over MetaAPI,Webhook: 3. INBOUND WEBHOOK DISPATCH (Receiving)
    MetaAPI->>Webhook: POST /api/whatsapp/webhook (statuses: delivered / read)<br/>{ id: "wamid.HBgL...", biz_opaque_callback_data, pricing, conversation }
    Webhook->>DB: updateMessageStatus() with monotonic check
    Webhook->>UI: emitMessageStatus() -> Updates ticks to Blue Delivered/Read

    Note over Customer,Webhook: 4. CUSTOMER INBOUND MESSAGE
    Customer->>MetaAPI: Customer replies (text, media, order, reaction)
    MetaAPI->>Webhook: POST /api/whatsapp/webhook (messages: inbound)<br/>{ from, type: "order", order: { ... }, context }
    Webhook->>DB: createMessage() direction="inbound"
    Webhook->>UI: emitNewMessage() -> Displays bubble in real-time chat
```

---

## 4. Comprehensive Gap & Remediation Matrix

| Category | Missing Component / Feature | Affected Files | Severity | Recommended Fix |
| :--- | :--- | :--- | :--- | :--- |
| **Sending** | `biz_opaque_callback_data` omitted | [`lib/meta/whatsapp-messaging.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts)<br/>[`lib/meta/messages.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/messages.ts)<br/>[`bullmq/worker.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/bullmq/worker.ts) | High | Pass `biz_opaque_callback_data` formatted as `camp_{id}_{msgId}` or `agent_{id}` on all outbound payloads. |
| **Sending** | Missing message types (`sticker`, `location`, `contacts`, `reaction`) | [`lib/meta/whatsapp-messaging.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts)<br/>[`app/api/messages/send/route.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/messages/send/route.ts) | Medium | Add typed helper functions: `sendWhatsAppReaction`, `sendWhatsAppLocation`, `sendWhatsAppContacts`, `sendWhatsAppSticker`. |
| **Sending** | Missing interactive subtypes (`flow`, `location_request_message`, `product_list`) | [`lib/meta/whatsapp-messaging.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts) | Medium | Add structured interactive payload builders and schema validation for Flows and Catalog messages. |
| **Sending** | `context.message_id` on templates | [`lib/meta/whatsapp-messaging.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts) | Medium | Support `replyToMessageId` in `sendWhatsAppTemplateMessage`. |
| **Sending** | `preview_url` hardcoded to `false` | [`lib/meta/whatsapp-messaging.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts#L134) | Low | Enable `preview_url: true` when a URL pattern is detected in the message text. |
| **Receiving** | Webhook overrides unchecked (`override_callback_uri`) | [`lib/meta/client.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/client.ts)<br/>[`app/api/whatsapp/subscribe/route.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/subscribe/route.ts) | High | Implement `checkAndClearWebhookOverrides(phoneNumberId, wabaId, accessToken)` to inspect and delete rogue overrides. |
| **Receiving** | Inbound `order` message parsed as raw string | [`app/api/whatsapp/webhook/route.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts#L370) | High | Parse `msg.order.product_items`, save structured cart in `metadata`, and format human-readable catalog order text. |
| **Receiving** | Discarded lifecycle webhooks (`phone_number_name_update`, `business_capability_update`, `account_alerts`, `template_category_update`) | [`app/api/whatsapp/webhook/route.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts#L158-L190) | Medium | Add event handlers for all four fields and publish Redis/Socket.IO events to update account status. |
| **Receiving** | Top-level envelope errors (`value.errors[]`) ignored | [`app/api/whatsapp/webhook/route.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts#L123) | Medium | Check `value.errors[]` and log/broadcast account warnings. |
| **Receiving** | Inbound `identity` key rotation unhandled | [`app/api/whatsapp/webhook/route.ts`](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts#L207) | Low | Persist customer identity hash to avoid 131048 delivery failures. |

---

## 5. Primary Documentation Citations

1. **Meta Cloud API Webhook Overview**:  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components)
2. **Meta Cloud API Messages Reference**:  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages)
3. **Webhook Callback Overrides (`override_callback_uri`)**:  
   [https://developers.facebook.com/docs/whatsapp/business-management-api/guides/manage-phone-numbers#override-callback-url](https://developers.facebook.com/docs/whatsapp/business-management-api/guides/manage-phone-numbers#override-callback-url)
4. **WhatsApp Business Account Subscribed Apps (`subscribed_apps`)**:  
   [https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/subscribed_apps](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/subscribed_apps)
5. **WhatsApp Interactive & Commerce Messages**:  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/messages/interactive-messages](https://developers.facebook.com/docs/whatsapp/cloud-api/messages/interactive-messages)
6. **Meta Error Codes & Delivery Failure Subcodes**:  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes](https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes)
