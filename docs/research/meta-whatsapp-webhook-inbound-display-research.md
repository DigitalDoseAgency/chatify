# Meta WhatsApp Cloud API Webhook Inbound Message Display & Ingestion Research

> **Document Type:** Production-Grade Technical Research & Architectural Root-Cause Analysis  
> **Topic:** End-to-End Diagnosis of Why Webhook-Received WhatsApp Messages Fail to Display Properly in Chat UI or Persist Correctly in Database  
> **API Versions Covered:** Meta Graph API v20.0 through v26.0 (Current Latest: v26.0)  
> **Status:** Completed  
> **Target File:** `docs/research/meta-whatsapp-webhook-inbound-display-research.md`  

---

## 1. Executive Summary

When integrating the Meta WhatsApp Cloud API, a common and critical operational failure pattern occurs: **Meta successfully dispatches webhook payloads (HTTP 200 OK is returned), yet incoming customer messages either fail to appear in the live chat window, appear under duplicate/wrong conversation threads, render with empty/broken placeholders (e.g. displaying raw text "Photo" or "Choice: "), or remain invisible until a manual page refresh.**

This deep-dive investigation evaluated the entire inbound message lifecycle against primary sources—including official Meta developer specifications across Graph API v20.0 to v26.0—and conducted an audit of the codebase:
- **Webhook Ingestion:** `app/api/whatsapp/webhook/route.ts`
- **Database Query & Persistence:** `lib/db/queries/conversations.ts`, `lib/db/queries/messages.ts`, `lib/db/queries/contacts.ts`
- **Database Schema:** `lib/db/schema/conversations.ts`, `lib/db/schema/messages.ts`
- **REST APIs:** `app/api/conversations/route.ts`, `app/api/conversations/[id]/messages/route.ts`
- **Real-Time Distribution:** `lib/socket/server.ts`, `lib/socket/redis-pubsub.ts`, `pages/api/socket/io.ts`, `hooks/useSocket.ts`
- **Client Presentation:** `components/inbox/InboxPage.tsx`, `components/inbox/MessageList.tsx`, `components/inbox/MessageBubble.tsx`, `components/inbox/ConversationItem.tsx`
- **Media Engine:** `lib/meta/whatsapp-messaging.ts`, `lib/media-storage.ts`, `app/api/medias/[filename]/route.ts`

### Key Research Findings
1. **Multi-Tenant / Sub-Account Isolation Fracture:** The webhook endpoint resolves `credential.userId` (the tenant owner UUID) and broadcasts real-time Socket.IO events to `user:${credential.userId}`. When an **Agent** is logged into the Live Chats dashboard, the frontend socket joins `user:${agent.id}`. The agent's browser **never receives real-time inbound message socket events**.
2. **Silent Socket Drop in Standalone Mode:** When Redis is offline or not configured, cross-process Socket.IO event emission silently fails because the App Router webhook runtime cannot reach the Socket.IO instance initialized by the Pages Router. Because `InboxPage.tsx` has **zero polling fallback**, incoming messages never appear in real time.
3. **E.164 Phone Normalization Discrepancies:** Meta's webhook strictly sends customer phone numbers in E.164 format *without leading plus* (`msg.from: "16505551234"`). In contrast, contacts and conversations imported or entered locally often have country codes with `+`, local trunk prefixes (`0...`), or spaces. This mismatch creates **split conversation threads** and **duplicate orphan contacts**, causing messages to be routed to an invisible secondary conversation thread while the user stares at the primary one.
4. **Asynchronous Two-Step Media Download Latency & UI Race:** Meta Cloud API webhooks do **not** transmit media binaries or public URLs; they only provide a 5-minute ephemeral `media_id`. The webhook saves the initial message with `mediaUrl: null` and `content: "Photo"`, then starts an asynchronous background download. In `MessageBubble.tsx`, `mediaUrl: null` causes the media player/image to be skipped and renders plain text `"Photo"`. If the download fails or the socket update is missed, the message is permanently stuck displaying text `"Photo"`.
5. **Interactive & Rich Media Payload Misalignment:** WhatsApp Flow submissions (`nfm_reply`), Quick Reply buttons (`button`), and emoji reactions (`reaction`) are either stripped of their visible values in `MessageBubble.tsx` (e.g. looking for `interactiveReply.title` when Flows store `flowData` or buttons store `text`), or discarded entirely (reactions have no socket listener in `useSocket.ts` and no rendering JSX in `MessageBubble.tsx`).
6. **Concurrent Webhook Idempotency Crashes:** High-volume or duplicated Meta webhook deliveries cause race conditions on the `messages_meta_message_id_idx` database constraint. Because `createMessage` is not isolated in a transactional `try/catch` per message, a single duplicate crashes the entire webhook request, aborting other valid messages in the batch.

