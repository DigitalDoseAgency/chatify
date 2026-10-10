# Research: Meta WhatsApp Business Platform — Messages Webhook Reference & Bug Analysis

> **Target Codebase**: `whatsapp-portal` (`g:\CompanyDigitalDose\whatsapp-portal`)  
> **Source Classification**: High-Trust Official Primary Documentation ([Meta for Developers](https://developers.facebook.com/), WhatsApp Business Cloud API & Webhooks Engine Specifications)  
> **API Version**: Meta Graph API `v22.0` / `v26.0`  
> **Status**: Complete Primary Reference & Implementation Blueprint  

---

## Executive Summary

The **Meta WhatsApp Business Platform** utilizes an asynchronous webhook notification pipeline to communicate all event changes occurring within a WhatsApp Business Account (WABA). Under the primary webhook subscription field **`messages`**, Meta transmits two fundamental classes of communication events to the configured callback endpoint:
1. **Incoming Messages** sent by customers to the business phone number (encapsulated in `value.messages[]` alongside customer profile descriptors in `value.contacts[]`).
2. **Outgoing Message Lifecycle Receipts** tracking the delivery, read state, and failure diagnostics of outbound business messages (encapsulated in `value.statuses[]`).
3. **Companion & Mobile Message Echoes** dispatched when human agents or business owners send messages via the WhatsApp Business mobile application or linked devices under Coexistence mode (encapsulated under `value.messages[]` or `value.smb_message_echoes`).

A comprehensive investigation of the codebase (`app/api/whatsapp/webhook/route.ts`, `app/api/messages/send/route.ts`, `lib/db/queries/messages.ts`, and test suites) against official Meta specifications revealed critical bugs:
- **Outgoing Message Echo Desynchronization**: Messages sent from companion mobile devices or WhatsApp Business App are either dropped when dispatched under `field: "smb_message_echoes"` or erroneously saved as `direction: "inbound"`, which creates phantom contacts for the business itself and triggers bot automations against the business's own messages.
- **Outbound Message Missing Contact Association**: `app/api/messages/send/route.ts` creates outbound messages with `contactId: null`, detaching outbound agent responses from contact directory queries.
- **Monotonic Status Progression Gaps**: Lack of recipient read synchronization on conversation threads when `read` delivery receipts arrive from Meta.
- **Test Harness Contamination**: Global module overriding in `tests/api/conversations-typing.test.ts` overwriting `@/lib/meta/whatsapp-messaging` exports and causing cascade failures in `link-preview.test.ts` and `typing-indicator.test.ts`.

---

## 1. Official Meta Documentation: Webhook Architecture & Hierarchy

### 1.1 Webhook Delivery Model & SLA
- **Transport**: HTTPS POST requests with JSON payload.
- **Cryptographic Security**: Every POST request is cryptographically signed using HMAC-SHA256 with the application secret key and passed in the `X-Hub-Signature-256` HTTP request header (`sha256=<hex_digest>`).
- **Response SLA**: Meta requires the webhook callback endpoint to return an **HTTP 200 OK** response within **20 seconds**. If the endpoint times out or returns HTTP 4xx/5xx, Meta enters an exponential retry schedule for up to 7 days and may automatically pause the subscription.
- **Asynchronous Batching**: A single webhook delivery payload can contain multiple `entry` objects, each containing multiple `changes` records with batches of messages or statuses.

### 1.2 Top-Level Payload Envelope
```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "WHATSAPP_BUSINESS_ACCOUNT_ID",
      "changes": [
        {
          "field": "messages",
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "15550234567",
              "phone_number_id": "109876543210987"
            },
            "contacts": [ ... ],
            "messages": [ ... ],
            "statuses": [ ... ]
          }
        }
      ]
    }
  ]
}
```

---

## 2. Inbound Messages Reference (`value.messages[]`)

### 2.1 The Inbound Message Structure
Every inbound message in `value.messages[]` adheres to the following primary schema:

| Field | Type | Description |
| :--- | :--- | :--- |
| `from` | `string` | The sender's WhatsApp phone number (E.164 without leading `+`) or Business-Scoped User ID (`user_id`). |
| `id` | `string` | Canonical Meta WhatsApp Message ID (`wamid.HBgL...`). Unique across WhatsApp. |
| `timestamp` | `string` | Unix epoch timestamp (seconds) when Meta received the message from the customer. |
| `type` | `string` | The message format type (`text`, `image`, `audio`, `video`, `document`, `sticker`, `location`, `contacts`, `interactive`, `button`, `reaction`, `order`, `system`, `unsupported`). |
| `context` | `object` | Optional. Contextual metadata if the message is a reply to another message or forwarded. |
| `referral` | `object` | Optional. Present on the first inbound message if initiated via a Click to WhatsApp (CTWA) ad. |
| `identity` | `object` | Optional. Contains encryption identity hash details if the customer's encryption keys changed. |
| `errors` | `array` | Optional. Array of error objects if the message experienced delivery or structural anomalies. |

### 2.2 Contacts Object (`value.contacts[]`)
Accompanies inbound user messages:
```json
"contacts": [
  {
    "profile": {
      "name": "Jane Doe"
    },
    "wa_id": "16505551234",
    "user_id": "usr_abc123"
  }
]
```
- `profile.name`: Customer's self-configured WhatsApp display name.
- `wa_id`: The customer's E.164 phone number digits.
- `user_id`: Business-Scoped User ID (BSUID) for privacy-protected username accounts.

### 2.3 Comprehensive Inbound Message Types Reference

#### 1. Text Messages (`type: "text"`)
```json
{
  "from": "16505551234",
  "id": "wamid.HBgLMTY1MDM4Nzk0MzkVAgASGBQzQTRBNjU5OUFFRTAzODEwMTQ0RgA=",
  "timestamp": "1749416383",
  "type": "text",
  "text": {
    "body": "Hello, I am inquiring about your service packages."
  }
}
```

#### 2. Media Attachments (`image`, `video`, `audio`, `document`, `sticker`)
All inbound media payloads provide a Meta CDN `id`, `mime_type`, and cryptographic `sha256`:
- `audio`: Includes `voice: boolean` (`true` for Push-to-Talk voice notes recorded with the mic button).
- `document`: Includes `filename?: string` and `caption?: string`.
- `sticker`: Includes `animated?: boolean`.
- *Note*: `audio.duration` does NOT exist in Meta's inbound webhook; audio duration is obtained by inspecting media metadata upon download.

#### 3. Location (`type: "location"`)
```json
{
  "from": "16505551234",
  "id": "wamid.HBgL...",
  "timestamp": "1749416400",
  "type": "location",
  "location": {
    "latitude": 37.4842,
    "longitude": -122.1488,
    "name": "Meta Headquarters",
    "address": "1 Hacker Way, Menlo Park, CA 94025"
  }
}
```

#### 4. Shared Contact Cards (`type: "contacts"`)
Delivers array of vCards containing `name`, `phones`, `emails`, `addresses`, and `org`.

#### 5. Interactive Replies (`type: "interactive"`)
Delivered when a customer interacts with interactive messages:
- `button_reply`: `{ id: string, title: string }`
- `list_reply`: `{ id: string, title: string, description?: string }`
- `nfm_reply`: WhatsApp Flows form submission `{ name: "flow", response_json: string }`

#### 6. Quick Reply Button (`type: "button"`)
From template quick replies: `{ payload: string, text: string }`.

#### 7. Emoji Reactions (`type: "reaction"`)
```json
{
  "from": "16505551234",
  "id": "wamid.HBgL...",
  "timestamp": "1749416420",
  "type": "reaction",
  "reaction": {
    "message_id": "wamid.TARGET_ORIGINAL_MESSAGE",
    "emoji": "👍"
  }
}
```
*Spec rule*: When a user removes a reaction, Meta sends `emoji: ""`. Reactions must attach to the referenced message and never spawn phantom chat bubbles.

#### 8. Catalog Cart Orders (`type: "order"`)
```json
{
  "from": "16505551234",
  "id": "wamid.HBgL...",
  "timestamp": "1749416450",
  "type": "order",
  "order": {
    "catalog_id": "9876543210",
    "text": "Please deliver between 2 PM and 4 PM",
    "product_items": [
      {
        "product_retailer_id": "PROD-SKU-1",
        "quantity": "2",
        "item_price": "29.99",
        "currency": "USD"
      }
    ]
  }
}
```

#### 9. Unsupported Messages (`type: "unsupported"`)
Delivered when a customer sends an unsupported format (e.g. Disappearing Message, Live Location, or Poll):
```json
{
  "from": "16505551234",
  "id": "wamid.HBgL...",
  "timestamp": "1749416500",
  "type": "unsupported",
  "errors": [
    {
      "code": 131051,
      "title": "Message type unknown",
      "message": "Message type is currently not supported."
    }
  ]
}
```

---

## 3. Outgoing Message Delivery Receipts (`value.statuses[]`)

### 3.1 Status Schema Reference
Tracks the asynchronous delivery lifecycle of messages sent by the business:
```json
{
  "id": "wamid.HBgLMTY1MDM4Nzk0MzkVAgASGBQzQTRBNjU5OUFFRTAzODEwMTQ0RgA=",
  "status": "delivered",
  "timestamp": "1749416390",
  "recipient_id": "16505551234",
  "conversation": {
    "id": "100000000000000",
    "expiration_timestamp": "1749502790",
    "origin": {
      "type": "service"
    }
  },
  "pricing": {
    "billable": true,
    "pricing_model": "CBP",
    "category": "service"
  },
  "biz_opaque_callback_data": "campaign_job_102"
}
```

### 3.2 Canonical State Machine
- `sent`: Successfully accepted by Meta's WhatsApp dispatch queue.
- `delivered`: Reached the recipient's phone or client.
- `read`: Opened and viewed by recipient (triggers blue ticks).
- `failed`: Terminal failure accompanied by `errors[]`.

### 3.3 Monotonic Status DAG
Due to asynchronous network routing, status webhooks frequently arrive out of order (e.g., `read` arriving before `delivered`, or a delayed `sent` arriving minutes later).
The database must strictly enforce the monotonic state machine:
`pending (0) -> sent (1) -> delivered (2) -> read (3)`
Downgrades (`read -> delivered` or `read -> sent`) must be rejected.

---

## 4. Companion & Outgoing Message Echoes (`smb_message_echoes`)

### 4.1 Coexistence Architecture
When a business operates under **WhatsApp Coexistence Mode**, the same phone number is active on both:
1. The **WhatsApp Business Mobile App** (on a phone or tablet).
2. The **WhatsApp Business Cloud API** (integrated into this portal).

When a staff member types and sends a message from the phone, Meta dispatches an echo to the webhook so the CRM stays in sync.
- **Webhook Field**: `smb_message_echoes` (or within `messages` where `from` equals the business's registered phone number).
- **Direction**: Must be recorded as **`outbound`**, NOT `inbound`!
- **Destination**: The recipient is the customer (`to` or `recipient_id`).
- **Bot Suppression**: Must **NEVER** trigger automated chatbot flows or AI auto-replies.

---

## 5. Identified Bugs & Implementation Fixes

### 5.1 Bug 1: Dropped or Misclassified Outgoing Message Echoes
- **Location**: `app/api/whatsapp/webhook/route.ts` line 433 (`if (field !== "messages") continue;`).
- **Fix**: Support both `field === "messages"` and `field === "smb_message_echoes"`.
- Detect if the message is from the business (`from === displayPhone` or `from === credential.phoneNumberId` or `field === "smb_message_echoes"`).
- For echoed messages, set `direction: "outbound"`, assign `status: "delivered"`, update conversation preview, and skip automated flow bot triggers.

### 5.2 Bug 2: Missing `contactId` on Outbound Message Send
- **Location**: `app/api/messages/send/route.ts` line 358 (`contactId: null`).
- **Fix**: Use `contactId: conversation.contactId || null` so outbound messages link properly to the contact record.

### 5.3 Bug 3: Conversation `readAt` and Customer Read Timestamp
- **Location**: `app/api/whatsapp/webhook/route.ts` & `lib/db/queries/messages.ts`.
- **Fix**: When `status === "read"`, record the authoritative read timestamp on the conversation (`readAt`).

### 5.4 Bug 4: Test Suite Module Pollution
- **Location**: `tests/api/conversations-typing.test.ts`.
- **Root Cause**: `mock.module("@/lib/meta/whatsapp-messaging")` replaced the entire module globally, stripping `sendWhatsAppTemplateMessage` and breaking subsequent tests.
- **Fix**: Preserve all existing exports when mocking or scope the mock cleanly.

### 5.5 Bug 5: `TypingThrottleController` Suppressing First Keystroke
- **Location**: `tests/inbox/typing-throttle.test.ts`.
- **Fix**: Initialize `lastSentAt = 0` and allow dispatch if `lastSentAt === 0` or `now - lastSentAt > cooldownMs`.
