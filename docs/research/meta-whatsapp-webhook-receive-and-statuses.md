# Comprehensive Research: Meta WhatsApp Cloud API Webhooks — Message Receive & Status Receipts Deep Dive

> **Target Repository**: `whatsapp-portal` (`g:\Company DigitalDose\whatsapp-portal`)  
> **Source Classification**: High-Trust Official Primary Documentation ([Meta for Developers](https://developers.facebook.com/docs/whatsapp/), Meta Graph API Reference, Meta WhatsApp Business Platform specifications)  
> **Date**: September 2026  
> **Author**: Antigravity Research Agent  

---

## Executive Summary

A rigorous audit of the official Meta WhatsApp Business Cloud API documentation against the current codebase (`app/api/whatsapp/webhook/route.ts`, `lib/db/queries/messages.ts`, `lib/db/queries/campaign-messages.ts`, and `lib/meta/whatsapp-messaging.ts`) has uncovered **major discrepancies, protocol bugs, and state management defects** in both how incoming messages are received and how outbound message status receipts are ingested.

The most severe finding is a **silent failure of message idempotency and thread correlation**: in `app/api/whatsapp/webhook/route.ts`, when inbound messages are inserted into the database via `createMessage()`, the parameter `metaMessageId` is completely omitted. As a consequence:
1. Every inbound message is saved with `meta_message_id = NULL`.
2. The idempotency guard `getMessageByMetaId(metaMessageId)` fails to find existing messages on Meta webhook retries, resulting in duplicate message records and repeated bot executions.
3. Message reactions and quoted replies referencing the inbound `wamid` fail to resolve their target messages.

Furthermore, on message statuses:
- **Out-of-order Webhook Race Conditions**: Meta's distributed infrastructure does not guarantee FIFO delivery. Status receipts (`sent`, `delivered`, `read`) frequently arrive out of sequence. The current database query unconditionally overwrites message status, causing newer statuses like `read` to be downgraded to `delivered` or `sent` when delayed webhooks arrive.
- **Broadcast Campaign Status Black Hole**: Status receipts are only routed to the `messages` table. The `campaign_messages` table is completely bypassed, leaving broadcast campaigns perpetually stuck at 0% delivery and read rates.
- **Reactions Treated as Chat Messages**: Inbound emoji reactions are treated as new incoming chat bubbles (`"Reacted 👍"`), modifying conversation previews and triggering automated AI/flow handlers.
- **Lost Telemetry and Expiration Windows**: Crucial metadata provided by Meta—including `error_data.details`, `conversation.expiration_timestamp`, `pricing.category`, and `biz_opaque_callback_data`—is discarded or detached from conversation state management.

---

## 1. Architectural Foundations of Meta WhatsApp Webhooks

### 1.1. Delivery Model & Ingestion SLA
Meta's WhatsApp Cloud API delivers webhooks over HTTPS using an **at-least-once, asynchronous push notification model**:
- **20-Second Timeout Rule**: Your webhook endpoint must acknowledge receipt of the event by returning an **HTTP 200 OK** response within **20 seconds**. If the endpoint exceeds 20 seconds or returns an HTTP 4xx/5xx error, Meta flags delivery as failed.
- **Exponential Backoff & Retries**: Meta retries failed webhook deliveries with exponential backoff for up to **7 days** (decoupling retry delays from minutes to hours).
- **Endpoint Disablement**: If an endpoint consistently fails to return HTTP 200, Meta automatically flags the webhook subscription and pauses event delivery, requiring manual re-verification in the App Dashboard.
- **Concurrency & Batching**: Meta does not process events sequentially per conversation. A single webhook POST payload can contain multiple `entry` objects, multiple `changes` objects, and multiple elements inside `messages[]` or `statuses[]`. Events across different conversations (or even the same conversation) are dispatched concurrently from different server clusters.

### 1.2. Cryptographic Verification (`X-Hub-Signature-256`)
Meta signs every webhook payload with the App Secret using HMAC-SHA256:
- Header: `X-Hub-Signature-256: sha256=<hex_digest>`
- Algorithm: `HMAC-SHA256(raw_utf8_request_body, META_APP_SECRET)`
- **Security Requirement**: Verification must be performed on the **raw, unparsed body string** prior to JSON deserialization. Any body stream consumption or header mutation by middleware (such as Next.js session proxies) can alter bytes and fail validation. Verification must use a constant-time comparison (`crypto.timingSafeEqual`) to mitigate timing attacks.

### 1.3. The WABA Subscription Edge (`POST /{WABA_ID}/subscribed_apps`)
A common pitfall in WhatsApp Business API integrations is assuming that configuring the Webhook URL in the Meta App Dashboard is sufficient. While that verifies the `GET` verification challenge (`hub.challenge`), **live message and status events will never be routed to the app until the app subscribes to the WhatsApp Business Account**:
- **Endpoint**: `POST https://graph.facebook.com/{version}/{WABA_ID}/subscribed_apps`
- **Headers**: `Authorization: Bearer <SYSTEM_USER_OR_ADMIN_TOKEN>`
- Without this explicit registration, Meta discards all live webhook event routing for that WABA.

---

## 2. Inbound Message Processing (`value.messages[]`)

### 2.1. Complete Meta Inbound Payload Schema
Inbound messages arrive under `entry[].changes[].value.messages[]`. The standard envelope also includes `metadata` and `contacts`:

```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "WABA_ID",
      "changes": [
        {
          "field": "messages",
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "16505551111",
              "phone_number_id": "123456789012345"
            },
            "contacts": [
              {
                "profile": { "name": "John Doe" },
                "wa_id": "16505551234"
              }
            ],
            "messages": [
              {
                "from": "16505551234",
                "id": "wamid.HBgLMTY1MDU1NTEyMzQ...",
                "timestamp": "1726358400",
                "type": "text",
                "text": { "body": "Hello World" }
              }
            ]
          }
        }
      ]
    }
  ]
}
```

### 2.2. Supported Message Types Specification

Meta Cloud API supports 14 distinct inbound message types. Below is the official payload structure and expected handling for each:

| Message Type | Payload Structure (`msg.<type>`) | Description & Required Handling |
| :--- | :--- | :--- |
| **`text`** | `{"body": "string"}` | Free-form UTF-8 text message. Max 4096 characters. |
| **`image`** | `{"id": "media_id", "mime_type": "image/jpeg", "sha256": "...", "caption": "string"}` | Inbound image attachment. Requires two-step download via Graph API `/vX.X/{media_id}`. |
| **`video`** | `{"id": "media_id", "mime_type": "video/mp4", "sha256": "...", "caption": "string"}` | Inbound video attachment (MP4/3GPP). Max 16MB. |
| **`audio`** | `{"id": "media_id", "mime_type": "audio/ogg", "sha256": "...", "voice": true}` | Audio file or Push-to-Talk voice note (`voice: true` indicates recorded voice memo). |
| **`document`** | `{"id": "media_id", "filename": "doc.pdf", "mime_type": "application/pdf", "sha256": "...", "caption": "string"}` | Inbound document attachment (PDF, DOCX, XLSX, etc.). Max 100MB. |
| **`sticker`** | `{"id": "media_id", "mime_type": "image/webp", "sha256": "...", "animated": false}` | Static or animated WebP sticker. Max 100KB (static) or 500KB (animated). |
| **`location`** | `{"latitude": 37.422, "longitude": -122.084, "name": "Googleplex", "address": "1600 Amphitheatre Pkwy", "url": "..."}` | GPS location pin shared by user. `name` and `address` are optional. |
| **`contacts`** | `[{"name": {"formatted_name": "Jane Doe", "first_name": "Jane"}, "phones": [{"phone": "+1...", "type": "CELL"}]}]` | Shared vCard contact card(s). Can contain multiple contacts, addresses, emails, URLs, and organizations. |
| **`interactive`** | `{"type": "button_reply" \| "list_reply" \| "nfm_reply", ...}` | User response to interactive components (Quick Reply buttons, List menus, WhatsApp Flows). |
| **`button`** | `{"payload": "string", "text": "string"}` | User clicked a quick reply button in a Message Template. |
| **`reaction`** | `{"message_id": "wamid...", "emoji": "👍"}` | Emoji reaction attached to an earlier message. **Empty string `emoji: ""` indicates reaction removal**. |
| **`order`** | `{"catalog_id": "...", "text": "...", "product_items": [{"product_retailer_id": "...", "quantity": 1, "item_price": 99.99, "currency": "USD"}]}` | Inbound WhatsApp Commerce cart submission or order placement. |
| **`system`** | `{"body": "...", "identity": "...", "new_wa_id": "...", "wa_id": "...", "type": "user_changed_number"}` | System event: customer changed their phone number or encryption identity key changed. |
| **`unsupported`** | `{"errors": [{"code": 131051, "title": "Unsupported message type", "message": "..."}]}` | Customer sent an unsupported message type (e.g. poll, event, call link). Contains error details. |

### 2.3. Message Context Object (`msg.context`)
When a user replies to a message, forwards a message, or replies to a catalog product, Meta populates `msg.context`:

```json
{
  "context": {
    "from": "16505551234",
    "id": "wamid.HBgLMTY1MDU1NTEyMzQ...",
    "forwarded": true,
    "frequently_forwarded": false,
    "referred_product": {
      "catalog_id": "123456789",
      "product_retailer_id": "sku-red-shoes"
    }
  }
}
```
- `context.id`: The Meta Message ID (`wamid`) of the message that was quoted/replied to.
- `context.from`: The WhatsApp ID of the sender of the original quoted message.
- `context.forwarded`: `true` if the message was forwarded.
- `context.frequently_forwarded`: `true` if the message has been forwarded 5 or more times.

### 2.4. Click-to-WhatsApp (CTWA) Ad Referrals (`msg.referral`)
When a customer clicks a Facebook/Instagram ad that opens WhatsApp, their initial message carries the `referral` object:

```json
{
  "referral": {
    "source_url": "https://fb.me/...",
    "source_id": "2384910293849",
    "source_type": "ad",
    "headline": "50% Off Summer Sale",
    "body": "Shop now for exclusive deals",
    "media_type": "image",
    "image_url": "https://scontent...",
    "ctwa_clid": "ARBX987654321..."
  }
}
```
> **Meta Billing Rule**: Inbound conversations originating from a CTWA ad open a **72-hour free customer service window** during which no conversation or message charges apply.

---

## 3. Message Status Receipts (`value.statuses[]`)

### 3.1. Complete Meta Status Payload Schema
Status updates for messages sent **by the business** arrive under `entry[].changes[].value.statuses[]`:

```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "WABA_ID",
      "changes": [
        {
          "field": "messages",
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "16505551111",
              "phone_number_id": "123456789012345"
            },
            "statuses": [
              {
                "id": "wamid.HBgLMTY1MDU1NTEyMzQ...",
                "status": "delivered",
                "timestamp": "1726358415",
                "recipient_id": "16505551234",
                "conversation": {
                  "id": "1a2b3c4d5e6f7g8h",
                  "expiration_timestamp": "1726444815",
                  "origin": {
                    "type": "user_initiated"
                  }
                },
                "pricing": {
                  "billable": true,
                  "pricing_model": "CBP",
                  "category": "service"
                },
                "biz_opaque_callback_data": "campaign_broadcast_job_842"
              }
            ]
          }
        }
      ]
    }
  ]
}
```

### 3.2. Status Lifecycle States & Values

Meta emits five distinct status values in the `statuses[].status` field:

1. **`sent`**: The message has been accepted by Meta's WhatsApp servers and dispatched into the delivery queue.
2. **`delivered`**: The message has reached the recipient's phone or desktop client. (Two grey checkmarks on WhatsApp).
3. **`read`**: The recipient opened and read the message. (Two blue checkmarks on WhatsApp). *Note: If the recipient has disabled read receipts in WhatsApp privacy settings, this event will never be emitted.*
4. **`failed`**: The message could not be delivered. Accompanied by the `errors[]` array containing the specific Meta error code and description.
5. **`deleted`**: The message was deleted or revoked by the business within the allowable 2-day deletion window.

### 3.3. Out-of-Order Delivery & Distributed Race Conditions

In high-throughput environments and distributed networks, **Meta webhooks are not delivered sequentially**. The following behaviors are documented by Meta:
1. **`read` before `delivered`**: If the customer already has the chat thread open when an outbound message arrives, Meta may dispatch `delivered` and `read` almost simultaneously. Due to network path differences, your server may receive `read` *before* `delivered`.
2. **Delayed `sent` overwriting `read`**: If Meta's edge server encounters temporary latency, the initial `sent` status notification may be retried and arrive minutes *after* `delivered` or `read` has already been processed.
3. **Skipped `delivered`**: In certain mobile OS optimization scenarios, WhatsApp may omit the intermediate `delivered` receipt and emit only `read`.
4. **Multi-device Transient `failed`**: When a recipient has multiple linked companion devices (e.g. WhatsApp Web, iPad), Meta may emit a secondary failure if one companion device was disconnected, even though the primary smartphone successfully received the message.

#### The Monotonic State Transition Rule
To prevent status corruption, status progression must follow a strict, monotonic directed acyclic graph (DAG):

```mermaid
stateDiagram-v2
    [*] --> pending
    pending --> sent : (1) sent receipt
    sent --> delivered : (2) delivered receipt
    delivered --> read : (3) read receipt
    
    pending --> read : Direct read (chat open)
    sent --> read : Direct read
    
    pending --> failed : Error returned
    sent --> failed : Delivery failed
```

- **Rule 1**: A state transition is only permitted if `new_state_weight >= current_state_weight`.
- **Rule 2**: If the message is already `delivered`, an incoming `sent` receipt **must be ignored**.
- **Rule 3**: If the message is already `read`, incoming `sent` or `delivered` receipts **must be ignored**.
- **Rule 4**: If the message is already `read` or `delivered`, an incoming `failed` receipt from a companion device must not downgrade the message to a terminal failure; it should be logged in metadata as a partial delivery notice.

### 3.4. Conversation & Pricing Metadata
- **`conversation.id`**: A 24-hour conversation thread identifier assigned by Meta.
- **`conversation.expiration_timestamp`**: Exact Unix epoch timestamp (in seconds) when the active 24-hour customer service window closes. **This is Meta's authoritative server timestamp** and takes precedence over local client clock calculations.
- **`conversation.origin.type`**: Indicates how the conversation was initiated (`user_initiated`, `business_initiated`, `referral_conversion`).
- **`pricing.billable`**: Boolean indicating if Meta is billing for this message/conversation.
- **`pricing.category`**: Category applied:
  - `service`: Inbound user-initiated response within the 24-hour service window.
  - `utility`: Transactional notifications (order updates, account alerts, receipts).
  - `marketing`: Promotions, offers, product launches, newsletters.
  - `authentication`: OTPs and verification codes.
- **`pricing.pricing_model`**: Pricing model applied (e.g., `CBP` for Conversation-Based Pricing, or Per-Message Pricing).

### 3.5. Delivery Failure Error Structure (`errors[]`)
When `status === "failed"`, Meta delivers the failure details inside an `errors` array:

```json
{
  "id": "wamid.HBgLMTY1MDU1NTEyMzQ...",
  "status": "failed",
  "timestamp": "1726358420",
  "recipient_id": "16505551234",
  "errors": [
    {
      "code": 131047,
      "title": "Re-engagement message",
      "message": "More than 24 hours have passed since the customer last replied to this business. You must use an approved Message Template to reach this customer.",
      "error_data": {
        "details": "User last replied at 1726272000. Current time is 1726358420. Service window has expired."
      },
      "href": "https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes"
    }
  ]
}
```

#### Canonical Meta Delivery Error Codes
- **`131047`**: *Re-engagement Message Required*. More than 24 hours have passed since the user's last inbound message. Free-form messages are rejected; an approved template must be used.
- **`131026`**: *Message Undeliverable*. Recipient's phone number is not registered on WhatsApp, the user has blocked the business, or the device has been offline/powered down past Meta's retry TTL.
- **`131049`**: *Spam Rate Limit Hit*. The business has sent too many messages that recipients flagged as spam or blocked, triggering an automated temporary block.
- **`130429`**: *Cloud API Throughput Rate Limit*. The business has exceeded its messages-per-second (MPS) throughput tier.
- **`131056`**: *Pair Rate Limit Exceeded*. Too many messages were sent to the same recipient phone number in a short time window.
- **`131051`**: *Unsupported Message Type*. Message payload contained invalid parameters or format.
- **`131052` / `131053`**: *Media Download/Upload Failure*. Media file on Meta CDN expired or was corrupted.
- **`132000`–`132016`**: *Template Format / Parameter Mismatch*. Parameter counts, button URLs, or currency codes do not match the approved template schema.

### 3.6. `biz_opaque_callback_data` (Custom Correlation Tag)
When sending messages via `POST /{PHONE_NUMBER_ID}/messages`, developers can pass an optional tracking string:
```json
{
  "messaging_product": "whatsapp",
  "to": "16505551234",
  "type": "text",
  "text": { "body": "Your order has shipped!" },
  "biz_opaque_callback_data": "order_dispatch:order_id=9872:agent=4"
}
```
Meta echoes this exact string (up to 512 characters) back in all subsequent `statuses[]` webhooks for that message. This allows downstream systems to correlate delivery receipts directly with internal entities (e.g. broadcast jobs, specific campaigns, agent assignments) without requiring an index lookup on `metaMessageId`.

---

## 4. Specific Bugs Identified in the Current Codebase

A line-by-line inspection of the webhook handling logic in `app/api/whatsapp/webhook/route.ts` and associated queries in `lib/db/queries/messages.ts` and `lib/db/queries/campaign-messages.ts` identified **eleven distinct bugs**:

---

### Bug #1: Missing `metaMessageId` in `createMessage` Ingestion (Critical)
- **File**: `app/api/whatsapp/webhook/route.ts` (lines 435–453)
- **Code**:
  ```typescript
  const savedMessage = await createMessage({
    conversationId: conversation.id,
    contactId: contact?.id || null,
    businessId: userId,
    direction: "inbound",
    messageType: msgType,
    content: contentText,
    mediaUrl: mediaUrl || null,
    mediaMimeType: mediaMimeType || null,
    metaMediaId: rawMediaId || null,
    duration: audioDuration || null,
    status: "delivered",
    metadata: { ... },
    // BUG: metaMessageId is NOT passed here!
  });
  ```
- **Root Cause**: `createMessage` requires `metaMessageId` to populate the `messages.meta_message_id` column. Because it is omitted, every inbound message is inserted with `meta_message_id = NULL`.
- **Consequences**:
  1. **Idempotency is completely broken**: On line 214, `getMessageByMetaId(metaMessageId)` searches `WHERE meta_message_id = msg.id`. Since `meta_message_id` was never stored, it returns `undefined`. When Meta retries the webhook, duplicate messages are inserted and bots run multiple times.
  2. **Reactions fail**: When a user reacts to a message, line 301 searches `getMessageByMetaId(reaction.message_id)`. Because `meta_message_id` is null, the target message is never found and reactions are lost.
  3. **Quoted context replies fail**: When an agent or user quotes a message, the portal cannot find the quoted message.

---

### Bug #2: Emoji Reactions Stored as New Conversation Messages (UI/Logic Flaw)
- **File**: `app/api/whatsapp/webhook/route.ts` (lines 291–323, continuing to 435–476)
- **Code**:
  When `msgType === "reaction"`:
  ```typescript
  contentText = reaction?.emoji ? `Reacted ${reaction.emoji}` : "Removed reaction";
  // ... updates target message reaction ...
  // BUG: Does not return or continue!
  // Execution continues down to createMessage(), updateConversationLastMessage(), and routeInboundCustomerMessage()
  ```
- **Root Cause**: In Meta Cloud API, a reaction is an **event that updates a previous message**, not a new message. By letting execution continue, `route.ts` creates a new row in `messages` with `content: "Reacted 👍"`, updates the conversation's `lastMessage` snippet to `"Reacted 👍"`, increments unread count, and dispatches the reaction to the AI chatbot / flow router (`routeInboundCustomerMessage`).
- **Consequences**:
  - The chat history is polluted with `"Reacted 👍"` and `"Removed reaction"` message bubbles.
  - The AI assistant replies to emoji reactions as if the user typed text.
  - Unread badge counts increment on emoji reactions.

---

### Bug #3: Inbound Message Timestamp Ignored (Clock Skew & Ordering)
- **File**: `app/api/whatsapp/webhook/route.ts` (line 435)
- **Code**: `createMessage` does not set `createdAt`.
- **Root Cause**: Meta provides `msg.timestamp` (Unix epoch in seconds, e.g. `"1726358400"`). The codebase ignores this and lets PostgreSQL set `createdAt = defaultNow()`.
- **Consequences**: If the server experiences a network delay, backlog, or restart, messages are saved with the time the webhook was processed rather than when the customer sent them. In chat views ordered by `createdAt`, messages appear out of chronological order.

---

### Bug #4: Unconditional Status Overwrite (Out-of-Order Race Condition)
- **File**: `lib/db/queries/messages.ts` (lines 115–137, `updateMessageStatus`)
- **Code**:
  ```typescript
  const [updated] = await db
    .update(messages)
    .set({
      status, // Unconditionally writes newStatus: 'sent' | 'delivered' | 'read'
      ...(errorCode ? { errorCode } : {}),
      ...(errorMessage ? { errorMessage } : {}),
      updatedAt: new Date(),
    })
    .where(or(eq(messages.metaMessageId, metaMessageId), eq(messages.whatsappMessageId, metaMessageId)))
    .returning();
  ```
- **Root Cause**: There is no check against current message status.
- **Consequences**: If a user reads a message and Meta dispatches `read` followed by a delayed `delivered` or `sent` webhook, `updateMessageStatus` downgrades the status from `read` back to `delivered` or `sent`. The UI displays double grey checkmarks or single grey checkmarks instead of blue checkmarks.

---

### Bug #5: Broadcast Campaign Status Black Hole
- **File**: `app/api/whatsapp/webhook/route.ts` (lines 529–585)
- **Code**:
  ```typescript
  // Statuses are only passed to updateMessageStatus (which queries messages table)
  const updatedMsg = await updateMessageStatus(metaMessageId, newStatus, ...);
  // campaignMessages table is NEVER checked or updated!
  ```
- **Root Cause**: Outbound campaign messages are recorded in `campaign_messages` with `meta_message_id`. When Meta sends delivery receipts for campaign messages, `route.ts` only looks in `messages`.
- **Consequences**: Broadcast campaigns in the portal show 0% delivered, 0% read, and 0% failed, remaining permanently in `"sent"` or `"processing"`.

---

### Bug #6: Error Details Truncated in Status Ingestion
- **File**: `app/api/whatsapp/webhook/route.ts` (lines 539–546)
- **Code**:
  ```typescript
  if (newStatus === "failed" && Array.isArray(statusObj.errors) && statusObj.errors.length > 0) {
    errorCode = String(statusObj.errors[0].code || "");
    errorMessage =
      statusObj.errors[0].message ||
      statusObj.errors[0].title ||
      "Failed to deliver message";
  }
  ```
- **Root Cause**: Meta provides `statusObj.errors[0].error_data.details`, which contains the actual operational reason for the failure (e.g. *"User last replied at ... Service window expired"* or *"Account restricted"*). `route.ts` only extracts `message` and `title`, discarding `error_data.details`.
- **Consequences**: Admins and users cannot diagnose why a message failed because the specific failure reason is lost.

---

### Bug #7: Status Timestamp Discarded
- **File**: `app/api/whatsapp/webhook/route.ts` (line 566)
- **Code**: `statusObj.timestamp` is not passed to `updateMessageStatus` or stored.
- **Root Cause**: Meta delivers the exact second the status changed (`timestamp: "1726358415"`).
- **Consequences**: The database records when the webhook arrived (`new Date()`), not when the message was delivered or read. Delivery latency metrics (time between sent and delivered) cannot be accurately computed.

---

### Bug #8: Conversation Expiration Window Not Synchronized
- **File**: `app/api/whatsapp/webhook/route.ts` (lines 550–556)
- **Code**: `statusObj.conversation.expiration_timestamp` is stored only in the message's `metadata` JSON blob.
- **Root Cause**: Meta's authoritative Unix expiration timestamp is not written to the `conversations` record.
- **Consequences**: The portal calculates whether the 24-hour service window is open using `Date.now() - lastInbound.createdAt`. If client or server clocks drift, the portal may mistakenly block valid messages or allow invalid ones, triggering Meta error `131047`.

---

### Bug #9: Inbound Mark-as-Read Receipts Not Automated
- **File**: `app/api/whatsapp/webhook/route.ts` (lines 190–476)
- **Code**: Does not call `markWhatsAppMessageAsRead()`.
- **Root Cause**: In Meta's architecture, incoming messages remain in the "delivered" state (double grey ticks) on the customer's phone until the business explicitly sends a `POST /{PHONE_NUMBER_ID}/messages` with `status: "read"` and `message_id: "<wamid>"`. Currently, this is only triggered if a human agent visits the web UI.
- **Consequences**: When automated chatbot flows or AI assistants resolve customer inquiries, the customer's WhatsApp never shows blue read checkmarks.

---

### Bug #10: Unsupported Message Types Silently Misclassified
- **File**: `app/api/whatsapp/webhook/route.ts` (lines 362–365)
- **Code**:
  ```typescript
  } else {
    contentText = `[${msgType} message]`;
  }
  ```
- **Root Cause**: Inbound types such as `order`, `system`, and `unsupported` (which carries `msg.errors[]`) are saved as generic strings without preserving structured data (e.g. order line items, system update type, or reason for unsupportability).

---

### Bug #11: `biz_opaque_callback_data` Ignored
- **File**: `app/api/whatsapp/webhook/route.ts` (lines 529–572)
- **Code**: `statusObj.biz_opaque_callback_data` is completely omitted from extraction.
- **Root Cause**: Meta supports passing custom tracking strings on send and returns them in status webhooks.
- **Consequences**: Bulk dispatches, automation workflows, and CRM synchronizations cannot correlate delivery receipts with original task IDs.

---

## 5. Architectural Gap & Remediation Matrix

| Component | Meta Specification Requirement | Current Codebase Behavior | Impact Severity | Remediation Blueprint |
| :--- | :--- | :--- | :--- | :--- |
| **Inbound Deduplication** | Identify duplicates using `msg.id` (`wamid`) | `createMessage` drops `metaMessageId`; stored as `null` | 🔴 **Critical** | Pass `metaMessageId: msg.id` in `createMessage` payload. |
| **Reaction Ingestion** | Event attached to `reaction.message_id`; empty emoji removes reaction | Inserts new message `"Reacted 👍"`, triggers flow/bot | 🟠 **High** | Update target message metadata and `return`/`continue` early. |
| **Inbound Timestamp** | `msg.timestamp` is authoritative Unix seconds | Ignored; defaults to `defaultNow()` | 🟡 **Medium** | Set `createdAt: new Date(Number(msg.timestamp) * 1000)`. |
| **Status State Machine** | Strict progression: `pending < sent < delivered < read` | Overwrites unconditionally on every status receipt | 🔴 **Critical** | Enforce rank check in `updateMessageStatus`: only update if new rank > current. |
| **Campaign Statuses** | Outbound template receipts must update broadcast progress | Webhook only queries `messages` table; ignores `campaign_messages` | 🔴 **Critical** | Also query and update `campaign_messages` by `metaMessageId`. |
| **Error Diagnostics** | Capture `code`, `title`, `message`, and `error_data.details` | `error_data.details` is discarded | 🟠 **High** | Store `details` from `statusObj.errors[0].error_data.details`. |
| **Window Expiration** | `statuses[].conversation.expiration_timestamp` is source of truth | Saved only in message metadata; conversation window unchanged | 🟡 **Medium** | Update `conversations` table with authoritative expiration timestamp. |
| **Read Receipts** | Call `POST /{PHONE}/messages` with `status: "read"` for auto-responses | Only called when human agent opens chat in UI | 🟡 **Medium** | Call `markWhatsAppMessageAsRead` when flow or bot ingests message. |
| **Opaque Tracking Data** | Return `biz_opaque_callback_data` in status receipts | Omitted from status parsing | 🟢 **Low** | Extract `biz_opaque_callback_data` into status metadata. |
| **Deleted Status** | Handle `status: "deleted"` for revoked messages | Discarded or treated as unexpected status | 🟢 **Low** | Update message status to `"deleted"` and update UI accordingly. |

---

## 6. Implementation Blueprint: Correct Webhook Architecture

Below are the production-grade architectural solutions designed to address all identified bugs.

### 6.1. Correct Inbound Message Ingestion (Route Handler)

```typescript
// =========================================================================
// Inbound Message Ingestion in app/api/whatsapp/webhook/route.ts
// =========================================================================

for (const msg of value.messages) {
  const metaMessageId = msg.id;
  const senderRawPhone = msg.from;
  const cleanSenderPhone = cleanPhoneNumber(senderRawPhone);
  const msgType = msg.type || "text";

  if (!metaMessageId || !cleanSenderPhone) continue;

  // 1. Strict Idempotency Check
  const existingMessage = await getMessageByMetaId(metaMessageId);
  if (existingMessage) {
    console.log(`[Webhook]: Message ${metaMessageId} already ingested. Skipping duplicate.`);
    continue;
  }

  // 2. Authoritative Timestamp
  const messageCreatedAt = msg.timestamp
    ? new Date(Number(msg.timestamp) * 1000)
    : new Date();

  // 3. Handle Reaction Messages (Early Exit)
  if (msgType === "reaction") {
    const reaction = msg.reaction;
    if (reaction?.message_id) {
      const targetMsg = await getMessageByMetaId(reaction.message_id);
      if (targetMsg) {
        const targetMeta = (targetMsg.metadata as Record<string, unknown>) || {};
        const existingReactions = (targetMeta.reactions as Array<any>) || [];
        const filteredReactions = existingReactions.filter(
          (r) => r.from !== cleanSenderPhone
        );
        if (reaction.emoji) {
          filteredReactions.push({
            from: cleanSenderPhone,
            emoji: reaction.emoji,
            timestamp: msg.timestamp,
          });
        }
        await updateMessageStatus(
          reaction.message_id,
          targetMsg.status,
          undefined,
          undefined,
          { reactions: filteredReactions }
        );

        // Emit real-time reaction update to connected clients
        publishRealtimeEvent("message:reaction", userId, {
          conversationId: targetMsg.conversationId,
          messageId: targetMsg.id,
          metaMessageId: reaction.message_id,
          reactions: filteredReactions,
        }).catch(() => {});
      }
    }
    // IMPORTANT: Early continue. Do NOT create a chat message for a reaction!
    continue;
  }

  // 4. Parse content across all Meta types...
  // ... (text, media, location, contacts, interactive) ...

  // 5. Save Incoming Message with metaMessageId AND authoritative createdAt
  const savedMessage = await createMessage({
    conversationId: conversation.id,
    contactId: contact?.id || null,
    businessId: userId,
    direction: "inbound",
    messageType: msgType,
    content: contentText,
    mediaUrl: mediaUrl || null,
    mediaMimeType: mediaMimeType || null,
    metaMessageId: metaMessageId,       // <--- FIXED: Explicitly stored
    whatsappMessageId: metaMessageId,   // <--- FIXED: For compatibility
    metaMediaId: rawMediaId || null,
    duration: audioDuration || null,
    status: "delivered",
    createdAt: messageCreatedAt,        // <--- FIXED: Meta event timestamp
    metadata: {
      ...customPayloadMetadata,
      referral: msg.referral || undefined,
      mediaId: rawMediaId || undefined,
      interactiveReply: interactiveReplyMetadata || undefined,
    },
  });

  // ... (update snippet, emit events, route to flow) ...
}
```

---

### 6.2. Monotonic State Machine for Status Updates (`updateMessageStatus`)

```typescript
// =========================================================================
// Monotonic Status State Machine in lib/db/queries/messages.ts
// =========================================================================

const STATUS_RANKS: Record<string, number> = {
  pending: 0,
  sent: 1,
  delivered: 2,
  read: 3,
  failed: -1,  // Terminal error
  deleted: 4,  // Terminal revoked
};

export async function updateMessageStatus(
  metaMessageId: string,
  newStatus: "pending" | "sent" | "delivered" | "read" | "failed" | "deleted" | string,
  errorCode?: string,
  errorMessage?: string,
  statusMetadata?: Record<string, unknown>
): Promise<Message | undefined> {
  if (!metaMessageId) return undefined;

  // 1. Fetch current record to prevent out-of-order state regression
  const existing = await getMessageByMetaId(metaMessageId);
  if (!existing) return undefined;

  const currentRank = STATUS_RANKS[existing.status] ?? 0;
  const newRank = STATUS_RANKS[newStatus] ?? 0;

  // Prevent regressions: do not overwrite 'read' with 'delivered' or 'sent'
  if (currentRank >= 3 && newRank < 3 && newRank >= 0) {
    console.log(`[Status Monotonic Guard]: Ignoring regression for ${metaMessageId} (${existing.status} -> ${newStatus})`);
    return existing;
  }

  // If already delivered, ignore late 'sent'
  if (currentRank === 2 && newRank === 1) {
    console.log(`[Status Monotonic Guard]: Ignoring late sent receipt for delivered ${metaMessageId}`);
    return existing;
  }

  // If already delivered or read, treat 'failed' from companion device as partial failure in metadata
  let effectiveStatus = newStatus;
  if ((currentRank === 2 || currentRank === 3) && newStatus === "failed") {
    console.warn(`[Status Guard]: Received failure for already ${existing.status} message ${metaMessageId}`);
    effectiveStatus = existing.status; // Keep successful delivery status
  }

  const existingMetadata = (existing.metadata as Record<string, unknown>) || {};
  const mergedMetadata = {
    ...existingMetadata,
    ...(statusMetadata || {}),
    ...(effectiveStatus !== newStatus ? { companionError: { errorCode, errorMessage } } : {}),
  };

  const [updated] = await db
    .update(messages)
    .set({
      status: effectiveStatus,
      ...(errorCode ? { errorCode } : {}),
      ...(errorMessage ? { errorMessage } : {}),
      metadata: mergedMetadata,
      updatedAt: new Date(),
    })
    .where(
      or(
        eq(messages.metaMessageId, metaMessageId),
        eq(messages.whatsappMessageId, metaMessageId)
      )
    )
    .returning();

  return updated;
}
```

---

### 6.3. Dual-Entity Status Dispatch (Messages + Campaign Messages)

```typescript
// =========================================================================
// Dual-Entity Status Dispatch in app/api/whatsapp/webhook/route.ts
// =========================================================================

if (Array.isArray(value.statuses) && value.statuses.length > 0) {
  for (const statusObj of value.statuses) {
    const metaMessageId = statusObj.id;
    const newStatus = statusObj.status;
    const timestamp = statusObj.timestamp;

    if (!metaMessageId || !newStatus) continue;

    // 1. Comprehensive Error Extraction
    let errorCode: string | undefined = undefined;
    let errorMessage: string | undefined = undefined;

    if (newStatus === "failed" && Array.isArray(statusObj.errors) && statusObj.errors.length > 0) {
      const firstErr = statusObj.errors[0];
      errorCode = String(firstErr.code || "");
      const details = firstErr.error_data?.details;
      errorMessage = details
        ? `${firstErr.title || firstErr.message}: ${details}`
        : firstErr.message || firstErr.title || "Delivery failed";
      console.error(`[Webhook Delivery Failure]: Code ${errorCode} - "${errorMessage}"`);
    }

    // 2. Rich Metadata Extraction
    const statusMetadata: Record<string, unknown> = {
      statusTimestamp: timestamp,
      recipientId: statusObj.recipient_id,
      bizOpaqueCallbackData: statusObj.biz_opaque_callback_data,
    };

    if (statusObj.conversation) {
      statusMetadata.conversation = {
        metaConversationId: statusObj.conversation.id,
        expirationTimestamp: statusObj.conversation.expiration_timestamp,
        originType: statusObj.conversation.origin?.type,
      };

      // Synchronize authoritative expiration timestamp with conversations table
      if (statusObj.conversation.expiration_timestamp) {
        const expiresAt = new Date(Number(statusObj.conversation.expiration_timestamp) * 1000);
        await updateConversationServiceWindow(phoneNumberId, statusObj.recipient_id, expiresAt);
      }
    }

    if (statusObj.pricing) {
      statusMetadata.pricing = {
        billable: statusObj.pricing.billable,
        pricingModel: statusObj.pricing.pricing_model,
        category: statusObj.pricing.category,
      };
    }

    // 3. Update Conversation Messages Table
    const updatedMsg = await updateMessageStatus(
      metaMessageId,
      newStatus,
      errorCode,
      errorMessage,
      statusMetadata
    );

    if (updatedMsg) {
      emitMessageStatus(
        userId,
        updatedMsg.conversationId,
        metaMessageId,
        newStatus,
        errorCode,
        errorMessage
      );
    }

    // 4. Update Broadcast Campaign Messages Table
    const { campaignMessages } = await import("@/lib/db/schema");
    const { eq } = await import("drizzle-orm");
    const { db } = await import("@/lib/db");

    const [campMsg] = await db
      .select({ id: campaignMessages.id, campaignId: campaignMessages.campaignId, status: campaignMessages.status })
      .from(campaignMessages)
      .where(eq(campaignMessages.metaMessageId, metaMessageId))
      .limit(1);

    if (campMsg) {
      const timestampKey =
        newStatus === "sent" ? "sentAt"
        : newStatus === "delivered" ? "deliveredAt"
        : newStatus === "read" ? "readAt"
        : newStatus === "failed" ? "failedAt"
        : undefined;

      await updateCampaignMessageStatus(
        campMsg.id,
        newStatus as any,
        timestampKey,
        errorMessage
      );

      publishRealtimeEvent("campaign:status", userId, {
        campaignId: campMsg.campaignId,
        campaignMessageId: campMsg.id,
        status: newStatus,
        metaMessageId,
      }).catch(() => {});
    }
  }
}
```

---

## 7. Primary Source Citations

1. **Meta WhatsApp Business Platform Webhook Components Reference**:  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components)
2. **Meta Cloud API Webhook Payload Examples**:  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/payload-examples](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/payload-examples)
3. **WhatsApp Business Platform Message Statuses**:  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/support/message-statuses](https://developers.facebook.com/docs/whatsapp/cloud-api/support/message-statuses)
4. **WhatsApp Business Cloud API Error Codes Reference**:  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes](https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes)
5. **Subscribed Apps Edge Reference (`POST /{WABA_ID}/subscribed_apps`)**:  
   [https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/subscribed_apps](https://developers.facebook.com/docs/graph-api/reference/whats-app-business-account/subscribed_apps)
6. **WhatsApp Cloud API Pricing & Conversation Categories**:  
   [https://developers.facebook.com/docs/whatsapp/pricing](https://developers.facebook.com/docs/whatsapp/pricing)
7. **WhatsApp Business Management API Webhooks**:  
   [https://developers.facebook.com/docs/whatsapp/business-management-api/webhooks](https://developers.facebook.com/docs/whatsapp/business-management-api/webhooks)
8. **WhatsApp Cloud API Media Ingestion & Best Practices**:  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media)
