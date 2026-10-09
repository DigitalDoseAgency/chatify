# Meta WhatsApp Business Platform: Contextual Replies Specification & Implementation Blueprint

**Document Reference:** `docs/research/meta-whatsapp-contextual-replies-specification.md`  
**Date:** October 9, 2026  
**Status:** Official Meta Documentation Specification & Portal Implementation Blueprint  
**Primary Sources:**
- Meta Cloud API Reference: [developers.facebook.com/docs/whatsapp/cloud-api/guides/contextual-replies](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/contextual-replies)
- Meta Cloud API Messages Reference: [developers.facebook.com/docs/whatsapp/cloud-api/reference/messages](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages)
- Meta Webhooks Components Reference: [developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components)
- Meta On-Premises Messages Reference: [developers.facebook.com/docs/whatsapp/on-premises/reference/messages](https://developers.facebook.com/docs/whatsapp/on-premises/reference/messages)
- Meta Graph API Error Codes: [developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes](https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes)

---

## 1. Executive Summary

In messaging ecosystems, **Contextual Replies** (commonly referred to as *quoted replies* or *threaded messages*) allow a business or user to quote a specific preceding message within a designated "contextual bubble" above their new response. This visually and programmatically binds the response to the target message, clarifying user intent and preventing conversational ambiguity in busy, multi-topic chat threads.

In the **Meta WhatsApp Business Platform (Cloud API & On-Premises API)**:
1. **Outbound Messaging (Business $\rightarrow$ Customer):** A business includes a root-level `context` object containing `message_id` (the WhatsApp Message ID / `wamid`) in their `POST /{phone-number-id}/messages` payload. WhatsApp clients (iOS, Android, Web, Desktop) then render the quoted message bubble directly above the new outbound message.
2. **Inbound Webhooks (Customer $\rightarrow$ Business):** When a customer quotes a message using WhatsApp's swipe-to-reply or right-click reply, Meta delivers an inbound webhook containing a `context` object with the parent message's `id` (`wamid`), sender `from`, and forwarding metadata.
3. **Interactive & Flow Correlation:** In addition to manual customer quotes, Meta automatically populates the `context` object when customers tap interactive **Quick Reply buttons**, select **List items**, or complete **WhatsApp Flows**, directly identifying the parent interactive prompt that triggered the user action.

This specification details Meta's primary protocols, payload schemas, constraints, silent fallbacks, edge cases, and provides an end-to-end implementation architecture for the `whatsapp-portal` codebase.

---

## 2. Meta Primary Source Specifications

### 2.1 The Two API Sides of Context

A frequent source of developer confusion is the field naming divergence between **Outbound Sending** and **Inbound Webhooks**:

| Protocol Axis | Endpoint / Event | Field Name | Description | Example Value |
| :--- | :--- | :--- | :--- | :--- |
| **Outbound Dispatch** | `POST /{phone-number-id}/messages` | **`context.message_id`** | The `wamid` of the previous message you are quoting. | `"wamid.HBgLMTY0NjcwNDM1OTUVAgASGBQzQT..."` |
| **Inbound Webhook** | `entry[].changes[].value.messages[].context` | **`context.id`** | The `wamid` of the original message the customer replied to. | `"wamid.HBgLMTY0NjcwNDM1OTUVAgASGBQzQT..."` |
| **Inbound Webhook** | `entry[].changes[].value.messages[].context` | **`context.from`** | WhatsApp ID of the sender of the original quoted message. | `"15550783881"` |

> [!IMPORTANT]
> When **sending** an outbound reply, the parameter inside `context` is **`message_id`**.  
> When **receiving** an inbound webhook reply, the parameter inside `context` is **`id`** (not `message_id`).

---

### 2.2 Outbound Contextual Replies Schema

To dispatch an outbound contextual reply, attach the `context` object at the root level of your message payload:

```http
POST /v22.0/{PHONE_NUMBER_ID}/messages HTTP/1.1
Host: graph.facebook.com
Authorization: Bearer <META_ACCESS_TOKEN>
Content-Type: application/json

{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "16505551234",
  "context": {
    "message_id": "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA="
  },
  "type": "text",
  "text": {
    "preview_url": false,
    "body": "Yes, we have that model available in matte black."
  }
}
```

#### Supported Outbound Message Types for `context`
Meta allows `context` to be combined with almost all standard outbound message types:

| Message Type | `context.message_id` Allowed? | Behavior on WhatsApp Client |
| :--- | :---: | :--- |
| **`text`** | **YES** | Quoted bubble appears above text body. |
| **`image`** | **YES** | Quoted bubble appears above image and caption. |
| **`video`** | **YES** | Quoted bubble appears above video player and caption. |
| **`audio` / `voice` (PTT)** | **YES** | Quoted bubble appears above audio waveform player. |
| **`document`** | **YES** | Quoted bubble appears above document file card. |
| **`sticker`** | **YES** | Quoted bubble appears above sticker asset. |
| **`location`** | **YES** | Quoted bubble appears above map snippet. |
| **`contacts`** | **YES** | Quoted bubble appears above vCard contact card. |
| **`interactive`** (buttons, lists, flows) | **YES** | Quoted bubble appears above interactive card/menu. |
| **`template`** | **NO** | ❌ **Strictly prohibited**. Templates cannot be sent as contextual replies. |
| **`reaction`** | **NO** | ❌ **Invalid structure**. Reactions use `reaction.message_id`, not `context.message_id`. |

#### Example: Outbound Quoted Media Message
```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "16505551234",
  "context": {
    "message_id": "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA="
  },
  "type": "image",
  "image": {
    "link": "https://example.com/products/matte-black-spec.jpg",
    "caption": "Here is the exact spec sheet and dimensions you asked about."
  }
}
```

#### Example: Outbound Quoted Interactive Button Message
```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "16505551234",
  "context": {
    "message_id": "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA="
  },
  "type": "interactive",
  "interactive": {
    "type": "button",
    "body": {
      "text": "Would you like us to reserve this item for you?"
    },
    "action": {
      "buttons": [
        {
          "type": "reply",
          "reply": {
            "id": "reserve_yes",
            "title": "Yes, Reserve"
          }
        },
        {
          "type": "reply",
          "reply": {
            "id": "reserve_no",
            "title": "No, Thank you"
          }
        }
      ]
    }
  }
}
```

---

### 2.3 Inbound Webhook Context Object Schema

When an end-user replies to a message, forwards a message, clicks an interactive button, or responds to a catalog product, Meta injects the `context` object directly inside the inbound `messages[]` object:

```json
{
  "object": "whatsapp_business_account",
  "entry": [
    {
      "id": "100912345678901",
      "changes": [
        {
          "value": {
            "messaging_product": "whatsapp",
            "metadata": {
              "display_phone_number": "15550783881",
              "phone_number_id": "102837465019283"
            },
            "contacts": [
              {
                "profile": { "name": "Jane Doe" },
                "wa_id": "16505551234"
              }
            ],
            "messages": [
              {
                "from": "16505551234",
                "id": "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNjYyRjY1MEMyRjlGMjRGNgA=",
                "timestamp": "1710004523",
                "type": "text",
                "text": {
                  "body": "Can I pick this up tomorrow morning?"
                },
                "context": {
                  "from": "15550783881",
                  "id": "wamid.HBgLMTY1MDU1NTAwMDBVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA=",
                  "forwarded": false,
                  "frequently_forwarded": false
                }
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

#### Detailed Breakdown of Webhook `context` Fields
| Field | Type | Description |
| :--- | :--- | :--- |
| **`id`** | `string` | The Meta Message ID (`wamid`) of the original message being replied to or interacted with. |
| **`from`** | `string` | The WhatsApp ID (phone number or WABA ID) of the author of the original quoted message. If the user replied to an agent's message, `from` matches the business phone number. If the user replied to their own prior message, `from` matches the customer. |
| **`forwarded`** | `boolean` *(optional)* | Present and `true` if the message was forwarded to the business. |
| **`frequently_forwarded`** | `boolean` *(optional)* | Present and `true` if the message has been forwarded more than 5 times. |
| **`referred_product`** | `object` *(optional)* | Included when a customer asks a question about a specific product in a catalog or product message. |
| **`referred_product.catalog_id`** | `string` | ID of the Meta Commerce Manager catalog. |
| **`referred_product.product_retailer_id`** | `string` | The retailer's SKU or Product Content ID. |

#### Example: Inbound Catalog Product Inquiry Context
```json
"context": {
  "from": "15550783881",
  "id": "wamid.HBgLMTY1MDU1NTAwMDBVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA=",
  "referred_product": {
    "catalog_id": "987654321098765",
    "product_retailer_id": "SKU-LEATHER-BOOTS-42"
  }
}
```

---

## 3. Platform Rules, Limitations & Silent Behaviors

Meta enforces several strict rules regarding how contextual bubbles behave across clients:

### 3.1 The 30-Day Message Retention Window & Silent Degradation
* **Primary Rule:** Meta's servers maintain active message reference indexing for **30 days**.
* **Behavior on Expired or Deleted Target:** If an API caller references a `message_id` that is older than 30 days or has been deleted by the user:
  - Meta **does NOT reject the API call with an HTTP error**.
  - The API responds with `200 OK` and returns a valid `messages[0].id`.
  - The message is successfully delivered to the recipient's device.
  - **However, WhatsApp client apps silently omit the contextual bubble**, rendering the message as an ordinary unquoted message.

### 3.2 Template Message Incompatibility
* Meta **does NOT allow template messages to quote other messages**.
* If an API client attempts to include `context: { message_id: "..." }` within a `type: "template"` dispatch:
  - The Graph API may return `400 Bad Request` (`(#100) The parameter context is not valid for template messages`), or
  - Deliver the template without the contextual bubble.
* Templates are pre-approved marketing/utility notifications and cannot be contextual replies under WhatsApp Business Platform policies.

### 3.3 Single Message Quoting Restriction
* When an automated system or agent produces multiple outbound messages in response to a single customer query (e.g. sending a text explanation followed immediately by an image):
* **Only one message should include the `context` object** (typically the first introductory text).
* Appending the same `context.message_id` to rapid sequential messages can cause client-side rendering glitches where multiple quotes duplicate the same original bubble.

### 3.4 KaiOS Client Limitations
* Devices running KaiOS have specific client rendering constraints:
  - Contextual bubbles for audio, image, and video messages may not display.
  - Push-to-talk (PTT) voice note replies to KaiOS users will omit the quoted bubble.

### 3.5 Interaction with the 24-Hour Customer Service Window
* Sending a contextual reply **does NOT bypass or extend** the 24-hour customer service window.
* If 24 hours have elapsed since the customer's last inbound message, free-form contextual replies will fail with:
  ```json
  {
    "error": {
      "message": "(#131047) Message failed to send because more than 24 hours have passed since the customer last replied to this number.",
      "type": "OAuthException",
      "code": 131047,
      "error_subcode": 2494010,
      "fbtrace_id": "..."
    }
  }
  ```
* Because templates cannot be contextual, once the 24-hour window closes, you cannot send a quoted reply to re-initiate contact. A standard template must be sent first to solicit a customer response.

---

## 4. Current Codebase Gap Analysis (`whatsapp-portal`)

An audit of the existing codebase reveals where contextual replies are currently supported and where critical gaps exist:

```mermaid
flowchart TD
    subgraph Current Status in Repository
        A1[lib/meta/whatsapp-messaging.ts] -->|Has replyToMessageId in text/media/interactive| B1(✅ Cloud API Dispatch Ready)
        A2[app/api/messages/send/route.ts] -->|Accepts replyToMessageId| B2(⚠️ Ternary bug overwrites context in DB)
        A3[app/api/whatsapp/webhook/route.ts] -->|Ignores msg.context completely| B3(❌ Inbound context dropped)
        A4[lib/db/schema/messages.ts] -->|No replyToMessageId column| B4(⚠️ Stored only in metadata jsonb)
        A5[components/inbox/MessageComposer.tsx] -->|No reply bar UI| B5(❌ Agent cannot select message to reply)
        A6[components/inbox/MessageBubble.tsx] -->|No quote bubble UI| B6(❌ Quotes not rendered on UI)
    end
```

### Gap 1: Inbound Webhook Completely Drops `msg.context`
In [`app/api/whatsapp/webhook/route.ts`](file:///g:/CompanyDigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts#L1015-L1037):
When Meta delivers an inbound customer message, `msg.context` is completely ignored. Lines 1030–1035 persist `metadata` as:
```ts
metadata: {
  ...customPayloadMetadata,
  referral: msg.referral || undefined,
  mediaId: rawMediaId || undefined,
  interactiveReply: interactiveReplyMetadata || undefined,
}
```
`msg.context` (which contains `context.id`, `context.from`, `context.forwarded`, and `context.referred_product`) is never read, sanitized, or stored. Consequently, customer replies to specific agent messages or product inquiries lose all threading context.

### Gap 2: Outbound API Route Metadata Ternary Bug
In [`app/api/messages/send/route.ts`](file:///g:/CompanyDigitalDose/whatsapp-portal/app/api/messages/send/route.ts#L318-L333):
```ts
metadata: isTemplate
  ? { template: templateData }
  : interactiveData
  ? { interactive: interactiveData }
  : locationData
  ? { location: locationData }
  : contactsData
  ? { contacts: contactsData }
  : reactionData
  ? { reaction: reactionData }
  : replyToMessageId
  ? { context: { repliedToMetaId: replyToMessageId } }
  : messageType === "audio"
  ? { duration: audioDurationVal, voice: true }
  : undefined,
```
Because of chained ternary expressions:
1. If an agent sends an **audio reply** quoting a customer, `messageType === "audio"` is evaluated after `replyToMessageId`, so audio duration is lost.
2. If an agent sends an **interactive reply** quoting a customer, `interactiveData` takes precedence and `replyToMessageId` is discarded from database metadata!
3. If an agent sends an **image or document reply**, `metadata` stores `{ context: { repliedToMetaId: replyToMessageId } }`, but does not snapshot the quoted message text, author, or media type for frontend rendering.

### Gap 3: Missing Quoted Message Snapshot
When a message quotes an earlier message, the client UI needs to display:
- The quoted sender name ("You" or customer profile name)
- The snippet of the quoted text or media indicator (`📷 Photo`, `🎵 Voice message`, etc.)
- The quoted message ID for tap-to-scroll

If the database only stores `repliedToMetaId: "wamid..."` without a snapshot or hydrated relationship, the frontend cannot render the quote if the parent message was sent pages earlier and is not in the currently loaded 50-message slice.

### Gap 4: Frontend UI Has No Quoting Flow
1. **MessageBubble:** No hover action button (Reply arrow ↩️) to initiate a reply.
2. **MessageComposer:** No "Replying to [Name]" preview bar above the input field with a dismiss (✖) button.
3. **MessageBubble Rendering:** No WhatsApp-style colored quote block rendered inside the message bubble.
4. **InboxPage:** `handleSendMessage` in `InboxPage.tsx` does not receive or forward `replyToMessageId` to `/api/messages/send`.

---

## 5. End-to-End Implementation Architecture

To implement contextual replies cleanly, follow this modular four-tier architecture:

```mermaid
sequenceDiagram
    autonumber
    actor Agent as Live Agent
    participant UI as ChatWindow / Composer
    participant SendAPI as /api/messages/send
    participant MetaAPI as Meta Graph API
    participant Webhook as /api/whatsapp/webhook
    actor Customer as WhatsApp Customer

    Note over Agent, UI: Outbound Contextual Reply Flow
    Agent->>UI: Clicks "Reply" on Customer Message (WAMID-1)
    UI->>UI: Displays Reply Preview Bar with snippet
    Agent->>UI: Types text and clicks Send
    UI->>SendAPI: POST { conversationId, message, replyToMessageId: WAMID-1 }
    SendAPI->>SendAPI: Looks up WAMID-1 to snapshot snippet & sender
    SendAPI->>MetaAPI: POST /{phone-id}/messages { to, type: "text", text, context: { message_id: WAMID-1 } }
    MetaAPI-->>Customer: Renders Quoted Bubble in WhatsApp App
    SendAPI->>SendAPI: Saves to DB with metadata.replyTo
    SendAPI->>UI: Emits Socket.IO 'message:new' with replyTo

    Note over Customer, Webhook: Inbound Contextual Reply Flow
    Customer->>Customer: Swipes right to reply to Agent's message (WAMID-2)
    Customer->>MetaAPI: Sends "That sounds great!"
    MetaAPI->>Webhook: POST Webhook { id: WAMID-3, text, context: { id: WAMID-2, from: BusinessPhone } }
    Webhook->>Webhook: Looks up WAMID-2 in DB to extract quoted snippet
    Webhook->>Webhook: Saves WAMID-3 with metadata.replyTo
    Webhook->>UI: Emits Socket.IO 'message:new' with hydrated replyTo
    UI->>Agent: Renders Quoted Bubble with tap-to-scroll
```

---

### 5.1 Data Model Specification

To preserve backwards compatibility while supporting fast UI rendering, store the reply context in `metadata.replyTo` within the `messages` table:

```typescript
export interface QuotedMessageContext {
  /** The Meta WAMID of the message being quoted */
  metaMessageId: string;
  /** Internal database UUID of the message (if found) */
  dbMessageId?: string;
  /** Sender display name ('You', agent name, or contact name) */
  senderName: string;
  /** Phone number of the original sender */
  senderPhone?: string;
  /** Truncated snippet of the quoted text (up to 120 chars) */
  snippet: string;
  /** Message type of quoted message ('text', 'image', 'audio', 'document', etc.) */
  messageType: string;
  /** Thumbnail or media URL if the quoted message had media */
  mediaUrl?: string | null;
  /** Forwarding flags from Meta webhook */
  forwarded?: boolean;
  frequentlyForwarded?: boolean;
  /** Optional catalog product if customer quoted a product */
  referredProduct?: {
    catalogId: string;
    productRetailerId: string;
  };
}
```

---

### 5.2 Outbound Pipeline Implementation Details

#### 1. Update `app/api/messages/send/route.ts`
When `replyToMessageId` is provided in the request body:
1. Fetch the target message from the database using `getMessageByMetaId(replyToMessageId)`.
2. Construct the snapshot:
   ```typescript
   let replyToContext: QuotedMessageContext | null = null;
   if (replyToMessageId) {
     const parentMsg = await getMessageByMetaId(replyToMessageId);
     replyToContext = {
       metaMessageId: replyToMessageId,
       dbMessageId: parentMsg?.id,
       senderName: parentMsg?.direction === "outbound" ? "You" : (conversation.contactName || "Customer"),
       snippet: parentMsg?.content?.slice(0, 120) || `[${parentMsg?.messageType || "Message"}]`,
       messageType: parentMsg?.messageType || "text",
       mediaUrl: parentMsg?.mediaUrl || null,
     };
   }
   ```
3. Pass `replyToMessageId` to `sendWhatsAppTextMessage`, `sendWhatsAppMediaMessage`, or `sendWhatsAppInteractiveMessage`.
4. Fix the metadata construction bug so that `replyTo` is **always merged** into `metadata` regardless of media or interactive payloads:
   ```typescript
   const combinedMetadata: Record<string, unknown> = {};
   if (isTemplate) combinedMetadata.template = templateData;
   if (interactiveData) combinedMetadata.interactive = interactiveData;
   if (locationData) combinedMetadata.location = locationData;
   if (contactsData) combinedMetadata.contacts = contactsData;
   if (reactionData) combinedMetadata.reaction = reactionData;
   if (messageType === "audio") {
     combinedMetadata.duration = audioDurationVal;
     combinedMetadata.voice = true;
   }
   if (replyToContext) {
     combinedMetadata.replyTo = replyToContext;
     combinedMetadata.context = { repliedToMetaId: replyToMessageId };
   }
   ```

---

### 5.3 Inbound Webhook Pipeline Implementation Details

#### Update `app/api/whatsapp/webhook/route.ts`
Extract and resolve `msg.context`:

```typescript
// Extract inbound context (reply, button interaction, or forward)
let inboundReplyToContext: QuotedMessageContext | null = null;
const rawContext = msg.context;

if (rawContext && rawContext.id) {
  const quotedMetaId = rawContext.id;
  const parentMsg = await getMessageByMetaId(quotedMetaId);

  const senderName = parentMsg
    ? parentMsg.direction === "outbound"
      ? "You"
      : (contact?.name || "Customer")
    : rawContext.from === cleanSenderPhone
    ? (contact?.name || "Customer")
    : "You";

  inboundReplyToContext = {
    metaMessageId: quotedMetaId,
    dbMessageId: parentMsg?.id,
    senderName,
    senderPhone: rawContext.from,
    snippet: parentMsg?.content?.slice(0, 120) || "Original message",
    messageType: parentMsg?.messageType || "text",
    mediaUrl: parentMsg?.mediaUrl || null,
    forwarded: Boolean(rawContext.forwarded),
    frequentlyForwarded: Boolean(rawContext.frequently_forwarded),
    referredProduct: rawContext.referred_product
      ? {
          catalogId: rawContext.referred_product.catalog_id,
          productRetailerId: rawContext.referred_product.product_retailer_id,
        }
      : undefined,
  };
}
```

Include `inboundReplyToContext` in `createMessage`:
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
  metaMessageId: metaMessageId,
  whatsappMessageId: metaMessageId,
  duration: audioDuration || null,
  status: "delivered",
  createdAt: messageCreatedAt,
  metadata: {
    ...customPayloadMetadata,
    referral: msg.referral || undefined,
    interactiveReply: interactiveReplyMetadata || undefined,
    replyTo: inboundReplyToContext || undefined,
  },
});
```

---

### 5.4 Frontend UI / UX Components Blueprint

#### 1. Quoted Message Bubble Rendering (`components/inbox/MessageBubble.tsx`)
Render the quote block directly above the message text:

```tsx
{/* Quoted / Contextual Reply Card */}
{Boolean(message.metadata?.replyTo) && (() => {
  const replyTo = message.metadata?.replyTo as QuotedMessageContext;
  return (
    <div
      onClick={() => onScrollToMessage?.(replyTo.metaMessageId || replyTo.dbMessageId)}
      className={`mb-2 p-2 rounded-lg border-l-4 cursor-pointer transition-colors text-xs select-none ${
        isOutbound
          ? "bg-emerald-100/70 border-emerald-600 hover:bg-emerald-100 text-slate-800"
          : "bg-slate-100 border-emerald-500 hover:bg-slate-200/80 text-slate-800"
      }`}
    >
      <div className="flex items-center justify-between gap-2 mb-0.5">
        <span className="font-semibold text-emerald-800 text-[11px] truncate">
          {replyTo.senderName || "Quoted Message"}
        </span>
        {replyTo.messageType !== "text" && (
          <span className="text-[10px] uppercase font-bold text-slate-500">
            {replyTo.messageType}
          </span>
        )}
      </div>
      <div className="flex items-center gap-2">
        {replyTo.mediaUrl && (
          <img
            src={replyTo.mediaUrl}
            alt="thumbnail"
            className="w-8 h-8 rounded object-cover shrink-0"
          />
        )}
        <p className="line-clamp-2 text-slate-600 text-[11px] italic">
          {replyTo.snippet || "Quoted message"}
        </p>
      </div>
    </div>
  );
})()}
```

#### 2. Message Hover "Reply" Action (`components/inbox/MessageBubble.tsx`)
Add a reply action button on bubble hover:
```tsx
<button
  type="button"
  onClick={() => onReplyToMessage?.(message)}
  title="Reply to message"
  className="opacity-0 group-hover:opacity-100 p-1.5 rounded-full hover:bg-slate-200 text-slate-500 transition-opacity"
>
  <ReplyIcon className="w-4 h-4" />
</button>
```

#### 3. Active Reply Banner in Composer (`components/inbox/MessageComposer.tsx`)
Show a dismissible bar above the input when `replyingTo` is active:
```tsx
{replyingTo && (
  <div className="flex items-center justify-between px-3 py-1.5 bg-emerald-50 border-t border-b border-emerald-200 text-xs">
    <div className="flex items-center gap-2 overflow-hidden">
      <ReplyIcon className="w-4 h-4 text-emerald-600 shrink-0" />
      <div className="truncate">
        <span className="font-semibold text-emerald-800">
          Replying to {replyingTo.direction === "outbound" ? "You" : "Customer"}:
        </span>{" "}
        <span className="text-slate-600 italic">
          {replyingTo.content?.slice(0, 80) || `[${replyingTo.messageType}]`}
        </span>
      </div>
    </div>
    <button
      type="button"
      onClick={onCancelReply}
      className="p-1 text-slate-400 hover:text-slate-600 rounded-full"
    >
      <XMarkIcon className="w-4 h-4" />
    </button>
  </div>
)}
```

#### 4. Tap-to-Scroll & Highlight Effect
When an agent clicks a quoted card, smooth-scroll to the target element:
```typescript
const handleScrollToMessage = (targetId: string) => {
  const el = document.getElementById(`msg-${targetId}`);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.classList.add("ring-2", "ring-emerald-500", "transition-all");
    setTimeout(() => {
      el.classList.remove("ring-2", "ring-emerald-500");
    }, 2000);
  }
};
```

---

## 6. Official Error Codes & Troubleshooting Matrix

| Error Code | Error Title | Cause | Solution |
| :---: | :--- | :--- | :--- |
| **`100`** | `Invalid Parameter` | `context.message_id` is malformed or invalid format. | Ensure the ID is a valid WhatsApp `wamid...` string received from Meta. |
| **`100`** | `Invalid Parameter` | Attempted to send `context` with `type: "template"`. | Remove `context` from template dispatches. Templates cannot be contextual replies. |
| **`131047`** | `Re-engagement message` | 24-hour customer service window expired. | Cannot send contextual replies outside 24h. Send an approved template first. |
| **`131026`** | `Message undeliverable` | Destination number invalid or blocked. | Verify customer phone number formatting. |
| **`200 OK` (Silent)** | Context bubble missing | Target message was deleted or is older than 30 days. | Expected platform behavior. Meta silently omits the bubble; message still delivers. |
| **`200 OK` (Silent)** | Context bubble missing on KaiOS | KaiOS device received media/voice contextual reply. | Expected platform behavior for legacy/feature phone clients. |

---

## 7. Next Steps for Implementation

1. **Backend Webhook Enrichment**: Update `app/api/whatsapp/webhook/route.ts` to extract `msg.context`, look up the quoted message in the database, and store `metadata.replyTo`.
2. **Send API Route Refactoring**: Update `app/api/messages/send/route.ts` to resolve the ternary bug, snapshot the quoted message snippet, and forward `context.message_id` across text, media, and interactive types.
3. **UI / UX Layer Integration**:
   - Add `replyingTo` state to `InboxPage.tsx` and `ChatWindow.tsx`.
   - Add hover "Reply" button and quote rendering to `MessageBubble.tsx`.
   - Add top preview bar to `MessageComposer.tsx`.
   - Wire tap-to-scroll with CSS focus pulse in `MessageList.tsx`.
