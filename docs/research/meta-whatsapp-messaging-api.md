# Research: Meta WhatsApp Business Cloud API Architecture & Integration Guide

> **Target Project**: WhatsApp Web Portal (`whatsapp-portal`)  
> **Source Class**: High-trust primary documentation ([Meta for Developers](https://developers.facebook.com/docs/whatsapp/cloud-api), Meta Graph API reference, WhatsApp Business Platform specifications)  
> **Date**: September 2026  
> **Author**: Antigravity Research Agent  

---

## Table of Contents
1. [Executive Summary & Core Platform Hierarchy](#1-executive-summary--core-platform-hierarchy)
2. [Authentication, Credentials & Permissions](#2-authentication-credentials--permissions)
3. [The 24-Hour Customer Care Window & Conversation Rules](#3-the-24-hour-customer-care-window--conversation-rules)
4. [Outbound Messaging: Endpoints & Payload Specifications](#4-outbound-messaging-endpoints--payload-specifications)
   - [Text Messages](#41-text-messages)
   - [Media Messages (Images, Audio, Video, Documents, Stickers)](#42-media-messages)
   - [Interactive Messages (Buttons, Lists, Flows)](#43-interactive-messages)
   - [Message Templates (Marketing, Utility, Authentication)](#44-message-templates)
   - [Reactions & Contextual Replies](#45-reactions--contextual-replies)
   - [Marking Messages as Read](#46-marking-messages-as-read)
5. [Media Management Pipeline (Upload & Inbound Download)](#5-media-management-pipeline-upload--inbound-download)
6. [Webhooks Architecture: Real-time Inbound & Receipts](#6-webhooks-architecture-real-time-inbound--receipts)
7. [Throughput, Messaging Limits & Error Handling](#7-throughput-messaging-limits--error-handling)
8. [Mapping to This Project (`whatsapp-portal`) & Gap Analysis](#8-mapping-to-this-project-whatsapp-portal--gap-analysis)
9. [Primary Source Citations](#9-primary-source-citations)

---

## 1. Executive Summary & Core Platform Hierarchy

Meta's **WhatsApp Business Platform (Cloud API)** allows businesses to programmatically send and receive WhatsApp messages at enterprise scale via Meta's globally hosted Cloud API servers (replacing the legacy, self-hosted Docker On-Premises API).

### Hierarchy of Identifiers
To integrate effectively, the following distinct entities in Meta's Business Manager must be configured:

```
Meta Business Account (Business Manager ID)
  └── WhatsApp Business Account (WABA ID)
        └── Phone Number (Phone Number ID)
              ├── Display Phone Number (e.g. +1 555 199 8606)
              ├── Verified Name / Quality Rating / Messaging Limit
              └── Registered Message Templates (Scoped to WABA ID)
```

- **WABA ID (`whatsapp_business_account_id`)**: Holds ownership of billing, phone numbers, and approved Message Templates.
- **Phone Number ID (`phone_number_id`)**: The specific 15–16 digit numerical identifier for the sending phone number. **All outbound messaging API calls are made against the Phone Number ID, not the WABA ID or the phone number string.**
- **Graph API Base URL**: `https://graph.facebook.com/{version}/{PHONE_NUMBER_ID}/messages` (e.g., `v20.0` through `v26.0`).

---

## 2. Authentication, Credentials & Permissions

### Token Types
1. **System User Access Token (Production Standard)**:
   - Created under *Meta Business Manager → Business Settings → Users → System Users*.
   - Never expires (Permanent Token).
   - Recommended for backend server processes, automated webhooks, and BullMQ queues.
2. **User Access Token (OAuth Login / Embedded Signup)**:
   - Generated when a user connects their Meta account via OAuth (`whatsapp_business_management`, `whatsapp_business_messaging`).
   - Exchanges a short-lived token (1–2 hours) for a 60-day long-lived token via `GET /oauth/access_token?grant_type=fb_exchange_token`.
3. **Temporary Access Token (24 hours)**:
   - Generated on the Meta Developer App Dashboard for quick testing.

### Required Permissions (Scopes)
- `whatsapp_business_messaging`: Send text, media, interactive messages, and listen to inbound webhook events.
- `whatsapp_business_management`: Read/create/manage WABA details, templates, phone numbers, and business profiles.

---

## 3. The 24-Hour Customer Care Window & Conversation Rules

Meta enforces strict rules to protect WhatsApp users from spam while allowing natural customer service conversations.

```
       [Customer sends message to Business]
                         │
                         ▼
        ╔═════════════════════════════════╗
        ║   24-Hour Service Window OPEN   ║
        ╚═════════════════════════════════╝
                         │
          ┌──────────────┴──────────────┐
          ▼                             ▼
   [Within 24 Hours]             [After 24 Hours]
   • Freeform text allowed       • Freeform text BLOCKED (Error 131047)
   • Rich media allowed          • ONLY Pre-approved Templates allowed
   • Interactive buttons/lists   • Must be Marketing, Utility, or Auth
   • Conversational replies      • Initiates new billable conversation
```

### Key Operational Rules:
1. **Customer-Initiated (Service) Session**:
   - Whenever an end-user sends an inbound message, a **24-hour customer service window** starts (or resets).
   - Within this window, the business can send **freeform messages** (standard text, attachments, voice notes, location, interactive buttons) without pre-approval.
2. **Business-Initiated Session (Outside 24h)**:
   - If the business wants to initiate contact, or if more than 24 hours have elapsed since the user's last inbound message, freeform messages will fail with:
     ```json
     {
       "error": {
         "message": "(#131047) Re-engagement message",
         "type": "OAuthException",
         "code": 131047,
         "error_data": {
           "details": "Message failed to send because more than 24 hours have passed since the customer last replied to this number."
         }
       }
     }
     ```
   - **Remedy**: The business MUST send a Meta-approved **Message Template** (Marketing or Utility). Once the user replies to that template, a fresh 24-hour service window opens.
3. **Conversation Pricing Categories**:
   - **Service**: Inbound customer inquiries handled inside the 24h window.
   - **Utility**: Transactional updates (order confirmation, OTP, billing, shipping updates).
   - **Marketing**: Promotions, product launches, newsletters.
   - **Authentication**: One-time passcodes (OTP) with strict zero-tap or copy-code buttons.

---

## 4. Outbound Messaging: Endpoints & Payload Specifications

- **Endpoint**: `POST https://graph.facebook.com/{version}/{PHONE_NUMBER_ID}/messages`
- **Headers**:
  - `Authorization: Bearer <ACCESS_TOKEN>`
  - `Content-Type: application/json`

### 4.1. Text Messages

- **Length limit**: Maximum 4,096 UTF-8 characters.
- **`preview_url`**: Set to `true` to generate a link preview (requires the link to begin with `http://` or `https://` in the body).

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "text",
  "text": {
    "preview_url": false,
    "body": "Hello from our support team! How can we assist you today?"
  }
}
```

### 4.2. Media Messages

Supported media types: `image`, `audio`, `video`, `document`, `sticker`.  
Media can be provided either by an external public **`link`** (HTTPS) or by a previously uploaded **`id`**.

| Media Type | Supported MIME Types | Max Size | Notes |
| :--- | :--- | :--- | :--- |
| **Image** | `image/jpeg`, `image/png` | 5 MB | Captions supported (max 1024 chars) |
| **Audio** | `audio/aac`, `audio/mp4`, `audio/mpeg`, `audio/amr`, `audio/ogg; codecs=opus` | 16 MB | For voice notes, send OGG Opus with `"voice": true` |
| **Video** | `video/mp4`, `video/3gpp` | 16 MB | H.264 video codec and AAC audio codec |
| **Document** | `application/pdf`, `text/plain`, `.doc`, `.xlsx`, etc. | 100 MB | Accepts optional `"filename"` parameter |
| **Sticker** | `image/webp` | 100 KB (static), 500 KB (animated) | Must be 512x512 pixels exactly |

**Payload Example (Image by Link):**
```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "image",
  "image": {
    "link": "https://company.com/assets/invoice-header.jpg",
    "caption": "Your payment receipt for Order #8921"
  }
}
```

### 4.3. Interactive Messages

Interactive messages improve conversion and simplify customer responses. When a user clicks a button or list row, an inbound webhook event is received with the selection ID.

#### A. Quick Reply Buttons (`type: "button"`)
- Maximum **3 buttons**.
- Maximum **20 characters** per button title.
- Each button has a developer-defined `id` (up to 256 chars).

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "interactive",
  "interactive": {
    "type": "button",
    "header": {
      "type": "text",
      "text": "Support Request #1042"
    },
    "body": {
      "text": "Would you like to speak with a human agent or view our FAQ?"
    },
    "footer": {
      "text": "DigitalDose Support Portal"
    },
    "action": {
      "buttons": [
        {
          "type": "reply",
          "reply": {
            "id": "btn_human_agent",
            "title": "Talk to Agent"
          }
        },
        {
          "type": "reply",
          "reply": {
            "id": "btn_faq",
            "title": "View FAQ"
          }
        }
      ]
    }
  }
}
```

#### B. List Messages (`type: "list"`)
- Up to **10 options** grouped in up to 10 sections.
- Radio button behavior: the user can choose only one item.
- Perfect for menu navigation, product catalogs, department selection.

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "interactive",
  "interactive": {
    "type": "list",
    "header": {
      "type": "text",
      "text": "Appointment Scheduling"
    },
    "body": {
      "text": "Please select a consultation department:"
    },
    "footer": {
      "text": "Select one option below"
    },
    "action": {
      "button": "Choose Department",
      "sections": [
        {
          "title": "Medical Services",
          "rows": [
            {
              "id": "dept_cardio",
              "title": "Cardiology",
              "description": "Heart and vascular consultations"
            },
            {
              "id": "dept_dental",
              "title": "Dental Clinic",
              "description": "Cleanings, orthodontics, and surgeries"
            }
          ]
        }
      ]
    }
  }
}
```

### 4.4. Message Templates

Templates are required for business-initiated outreach outside the 24-hour window.
- Templates must be submitted to Meta for approval via the Graph API (`POST /{WABA_ID}/message_templates`) or the Meta WhatsApp Manager UI.
- Variables use double curly braces: `{{1}}`, `{{2}}`.
- When sending, variables are mapped positionally under `components`.

**Dispatch Payload Example:**
```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "template",
  "template": {
    "name": "jaspers_market_order_confirmation_v1",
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
              "link": "https://company.com/receipt-banner.jpg"
            }
          }
        ]
      },
      {
        "type": "body",
        "parameters": [
          { "type": "text", "text": "John Doe" },
          { "type": "text", "text": "#ORD-98421" },
          { "type": "text", "text": "$145.50" }
        ]
      },
      {
        "type": "button",
        "sub_type": "url",
        "index": "0",
        "parameters": [
          { "type": "text", "text": "track/ORD-98421" }
        ]
      }
    ]
  }
}
```

### 4.5. Reactions & Contextual Replies

- **Quoting a message**: Include the `context` object containing the `message_id` (the `wamid...` string).
- **Sending an emoji reaction**:
```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "reaction",
  "reaction": {
    "message_id": "wamid.HBgLMOTE4MTA0ODQ1ODQzFQIAEhgg...",
    "emoji": "👍"
  }
}
```
*(To remove a reaction, send an empty string `""` for `emoji`).*

### 4.6. Marking Messages as Read

Marking inbound messages as read clears the unread indicator for the user on WhatsApp and sends blue checkmarks:
```json
{
  "messaging_product": "whatsapp",
  "status": "read",
  "message_id": "wamid.HBgLMOTE4MTA0ODQ1ODQzFQIAEhgg..."
}
```

---

## 5. Media Management Pipeline (Upload & Inbound Download)

Media cannot be passed as raw base64 strings in message payloads. Meta requires binary uploads or streaming downloads.

### 5.1. Outbound Media Upload
If you do not have a public HTTPS URL for a file, upload it directly to Meta:
- **Endpoint**: `POST https://graph.facebook.com/{version}/{PHONE_NUMBER_ID}/media`
- **Headers**: `Authorization: Bearer <TOKEN>`
- **Content-Type**: `multipart/form-data`
- **Fields**:
  - `file`: Binary file stream
  - `type`: MIME type (e.g. `image/png`, `application/pdf`)
  - `messaging_product`: `"whatsapp"`
- **Response**:
  ```json
  {
    "id": "482019482019482"
  }
  ```
- *Note: Uploaded media IDs are retained on Meta servers for **30 days**.*

### 5.2. Inbound Media Download Pipeline
When a user sends an image, document, or voice note to your WhatsApp number, the webhook does **not** contain the file itself. It provides an `id` and `mime_type`.

**The 2-Step Download Process:**
1. **Step 1 — Retrieve Temporary Download URL**:
   - `GET https://graph.facebook.com/{version}/{MEDIA_ID}` with `Authorization: Bearer <TOKEN>`
   - Response:
     ```json
     {
       "url": "https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=482019482019482&...",
       "mime_type": "image/jpeg",
       "sha256": "3a525f...",
       "file_size": 245100,
       "id": "482019482019482"
     }
     ```
2. **Step 2 — Stream the Binary File**:
   - Make an HTTP GET request to the `url` retrieved in Step 1.
   - **Crucial Requirement**: You **MUST** include the `Authorization: Bearer <TOKEN>` header on this request; otherwise, Facebook CDN will reject it with a 403/401 error.
   - Stream the response buffer to your local storage or S3/Supabase bucket (`/lib/media-storage.ts`).

---

## 6. Webhooks Architecture: Real-time Inbound & Receipts

Webhooks deliver real-time inbound customer messages and delivery receipts (`sent`, `delivered`, `read`, `failed`).

### 6.1. Handshake Verification (GET)
When configuring the webhook URL in the Meta App Dashboard, Meta sends a GET request:
- Parameters:
  - `hub.mode`: Must equal `"subscribe"`
  - `hub.verify_token`: Custom string configured in your `.env`
  - `hub.challenge`: Random alphanumeric string sent by Meta
- Expected Response: Return the exact `hub.challenge` string with HTTP 200.

### 6.2. Security & Signature Verification (POST)
Every incoming POST payload includes a signature header:
- Header: `X-Hub-Signature-256: sha256=<hex_digest>`
- Algorithm: HMAC-SHA256 of the **raw, unparsed request body** using your `META_APP_SECRET`.
- Verification prevents spoofing attacks and ensures payload authenticity.

### 6.3. Incoming Webhook Structure
```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "4482102432109357",
      "changes": [
        {
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "15551998606",
              "phone_number_id": "1292469563946226"
            },
            "contacts": [
              {
                "profile": { "name": "Jane Doe" },
                "wa_id": "918104845843"
              }
            ],
            "messages": [
              {
                "from": "918104845843",
                "id": "wamid.HBgLMOTE4MTA0ODQ1ODQzFQIAEhgg...",
                "timestamp": "1725701920",
                "type": "text",
                "text": { "body": "Hi, I need help with my booking." }
              }
            ],
            "statuses": [
              {
                "id": "wamid.HBgLMOTE4MTA0ODQ1ODQzFQIAERgS...",
                "status": "delivered",
                "timestamp": "1725701925",
                "recipient_id": "918104845843"
              }
            ]
          },
          "field": "messages"
        }
      ]
    }
  ]
}
```

### 6.4. Processing Best Practices:
1. **Respond with HTTP 200 within 20 seconds**: Meta's webhook timeout is strict. If your webhook does not return HTTP 200 promptly, Meta retries with exponential backoff and will eventually degrade/disable your webhook.
2. **Idempotency**: Meta can deliver duplicate events under network retries. Always check whether the `wamid` already exists in your database before inserting.
3. **Queue Heavy Jobs**: For campaign tracking, AI auto-replies, or media streaming, push the event to a background queue (e.g., BullMQ / Redis) and immediately respond with `200 OK`.

---

## 7. Throughput, Messaging Limits & Error Handling

### 7.1. Messaging Limit Tiers
Business-initiated conversations (e.g., campaigns) are throttled by phone number tiers:
- **Tier 1**: 1,000 unique customers per rolling 24 hours.
- **Tier 2**: 10,000 unique customers per rolling 24 hours.
- **Tier 3**: 100,000 unique customers per rolling 24 hours.
- **Tier 4**: Unlimited unique customers.
- *Tier advancement happens automatically when message volume approaches 50% of the tier limit and Quality Rating remains High/Medium.*

### 7.2. Cloud API Throughput
- Default throughput: **80 messages per second** (combined inbound and outbound).
- Can be upgraded to **250+ messages per second** upon request for high-volume broadcast campaigns.

### 7.3. Critical Meta Error Codes

| Code | Subcode | Meaning | Actionable Resolution |
| :--- | :--- | :--- | :--- |
| **`100`** | — | Invalid Parameter / Bad format | Validate phone number E.164 format and JSON types before sending. |
| **`190`** | 463/467 | Access Token Expired or Invalid | Prompt user to re-authenticate or refresh System User Token. |
| **`130429`** | — | Rate Limit Hit | Back off immediately. Implement token bucket/leaky bucket in BullMQ. |
| **`131026`** | — | Message Undeliverable | The number does not have WhatsApp, has blocked the business, or hasn't accepted WhatsApp terms. Do not retry. |
| **`131030`** | — | Recipient not in allowed list | Common on sandbox/test numbers where recipient numbers must be explicitly whitelisted. |
| **`131047`** | — | Re-engagement message required | 24-hour customer window expired. Abort freeform text and send an approved template instead. |
| **`132000`** | — | Template does not exist | Template name or language code does not match approved template in WABA. |
| **`132001`** | — | Template parameter count mismatch | Number of parameters provided doesn't match `{{1}}`, `{{2}}` variables in the template. |
| **`132015`** | — | Template paused | Meta paused the template due to low quality rating / high user block rate. |

---

## 8. Mapping to This Project (`whatsapp-portal`) & Gap Analysis

### Current Codebase Assessment:
1. **Webhook Ingestion (`app/api/whatsapp/webhook/route.ts`)**:
   - ✅ Handshake verification (`GET`) is implemented with verify token checking.
   - ✅ HMAC-SHA256 signature verification (`POST`) is implemented with `META_APP_SECRET`.
   - ✅ Multi-tenant lookup by `phone_number_id` and fallback is in place.
   - ✅ Idempotency check via `getMessageByMetaId(metaMessageId)` is implemented.
   - ✅ Delivery receipts (`sent`, `delivered`, `read`, `failed`) update the database and trigger Socket.IO events.
   - ⚠️ **Gap**: Inbound media download is not yet downloading the actual binary files. When an image or document arrives, only the placeholder caption or type string is saved. The two-step download pipeline using `/lib/media-storage.ts` should be integrated here.

2. **Outbound Dispatch (`lib/meta/whatsapp-messaging.ts` & `app/api/messages/send/route.ts`)**:
   - ✅ Text message and basic template message dispatching are implemented.
   - ✅ 24-hour service window check (`isCustomerServiceWindowActive`) is written.
   - ⚠️ **Bug Identified in `app/api/messages/send/route.ts` line 76**: `if (isTemplate)` references an undeclared variable `isTemplate` (should be `const isTemplate = Boolean(templateData?.templateName);`).
   - ⚠️ **Gap**: Outbound media sending (sending images/PDFs from the MessageComposer) and Interactive Button/List messages are not yet wired into `whatsapp-messaging.ts`.

3. **Campaigns & Broadcast Queue (`bullmq/`)**:
   - ✅ `lib/meta/messages.ts` includes retry classification via `isPermanentMetaError()`.
   - ⚠️ **Recommendation**: Enforce a concurrency limit of 50–70 msgs/second in the BullMQ worker to stay safely under Meta's 80 msgs/second Cloud API rate limit.

---

## 9. Primary Source Citations

- **Meta WhatsApp Cloud API Reference**:  
  [https://developers.facebook.com/docs/whatsapp/cloud-api](https://developers.facebook.com/docs/whatsapp/cloud-api)
- **Messages API Specification**:  
  [https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages)
- **Media API Reference (Upload & Retrieve)**:  
  [https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media)
- **Webhooks Setup & Payload Reference**:  
  [https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview/](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/overview/)
- **Message Templates & Guidelines**:  
  [https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates](https://developers.facebook.com/docs/whatsapp/business-management-api/message-templates)
- **WhatsApp Cloud API Error Codes**:  
  [https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes](https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes)
- **24-Hour Customer Care Window & Conversation-Based Pricing**:  
  [https://developers.facebook.com/docs/whatsapp/pricing](https://developers.facebook.com/docs/whatsapp/pricing)