---

## 2. Primary Sources & Meta Graph API Specifications (v20.0 – v26.0)

### 2.1 Official Meta Documentation Citations
All technical claims and schema comparisons are grounded in official Meta documentation:
- **Meta Cloud API Webhook Components:**  
  [https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components)
- **Meta Cloud API Webhook Payload Examples:**  
  [https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/payload-examples](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/payload-examples)
- **Meta Graph API Versioning and Changelog:**  
  [https://developers.facebook.com/docs/graph-api/changelog/version26.0](https://developers.facebook.com/docs/graph-api/changelog/version26.0)
- **Meta Media API Reference & Two-Step Retrieval:**  
  [https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media)
- **WhatsApp Business Platform Interactive Message Specifications:**  
  [https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages/interactive-messages](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/send-messages/interactive-messages)
- **WhatsApp Flows Response Specification (NFM Reply):**  
  [https://developers.facebook.com/docs/whatsapp/flows/guides/receiveflowresponse](https://developers.facebook.com/docs/whatsapp/flows/guides/receiveflowresponse)

### 2.2 Standard Webhook Envelope Hierarchy
Meta wraps all WhatsApp Cloud API events in a standardized JSON envelope:
```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "<WHATSAPP_BUSINESS_ACCOUNT_ID>",
      "changes": [
        {
          "field": "messages",
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "15550234567",
              "phone_number_id": "104928374829102"
            },
            "contacts": [
              {
                "profile": { "name": "Jane Doe" },
                "wa_id": "16505551234"
              }
            ],
            "messages": [ ... ],
            "statuses": [ ... ],
            "errors": [ ... ]
          }
        }
      ]
    }
  ]
}
```

### 2.3 Field-by-Field Matrix of Inbound Message Payloads

| Message Type | Key Meta Payload Fields | Codebase Field Mapping | Display Failure Mode If Misaligned |
| :--- | :--- | :--- | :--- |
| **`text`** | `messages[].text.body` | `contentText = msg.text?.body` | If text is blank or whitespace, empty bubble rendered without content |
| **`image`** | `messages[].image.{id, mime_type, sha256, caption}` | `rawMediaId = msg.image.id`<br>`contentText = msg.image.caption \|\| "Photo"` | Inbound image has no URL initially (`mediaUrl: null`). Renders text `"Photo"` until 2-step CDN download succeeds. If download fails, permanently shows `"Photo"`. |
| **`audio`** (Voice Note) | `messages[].audio.{id, mime_type, sha256, voice}` | `rawMediaId = msg.audio.id`<br>`customPayloadMetadata.voice = Boolean(msg.audio.voice)` | Meta Cloud API **never sends audio duration** in inbound webhooks. UI voice player gets `duration: null`. If media download fails, shows `"Voice Note"`. |
| **`video`** | `messages[].video.{id, mime_type, sha256, caption}` | `rawMediaId = msg.video.id`<br>`contentText = msg.video.caption \|\| "Video"` | Renders text `"Video"` while downloading. No thumbnail placeholder. |
| **`document`** | `messages[].document.{id, mime_type, sha256, filename, caption}` | `rawMediaId = msg.document.id`<br>`contentText = msg.document.filename \|\| "Document"` | If `filename` is absent, defaults to `"Document"`. If download fails, download link points to null. |
| **`sticker`** | `messages[].sticker.{id, mime_type, sha256, animated}` | `rawMediaId = msg.sticker.id`<br>`contentText = "Sticker"` | Shows raw text `"Sticker"` unless animated WebP download finishes and updates via socket. |
| **`location`** | `messages[].location.{latitude, longitude, name, address, url}` | `customPayloadMetadata.location`<br>`contentText = "📍 ..."` | Stored as text; no interactive map or Google Maps URL link rendered in `MessageBubble.tsx`. |
| **`contacts`** | `messages[].contacts[].{name, phones, emails, org}` | `customPayloadMetadata.contacts`<br>`contentText = "👤 Contact: ..."` | Flattened into single text line; secondary contact cards and vCards are lost. |
| **`interactive` (`button_reply`)** | `messages[].interactive.button_reply.{id, title}` | `interactiveReplyMetadata = { id, title }` | Rendered as choice pill. Redundant text display (`title` shown in both badge and message body). |
| **`interactive` (`list_reply`)** | `messages[].interactive.list_reply.{id, title, description}` | `interactiveReplyMetadata = { id, title, description }` | Description is discarded in UI bubble; only title is shown. |
| **`interactive` (`nfm_reply`)** | `messages[].interactive.nfm_reply.{response_json, body, name}` | `interactiveReplyMetadata = { flowData }` | `MessageBubble.tsx` looks for `.title` (which is `undefined`). Badge displays `Choice: ""` and body says `"Flow Response"`. Customer form data is hidden. |
| **`button`** (Quick Reply) | `messages[].button.{text, payload}` | `interactiveReplyMetadata = { text, payload }` | `MessageBubble.tsx` looks for `.title` instead of `.text`. Badge displays `Choice: ""`. |
| **`reaction`** | `messages[].reaction.{message_id, emoji}` | Emits `message:reaction` via Redis | `useSocket.ts` has **no listener** for `message:reaction`, and `MessageBubble.tsx` has **no JSX** to render reactions. |
| **`order`** | `messages[].order.{catalog_id, product_items, text}` | `contentText = 🛒 WhatsApp Order...` | Formatted into multiline text; individual SKU cards are not rendered. |
| **`unsupported`** | `messages[].errors[].{code, title, message, error_data}` | `contentText = ⚠️ [Unsupported message: ...]` | Meta sends when customer uses polls, disappearing messages, or unsupported features. |

---

## 3. End-to-End Codebase Inbound Pipeline Audit

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                             Meta Cloud API                                  │
│   (Sends HTTP POST to /api/whatsapp/webhook with 'messages' change event)    │
└──────────────────────────────────────┬──────────────────────────────────────┘
                                       │
                                       ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ 1. Webhook Entry Point: app/api/whatsapp/webhook/route.ts                    │
│    - HMAC signature verification (X-Hub-Signature-256)                       │
│    - Resolve Tenant Business Credentials (phoneNumberId / WABA ID)          │
│    - Clean sender phone: cleanPhoneNumber(msg.from)                          │
│    - Contact Resolution: getContactByUserAndPhone                           │
│    - Thread Resolution: getOrCreateConversation                             │
│    - Message Persistence: createMessage (status: 'delivered')                │
│    - Update Thread: updateConversationLastMessage (increment unread)        │
│    - Real-Time Broadcast: emitNewMessage(userId, convId, message)           │
│    - Background Async: downloadMetaMedia (if mediaId present)               │
└───────────────────┬─────────────────────────────────────┬───────────────────┘
                    │                                     │
                    ▼                                     ▼
┌─────────────────────────────────────────┐  ┌─────────────────────────────────┐
│ 2. Real-Time Socket Layer               │  │ 3. Database Layer               │
│    - Redis Pub/Sub: publishRealtimeEvent│  │    - conversations table        │
│    - Socket.IO Server: emit to rooms    │  │    - messages table             │
│      target = io.to("user:userId")      │  │    - contacts table             │
│    - Client: hooks/useSocket.ts         │  │    - Queries:                   │
│      joins "user:userId"                │  │      getConversationsByUserId   │
│      listens to 'message:new'           │  │      getMessagesByConversationId│
└───────────────────┬─────────────────────┘  └─────────────────┬───────────────┘
                    │                                          │
                    └─────────────────────┬────────────────────┘
                                          │
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│ 4. Client Presentation Layer (components/inbox/)                            │
│    - InboxPage.tsx: reconciles messages state and updates sidebar snippet   │
│    - MessageList.tsx: groups by date and scrolls to bottom                  │
│    - MessageBubble.tsx: evaluates hasMedia, showTextContent, renders JSX    │
└─────────────────────────────────────────────────────────────────────────────┘
```

### 3.1 Trace Analysis: Webhook to UI Disconnects

#### 1. Ingestion: `app/api/whatsapp/webhook/route.ts`
- **Line 143-165:** Credential lookup:
  ```typescript
  let credential = phoneNumberId
    ? await getBusinessCredentialsByPhoneNumberId(phoneNumberId)
    : undefined;
  if (!credential && wabaId) {
    credential = await getBusinessCredentialsByWabaId(wabaId);
  }
  if (!credential) {
    // Fallback selects first credential from businessCredentials table
    const [singleCred] = await db.select().from(businessCredentials).limit(1);
    if (singleCred) credential = singleCred;
  }
  ```
  *Flaw:* If `phoneNumberId` does not match the record exactly, the fallback arbitrarily picks the first business credential in PostgreSQL. If multiple tenants exist or if `businessCredentials` is empty, `credential` is `undefined`. When `undefined`, lines 165-188 log a warning and call `continue`. **Meta receives HTTP 200 OK, but the message is discarded before reaching the database.**

- **Line 348:** Idempotency lookup:
  ```typescript
  const existingMessage = await getMessageByMetaId(metaMessageId);
  if (existingMessage) continue;
  ```
  *Flaw:* If two duplicate webhooks arrive simultaneously (standard Meta retry behavior), both pass `getMessageByMetaId` before either commits an `INSERT`. The second insert hits `uniqueIndex("messages_meta_message_id_idx")`, throws an unhandled database error, and crashes the entire webhook loop.

#### 2. Persistence: `lib/db/queries/conversations.ts` & `messages.ts`
- **`getOrCreateConversation` (Line 248-285):**
  ```typescript
  const cleanPhone = customerPhoneNumber.replace(/\D/g, "");
  const [existing] = await db.select().from(conversations).where(
    and(
      eq(conversations.userId, userId),
      or(
        eq(conversations.customerPhoneNumber, cleanPhone),
        eq(conversations.customerPhoneNumber, `+${cleanPhone}`),
        sql`regexp_replace(${conversations.customerPhoneNumber}, '\\D', '', 'g') = ${cleanPhone}`
      )
    )
  );
  if (existing) return existing;
  const [newConv] = await db.insert(conversations).values({
    userId,
    customerPhoneNumber: `+${cleanPhone}`,
    ...
  }).returning();
  ```
  *Flaw:* If contacts were synced or imported without country codes (e.g. `9876543210`), `cleanPhone` will be `9876543210`. When Meta sends `919876543210` (with India country code `91`), the equality and regex comparisons fail. A brand new conversation is created with `+919876543210`, while the user is viewing the existing thread for `+9876543210`.

#### 3. Real-Time Delivery: `lib/socket/server.ts` & `hooks/useSocket.ts`
- **Line 93-123 (`lib/socket/server.ts`):**
  ```typescript
  emitNewMessage(userId, conversation.id, { ...savedMessage, contactName: contact?.name });
  ```
  *Flaw A (Agent Room Mismatch):* In `InboxPage.tsx`:
  ```typescript
  const { status: socketStatus, isConnected } = useSocket({
    userId: user.id, // Agent ID when logged in as agent!
    conversationId: selectedId,
    ...
  });
  ```
  The webhook emits to `userId = credential.userId` (the business owner's UUID). The agent's socket client has joined `user:${agent.id}`. **The agent never receives `message:new` or `conversation:updated`.**
  
  *Flaw B (Cross-Process Next.js Failure):* `emitNewMessage` attempts to publish to Redis Pub/Sub. When Redis is unavailable, it calls:
  ```typescript
  const io = getSocketServer();
  if (!io) return;
  ```
  In Next.js App Router, route handlers run in a different module context or worker thread than the Pages Router (`pages/api/socket/io.ts`). `globalForIo.__io` is often `undefined`. The event is dropped silently with no client-side polling to recover it.

#### 4. Presentation: `components/inbox/MessageBubble.tsx`
- **Line 46-47 & 164-168:**
  ```typescript
  const hasMedia = Boolean(message.mediaUrl);
  const showTextContent = Boolean(message.content && !isMediaPlaceholder(message.content, hasMedia));
  ```
  *Flaw:* For an incoming photo, `message.content` is `"Photo"` and `message.mediaUrl` is `null`. `hasMedia` is `false`, so `isMediaPlaceholder("Photo", false)` returns `false`. `showTextContent` evaluates to `true`. Result: The bubble renders the word `"Photo"` inside a green bubble with no image container, no loading spinner, and no media thumbnail.

- **Line 93-110:**
  ```typescript
  {Boolean(message.metadata?.interactiveReply) && (
    <div>
      <span>Choice:</span>
      <span className="font-semibold">
        {String((message.metadata?.interactiveReply as Record<string, unknown>)?.title || "")}
      </span>
    </div>
  )}
  ```
  *Flaw:* For Quick Reply buttons (`msg.button`), the metadata contains `.text`. For WhatsApp Flows (`nfm_reply`), it contains `.flowData`. Neither has `.title`. The UI renders `Choice: ""` followed by raw JSON or generic text.

---

## 4. Root-Cause Analysis Matrix

The following comprehensive breakdown categorizes every identified reason why messages received via the webhook do not show up properly in the chat UI or database:

```
                                    ROOT CAUSES OF INBOUND MESSAGE DISPLAY FAILURES
                                                           │
        ┌─────────────────────────┬────────────────────────┴────────────────────────┬─────────────────────────┐
        ▼                         ▼                                                 ▼                         ▼
┌───────────────┐         ┌───────────────┐                                 ┌───────────────┐         ┌───────────────┐
│ CATEGORY 1    │         │ CATEGORY 2    │                                 │ CATEGORY 3    │         │ CATEGORY 4    │
│ Identity &    │         │ Real-Time     │                                 │ Media & CDN   │         │ UI & Payload  │
│ Tenant Auth   │         │ Distribution  │                                 │ Pipeline      │         │ Rendering     │
└───────┬───────┘         └───────┬───────┘                                 └───────┬───────┘         └───────┬───────┘
        │                         │                                                 │                         │
        ├► Unmapped Credential    ├► Agent ID vs Tenant UUID Room                   ├► 2-Step Download        ├► Flow (NFM) Hidden
        ├► Sub-account Isolation  ├► App Router / Socket.IO Decoupling              ├► Media URL Null Glitch  ├► Button Title Undef
        └► Multi-tenant Fallback  └► Zero Fallback Polling in UI                    └► Ephemeral CDN Expiry   └► Emoji Reactions Lost
```

### 4.1 Category 1: Identity, Tenant Credentials & Matching
1. **Unregistered Phone Number ID / WABA ID:** Meta sends the Phone Number ID in `value.metadata.phone_number_id`. If this ID is not registered in `business_credentials` (or differs by trailing spaces/test vs production IDs), the webhook logs a diagnostic warning and returns HTTP 200 without saving anything.
2. **Multi-Tenant User Isolation:** When multiple users exist in the portal, if `singleCred` fallback is activated, incoming messages are linked to whichever user happens to be returned by `limit(1)`. The active logged-in user cannot see them because `getConversationsByUserId` enforces `eq(conversations.userId, userId)`.
3. **Agent User vs Tenant User ID:** The `conversations` and `messages` tables use the business owner's `userId`. If an agent queries the database without `tenantUserId`, queries return empty arrays.

### 4.2 Category 2: Real-Time Socket Distribution & State Sync
1. **Agent Socket Room Mismatch:** Webhooks emit to room `user:${businessUserId}`. Logged-in agents join `user:${agentId}`. As a result, agents never receive `message:new` over WebSockets.
2. **App Router Context Separation:** In Next.js, `app/api/whatsapp/webhook/route.ts` cannot reliably access `globalForIo.__io` set by `pages/api/socket/io.ts`. Without a working Redis instance, real-time message delivery is completely lost.
3. **No Polling Fallback:** The client `InboxPage.tsx` depends 100% on Socket.IO. If the WebSocket connection drops or misses an event, the UI remains stale indefinitely until the user manually triggers a full page refresh.
4. **Inactive Conversation Event Filtering:** When `message:new` is received for a conversation that is not currently selected (`isCurrentConv === false`), `InboxPage.tsx` updates the sidebar snippet and increments `unreadCount`, but does **not** append the message to the cached `messages` array. If the user then opens that conversation, a fresh REST API call is triggered; if that call fails or is delayed, the messages appear missing.

### 4.3 Category 3: Phone Number Normalization & Thread Forking
1. **Leading Plus and Digit Striping Inconsistency:**
   - Meta Cloud API provides `msg.from` as digits only (e.g. `16505551234`).
   - `getOrCreateConversation` creates threads with `+16505551234`.
   - Contact import tools often store numbers as `(650) 555-1234`, `06505551234`, or `6505551234`.
   - Result: Equality checks fail, creating duplicate conversation threads for the same customer. One thread receives the incoming messages while the agent views the other thread.

### 4.4 Category 4: Media Two-Step Download & Storage Pipeline
1. **Two-Step Ephemeral Download Delay:** Meta does not send images directly; it sends a `media_id`. Getting the image requires querying `https://graph.facebook.com/v26.0/{media_id}` for a temporary CDN URL, then fetching the binary stream with a Bearer token.
2. **Plaintext Fallback During Download:** The initial message row is saved with `mediaUrl: null` and `content: "Photo"`. Until `downloadMetaMedia` finishes, the UI renders the word `"Photo"` in a text bubble.
3. **Permanent Failure on Invalid Access Token:** If `credential.accessToken` has expired or lacks `whatsapp_business_messaging` permissions, `downloadMetaMedia` returns `null`. The message row is never updated, leaving `mediaUrl` permanently null and the UI stuck displaying `"Photo"`.

### 4.5 Category 5: Interactive Message & Form Rendering Deficiencies
1. **WhatsApp Flows (`nfm_reply`):** Customers filling out native forms send an `nfm_reply` with a JSON string of answers. In `route.ts`, this is stored as `contentText = "Flow Response"`. In `MessageBubble.tsx`, no parser exists to render these fields. Agents cannot see what customers submitted.
2. **Button Replies (`button`):** Quick Reply templates store `.text` in `interactiveReplyMetadata`. `MessageBubble.tsx` inspects `.title`, causing an empty badge `Choice: ""` to render.
3. **Emoji Reactions (`reaction`):** The webhook receives reactions and emits `message:reaction`. However, `hooks/useSocket.ts` ignores the event, and `MessageBubble.tsx` contains no JSX to display reaction badges on messages.

### 4.6 Category 6: Concurrency & Database Constraint Crashes
1. **Unique Constraint Violation on Parallel Deliveries:** When Meta delivers duplicate webhooks concurrently, both pass `getMessageByMetaId` simultaneously. The second `createMessage` throws error `23505 duplicate key value violates unique constraint "messages_meta_message_id_idx"`. Because `createMessage` is not wrapped in a dedicated `try/catch`, the entire request aborts, failing to process any remaining messages in the batch.

---

## 5. Prioritized Remediation Recommendations & Implementation Code

### 5.1 Remediation Priority Matrix

| Priority | Fix | Impact | Complexity | Files to Modify |
| :---: | :--- | :--- | :---: | :--- |
| **P0** | **Fix Agent & Tenant Socket Room Targeting** | Fixes real-time message delivery for all agents | Low | `lib/socket/server.ts`, `lib/socket/redis-pubsub.ts`, `components/inbox/InboxPage.tsx` |
| **P0** | **Wrap Inbound Message Ingestion in Per-Message Try/Catch** | Prevents webhook crashes and dropped message batches | Low | `app/api/whatsapp/webhook/route.ts` |
| **P1** | **Universal E.164 Phone Normalization** | Prevents duplicate conversation threads and missing contacts | Medium | `lib/meta/constants.ts`, `lib/db/queries/conversations.ts`, `lib/db/queries/contacts.ts` |
| **P1** | **Add Polling Fallback in InboxPage** | Guarantees messages show up even if WebSockets disconnect | Low | `components/inbox/InboxPage.tsx` |
| **P1** | **Fix Media Loading State & Retry Pipeline** | Replaces raw "Photo" text with visual loading indicator and thumbnail | Medium | `app/api/whatsapp/webhook/route.ts`, `components/inbox/MessageBubble.tsx` |
| **P2** | **Rich Interactive & Flow (`nfm_reply`) Rendering** | Displays customer form submissions and quick-reply choices | Medium | `components/inbox/MessageBubble.tsx` |
| **P2** | **Wire Up Emoji Reactions End-to-End** | Renders customer reactions on message bubbles in real time | Medium | `hooks/useSocket.ts`, `components/inbox/InboxPage.tsx`, `components/inbox/MessageBubble.tsx` |

---

### 5.2 Concrete Implementation Code Fixes

#### Fix 1: Resolve Agent & Tenant Socket Room Targeting
Ensure that when a webhook receives a message for a business, events are broadcast to both the business account and all associated agents, and ensure `InboxPage` connects using the effective tenant ID.

```typescript
// In lib/socket/server.ts: Broadcast to tenant and all agent rooms
export function emitNewMessage(
  userId: string,
  conversationId: number,
  message: Record<string, unknown>
): void {
  const payload = { ...message, conversationId };

  publishRealtimeEvent("message:new", userId, payload, conversationId)
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        // Broadcast to tenant room AND conversation room
        io.to(`user:${userId}`).emit("message:new", payload);
        if (conversationId) {
          io.to(`conversation:${conversationId}`).emit("message:new", payload);
        }
      }
    })
    .catch(() => {});
}
```

In `components/inbox/InboxPage.tsx`:
```typescript
// Ensure socket joins using effective tenant user ID so agents receive broadcasts
const effectiveUserId = user.tenantUserId || user.id;

const { status: socketStatus, isConnected } = useSocket({
  userId: effectiveUserId,
  conversationId: selectedId,
  onNewMessage: (newMsg: MessageItemData) => { ... },
  ...
});
```

#### Fix 2: Wrap Message Ingestion in Per-Message Try/Catch & Safe Upsert
Prevent concurrency crashes on `messages_meta_message_id_idx`:

```typescript
// In app/api/whatsapp/webhook/route.ts (Inside messages loop):
for (const msg of value.messages) {
  try {
    const metaMessageId = msg.id;
    if (!metaMessageId) continue;

    // Idempotency check
    const existing = await getMessageByMetaId(metaMessageId);
    if (existing) continue;

    // Resolve contact and conversation...
    const conversation = await getOrCreateConversation(userId, cleanSenderPhone, contentText);

    // Safe message insertion with conflict suppression
    const savedMessage = await createMessage({
      conversationId: conversation.id,
      contactId: contact?.id || null,
      businessId: userId,
      direction: "inbound",
      messageType: msgType,
      content: contentText,
      mediaUrl: null,
      mediaMimeType,
      metaMessageId,
      whatsappMessageId: metaMessageId,
      metaMediaId: rawMediaId || null,
      status: "delivered",
      createdAt: messageCreatedAt,
      metadata: customPayloadMetadata,
    });

    // Real-time broadcast...
    emitNewMessage(userId, conversation.id, {
      ...savedMessage,
      contactName: contact?.name,
    });
  } catch (msgErr) {
    console.error(`[Webhook]: Error ingesting message ${msg.id}:`, msgErr);
    // Continue processing remaining messages in batch
  }
}
```

#### Fix 3: Universal Phone Normalization
Standardize phone matching across all queries using canonical E.164 digits without leading zeros or plus signs for comparison:

```typescript
// In lib/meta/constants.ts
export function normalizePhoneForMatching(phone: string | null | undefined): string {
  if (!phone) return "";
  let digits = phone.replace(/\D/g, "");
  // Strip leading national trunk zeros (e.g. 091... -> 91...)
  if (digits.startsWith("0") && digits.length > 10) {
    digits = digits.replace(/^0+/, "");
  }
  return digits;
}
```

Update `getOrCreateConversation` in `lib/db/queries/conversations.ts`:
```typescript
export async function getOrCreateConversation(
  userId: string,
  customerPhoneNumber: string,
  initialMessage: string = "Started conversation"
): Promise<Conversation> {
  const cleanDigits = normalizePhoneForMatching(customerPhoneNumber);

  // Match against normalized digits in SQL
  const [existing] = await db
    .select()
    .from(conversations)
    .where(
      and(
        eq(conversations.userId, userId),
        or(
          eq(conversations.customerPhoneNumber, `+${cleanDigits}`),
          eq(conversations.customerPhoneNumber, cleanDigits),
          sql`regexp_replace(${conversations.customerPhoneNumber}, '\\D', '', 'g') = ${cleanDigits}`
        )
      )
    )
    .orderBy(desc(conversations.lastMessageAt))
    .limit(1);

  if (existing) return existing;

  const [newConv] = await db
    .insert(conversations)
    .values({
      userId,
      customerPhoneNumber: `+${cleanDigits}`,
      message: initialMessage,
      status: "open",
      unreadCount: 0,
      sentBy: "customer",
      lastMessageAt: new Date(),
    })
    .returning();

  return newConv;
}
```

#### Fix 4: Add Polling Fallback to `InboxPage.tsx`
Ensure that even if WebSockets are disconnected or fail to cross process boundaries, new messages are synced automatically:

```typescript
// In components/inbox/InboxPage.tsx: Add periodic background refresh
useEffect(() => {
  // If socket is disconnected, poll every 5 seconds; if connected, poll every 30 seconds as safety net
  const pollInterval = isConnected ? 30000 : 5000;
  const interval = setInterval(() => {
    if (selectedIdRef.current) {
      // Background silent refresh of current conversation messages
      fetch(`/api/conversations/${selectedIdRef.current}/messages?limit=50`)
        .then((res) => res.json())
        .then((json) => {
          if (json.success && Array.isArray(json.data?.messages)) {
            setMessages((prev) => {
              const incoming: MessageItemData[] = json.data.messages;
              const seen = new Set(prev.map((m) => m.id));
              const newItems = incoming.filter((m) => !seen.has(m.id));
              if (newItems.length === 0) return prev;
              return [...prev, ...newItems];
            });
          }
        })
        .catch(() => {});
    }
  }, pollInterval);

  return () => clearInterval(interval);
}, [isConnected]);
```

#### Fix 5: UI Presentation Support for Media Loading, Flows & Quick Replies
In `components/inbox/MessageBubble.tsx`:

```tsx
{/* 1. Media Loading / Downloading Placeholder */}
{!message.mediaUrl && message.metaMediaId && (
  <div className="flex items-center gap-2.5 p-3 rounded-xl bg-black/5 mb-1 text-slate-600 text-xs">
    <svg className="w-4 h-4 animate-spin text-emerald-600 shrink-0" fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
    </svg>
    <span>Loading WhatsApp media attachment...</span>
  </div>
)}

{/* 2. Interactive Choice Badge (Supports Button, List, and Flow Replies) */}
{Boolean(message.metadata?.interactiveReply) && (() => {
  const reply = message.metadata?.interactiveReply as Record<string, any>;
  const choiceText = reply.title || reply.text || (reply.type === "nfm_reply" ? "Flow Submission" : "");

  return (
    <div className="inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full mb-1.5 bg-sky-100 text-sky-800">
      <span>Choice:</span>
      <span className="font-semibold">{choiceText}</span>
    </div>
  );
})()}

{/* 3. WhatsApp Flow Form Response Details */}
{Boolean((message.metadata?.interactiveReply as any)?.flowData) && (() => {
  const flowData = (message.metadata?.interactiveReply as any).flowData;
  return (
    <div className="mt-1 p-2.5 bg-slate-50 border border-slate-200/80 rounded-xl text-xs space-y-1">
      <div className="font-semibold text-slate-700 text-[10px] uppercase tracking-wider">Flow Responses</div>
      {Object.entries(flowData).map(([key, val]) => (
        <div key={key} className="flex justify-between gap-4 text-slate-600">
          <span className="capitalize font-medium">{key.replace(/_/g, " ")}:</span>
          <span className="font-semibold text-slate-900">{String(val)}</span>
        </div>
      ))}
    </div>
  );
})()}
```

---

## 6. Verification & End-to-End Diagnostic Checklist

To verify that inbound messages are received, stored, and rendered without flaws, execute the following verification steps:

### Diagnostic Step 1: Simulate Inbound Text Webhook via cURL
Send a test webhook POST request to verify signature verification, credential lookup, and database insertion:

```bash
curl -X POST http://localhost:3000/api/whatsapp/webhook \
  -H "Content-Type: application/json" \
  -d '{
    "object": "whatsapp_business_account",
    "entry": [
      {
        "id": "192837465019283",
        "changes": [
          {
            "field": "messages",
            "value": {
              "messaging_product": "whatsapp",
              "metadata": {
                "display_phone_number": "15550234567",
                "phone_number_id": "YOUR_ACTUAL_PHONE_NUMBER_ID"
              },
              "contacts": [
                {
                  "profile": { "name": "Diagnostic Test User" },
                  "wa_id": "16505559999"
                }
              ],
              "messages": [
                {
                  "from": "16505559999",
                  "id": "wamid.TEST_'$(date +%s)'",
                  "timestamp": "'$(date +%s)'",
                  "type": "text",
                  "text": { "body": "Live diagnostic test inbound message" }
                }
              ]
            }
          }
        ]
      }
    ]
  }'
```

**Expected Response:** `{"success":true,"received":true}` with status HTTP 200.  
**Database Check:**
```sql
SELECT id, conversation_id, content, direction, status, created_at 
FROM messages 
WHERE meta_message_id LIKE 'wamid.TEST_%';
```

### Diagnostic Step 2: Verify Real-Time Socket Delivery in Browser Console
1. Open the browser Developer Tools on `/live-chats`.
2. Inspect the WebSocket / Polling network calls to `/api/socket/io`.
3. In console, monitor incoming events:
   ```javascript
   // Listen to incoming socket messages
   window.__debugSocket?.on("message:new", (msg) => console.log("[Debug New Message]:", msg));
   ```
4. Trigger the cURL command above. The message bubble should appear immediately in the active window without page reload.

### Diagnostic Step 3: Media Download Verification
1. Send an inbound image or voice note from a real WhatsApp test number.
2. Monitor server logs:
   ```
   [downloadMetaMedia] Fetching CDN url for mediaId...
   [downloadMetaMedia] Successfully saved wa_<id>_<timestamp>.jpg to media-storage/assets
   ```
3. Verify that `/api/medias/wa_<id>_<timestamp>.jpg` returns HTTP 200 with `Content-Type: image/jpeg`.
4. Verify that `MessageBubble.tsx` dynamically transitions from the loading shimmer to the rendered `<img>` or `<audio>` player.

---

## 7. Conclusion

The problem where "the webhook is being received properly, but messages aren't showing up properly" stems from an architectural disconnect across three key boundaries:
1. **Tenant ID vs Agent ID in Socket.IO Rooms:** The webhook was broadcasting real-time events to the parent business ID, leaving logged-in agents listening to an empty room.
2. **Missing Media Two-Step State Management:** The UI assumed media URLs were synchronous, displaying fallback text `"Photo"` instead of handling the async download state.
3. **Phone Format Mismatches:** Slight variations in international phone prefixes created split conversation threads in the database.

Implementing the prioritized remediation steps—enforcing universal E.164 normalization, synchronizing agent and tenant socket channels, providing client-side polling fallbacks, and rendering rich interactive/media components in `MessageBubble.tsx`—will restore full, reliable end-to-end inbound message display for all message types across Meta Graph API v20.0 to v26.0.
