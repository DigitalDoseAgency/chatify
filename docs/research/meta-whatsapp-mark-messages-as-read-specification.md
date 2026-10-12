# Meta WhatsApp Business Platform: Mark Messages as Read Specification & Implementation Blueprint

**Document Reference:** `docs/research/meta-whatsapp-mark-messages-as-read-specification.md`  
**Date:** October 10, 2026  
**Status:** Official Meta Documentation Specification & Portal Implementation Blueprint  
**Target Graph API Version:** Meta Graph API `v26.0` (also compatible with `v20.0` through `v25.0`)  
**Target Codebase:** `whatsapp-portal` (`g:\CompanyDigitalDose\whatsapp-portal`)  

---

## Primary Sources & Canonical Meta Documentation

1. **Meta Business Messaging Documentation — WhatsApp Business Platform (Cloud API):**
   - Official Messages Reference: [developers.facebook.com/docs/whatsapp/cloud-api/reference/messages#mark-messages-as-read](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages#mark-messages-as-read)
   - Official Mark Messages as Read Guide: [developers.facebook.com/docs/whatsapp/cloud-api/guides/mark-messages-as-read](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/mark-messages-as-read)
2. **Meta Cloud API Webhook Reference (Delivery & Read Status Updates):**
   - Webhook Statuses Component: [developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components#statuses-object](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components#statuses-object)
   - Inbound Messages Payload: [developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components#messages-object](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components#messages-object)
3. **Meta Graph API Versioning, Permissions & Error Codes:**
   - Graph API Versioning Overview: [developers.facebook.com/docs/graph-api/overview/versioning](https://developers.facebook.com/docs/graph-api/overview/versioning)
   - Cloud API Error Codes & Handling: [developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes](https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes)
   - Cloud API Throughput & Rate Limits: [developers.facebook.com/docs/whatsapp/cloud-api/overview#throughput](https://developers.facebook.com/docs/whatsapp/cloud-api/overview#throughput)

---

## 1. Executive Summary

In conversational messaging, read receipts provide crucial transparency:
- **For Customers:** Seeing two blue checkmarks confirms that the business has received, opened, and acknowledged their message.
- **For Businesses:** Knowing when an agent, automated chatbot, or AI workflow has acknowledged a customer inquiry prevents duplicated agent effort and updates conversation status in CRM systems.

Meta officially provides the **Mark messages as read** messaging feature on the **WhatsApp Business Platform (Cloud API & On-Premises API)**.

### Core Takeaways from Meta Official Specifications (v26.0):
1. **Endpoint & Payload Schema:** Businesses mark messages as read by issuing an HTTP `POST` to `https://graph.facebook.com/v26.0/{PHONE_NUMBER_ID}/messages` with `messaging_product: "whatsapp"`, `status: "read"`, and the inbound `message_id` (`wamid`).
2. **Cascading / Catch-Up Mechanism:** When you mark a specific message as read, Meta's messaging engine **automatically marks all earlier inbound messages in that conversation thread as read**. Therefore, businesses only need to submit the `message_id` of the *latest* inbound message rather than looping over every unread message.
3. **Strict 30-Day Retention Window:** Incoming messages can only be marked as read within **30 days** of receipt. After 30 days, Meta rejects requests with error code `131009`.
4. **Strict Idempotency:** The mark-as-read operation is idempotent. Calling the endpoint multiple times for the same `message_id` returns HTTP `200 OK` with `{"success": true}` without throwing errors or causing unwanted side effects.
5. **Directional Asymmetry:**
   - The Mark Messages as Read API is **strictly for inbound messages** sent by users (customers) to the business. Outbound message IDs cannot be submitted to this endpoint.
   - When customers read *outbound* messages sent by the business, Meta notifies the business via **asynchronous Webhooks** (`statuses: [{ id: "<wamid>", status: "read", ... }]`).
6. **Customer Privacy Settings:** If a customer has toggled off "Read receipts" in their WhatsApp client (Settings > Privacy > Read receipts), Meta still returns `{"success": true}` to the API caller, but blue checkmarks will **not** appear on the customer's device. Furthermore, the business will not receive `read` status webhooks when that user reads outbound messages.
7. **Zero Cost & Service Window Independence:** Marking a message as read is **completely free** (does not open or consume billable conversation tiers) and does **not** reset or reopen the 24-hour Customer Service Window. However, it can be executed outside the 24-hour window (up to the 30-day limit).

---

## 2. Meta Primary Source API Specification (Graph API v26.0)

### 2.1 API Endpoint & HTTP Headers

```http
POST https://graph.facebook.com/v26.0/{WHATSAPP_BUSINESS_PHONE_NUMBER_ID}/messages HTTP/1.1
Host: graph.facebook.com
Authorization: Bearer <META_ACCESS_TOKEN>
Content-Type: application/json
Accept: application/json
```

#### Required Permissions & Token Type:
- **Permission Required:** `whatsapp_business_messaging`
- **Token Type:** System User Permanent Access Token (recommended for production) or User Access Token associated with the Meta Business Manager / WABA.

---

### 2.2 Request Payload Schema

```json
{
  "messaging_product": "whatsapp",
  "status": "read",
  "message_id": "wamid.HBgLMTE5OTk5OTk5OTkVFCE0..."
}
```

#### Field Parameter Matrix

| Field | Type | Required? | Constraints & Valid Values | Description |
| :--- | :---: | :---: | :--- | :--- |
| `messaging_product` | `string` | **Yes** | Must strictly be `"whatsapp"` | Specifies the Meta messaging platform. |
| `status` | `string` | **Yes** | Must strictly be `"read"` | Signals Meta to acknowledge the message as read. |
| `message_id` | `string` | **Yes** | Valid WhatsApp Message ID (`wamid...`) received within the last 30 days | The unique identifier of the inbound customer message to mark as read. |

---

### 2.3 Success Response

When Meta receives and validates the request, it responds synchronously with:

```json
HTTP/1.1 200 OK
Content-Type: application/json; charset=UTF-8

{
  "success": true
}
```

> **Note:** The response does not return message metadata or timestamps. It strictly confirms receipt and application of the status change.

---

### 2.4 Error Responses & Status Codes

If an invalid parameter or expired `wamid` is submitted, Meta returns standard Graph API error responses:

#### Example Error Payload (HTTP 400 Bad Request):
```json
{
  "error": {
    "message": "(#131009) Parameter value is not valid",
    "type": "OAuthException",
    "code": 131009,
    "error_data": {
      "messaging_product": "whatsapp",
      "details": "Message ID is not valid or message is older than 30 days."
    },
    "fbtrace_id": "Ac_B12kLmNpQ9..."
  }
}
```

#### Comprehensive Error Code Matrix

| Error Code | HTTP Status | Title | Root Cause | Solution & Mitigation Strategy |
| :---: | :---: | :--- | :--- | :--- |
| `131009` | `400` | Parameter value is not valid | 1. `message_id` does not exist.<br>2. `message_id` is older than 30 days.<br>3. `message_id` belongs to an outbound message (sent by the business). | Validate that the `message_id` belongs to an incoming customer message received within the last 30 days. Do not retry if older than 30 days. |
| `100` | `400` | Invalid parameter | Missing `messaging_product`, missing `status`, or misspelled field name. | Enforce TypeScript schema typing prior to dispatching HTTP request. |
| `190` | `401` | Invalid OAuth access token | Access token expired, revoked, or lacks `whatsapp_business_messaging` permission. | Refresh token via System User or re-authenticate in WhatsApp Settings. |
| `131030` | `400` | Phone number not associated | `phone-number-id` is invalid or not attached to the WABA matching the token. | Verify that the Phone Number ID belongs to the configured business account. |
| `130429` | `429` | Rate limit hit | Cloud API message throughput limit exceeded (> 80 mps default). | Implement exponential backoff queue with jitter before retrying. |

---

## 3. Protocol Mechanics & Architectural Rules

### 3.1 Cascading / Catch-Up Auto-Marking Rule

Meta's WhatsApp Cloud API operates on a **monotonic conversation timeline**:
- When a user sends 5 consecutive messages in a thread:
  ```
  Message 1 (wamid.001) ──> Unread
  Message 2 (wamid.002) ──> Unread
  Message 3 (wamid.003) ──> Unread
  Message 4 (wamid.004) ──> Unread
  Message 5 (wamid.005) ──> Unread  (Latest)
  ```
- If the business issues a single call:
  ```json
  POST /v26.0/{phone_number_id}/messages
  {
    "messaging_product": "whatsapp",
    "status": "read",
    "message_id": "wamid.005"
  }
  ```
- **Meta automatically marks Messages 1, 2, 3, 4, AND 5 as read.**
- **Engineering Principle:** Systems should query the database for the **latest inbound `metaMessageId`** in the conversation and dispatch only one HTTP request, saving network I/O and API quota.

---

### 3.2 The 30-Day Retention Constraint

- Meta enforces an immutable **30-day window** for message status updates.
- If a customer sent a message 31 days ago, attempting to mark that message as read will fail with `code: 131009`.
- **Engineering Requirement:** Before making the Meta API call, check if `message.createdAt` is within 30 days (`Date.now() - createdAt.getTime() < 30 * 24 * 60 * 60 * 1000`). If older than 30 days, skip the Meta API call and only mark the message as read locally in the database.

---

### 3.3 Strict Idempotency

- If multiple agent browser tabs or background workers mark the same message as read simultaneously, Meta's API handles this idempotently.
- Subsequent calls for the same `message_id` return `200 OK` with `{"success": true}`.
- There is no need for complex distributed locking around the Meta mark-as-read call.

---

### 3.4 Directionality & Asymmetry: Inbound API vs Outbound Webhook

A critical architectural distinction in Meta's platform:

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          INBOUND CUSTOMER MESSAGES                           │
│ Customer sends message ──> Business marks as read via POST /v26.0/messages  │
│                                                                             │
│ [Customer App] <────── (Blue Checkmarks) ────── [Meta Cloud API]             │
│                                                        ▲                    │
│                                                        │ POST status="read" │
│                                                [Business Backend]           │
└─────────────────────────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────────────────────────┐
│                          OUTBOUND BUSINESS MESSAGES                          │
│ Business sends message ──> Customer opens chat on phone                      │
│                                                                             │
│ [Customer App] ────── (User Opens Chat) ──────> [Meta Cloud API]             │
│                                                        │                    │
│                                                        │ Webhook statuses[] │
│                                                        ▼                    │
│                                                [Business Webhook]           │
└─────────────────────────────────────────────────────────────────────────────┘
```

#### Outbound Read Receipt Webhook Payload
When a customer reads an outbound message dispatched by the business, Meta delivers a webhook:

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
              "display_phone_number": "15550234567",
              "phone_number_id": "109876543210987"
            },
            "statuses": [
              {
                "id": "wamid.HBgLMTE5OTk...",
                "status": "read",
                "timestamp": "1728561234",
                "recipient_id": "15551234567"
              }
            ]
          }
        }
      ]
    }
  ]
}
```

> **Monotonic Rule in Codebase:** In `lib/db/queries/messages.ts`, the status rank progresses monotonically (`pending` [0] < `sent` [1] < `delivered` [2] < `read` [3]). Once a message reaches `read`, late-arriving `sent` or `delivered` receipts are discarded to prevent regression.

---

### 3.5 Customer Privacy Settings (Read Receipts Off)

- Users can disable Read Receipts in WhatsApp (`Settings > Privacy > Read receipts`).
- **Impact on Inbound Mark as Read:** When a business marks an inbound message as read, Meta returns `{"success": true}`, but the customer's WhatsApp UI will **not** display blue ticks.
- **Impact on Outbound Webhooks:** When such a user opens an outbound business message, Meta will **never send a `read` status webhook**; the status remains permanently at `delivered`.

---

### 3.6 Customer Service Window (24-Hour Rule) Independence

- Marking a message as read does **not** count as an active business message response.
- It **does not extend, reset, or reopen** the 24-hour Customer Service Window.
- **Conversely:** You can mark messages as read **outside** the 24-hour service window without any error or restriction, as long as the message was received within the last 30 days.

---

### 3.7 Cost & Billing Immunity

- Marking messages as read is **100% free of charge**.
- It does not initiate a conversation, does not consume conversation credits, and is not subject to Meta's per-conversation pricing model.

---

### 3.8 Synergy with Typing Indicators

Meta provides two ways to acknowledge an incoming message:

1. **Plain Mark as Read:**
   ```json
   {
     "messaging_product": "whatsapp",
     "status": "read",
     "message_id": "<wamid>"
   }
   ```
   *Result:* Marks the message as read immediately. No typing bubble shown.

2. **Mark as Read + Typing Indicator (Combined):**
   ```json
   {
     "messaging_product": "whatsapp",
     "status": "read",
     "message_id": "<wamid>",
     "typing_indicator": {
       "type": "text"
     }
   }
   ```
   *Result:* Automatically marks the message as read **and** displays the typing bubble ("typing...") on the customer's phone for up to 25 seconds or until the reply is sent.

---

## 4. Codebase Audit & Gap Analysis (`whatsapp-portal`)

An audit of the current repository against Meta's v26.0 specification reveals the following state:

### 4.1 Existing Implementation

1. **`lib/meta/whatsapp-messaging.ts` (lines 840–872):**
   - Implements `markWhatsAppMessageAsRead({ phoneNumberId, accessToken, messageId })`.
   - Dispatches `POST https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`.
   - `META_API_VERSION` defaults to `"v26.0"`.

2. **`app/api/conversations/[id]/read/route.ts`:**
   - Triggered via `POST /api/conversations/[id]/read`.
   - Calls `resetConversationUnread(conversationId, tenantUserId)` which sets `unreadCount: 0` and `readAt: new Date()`.
   - Retrieves `lastInbound = await getLastInboundMessage(conversationId)`.
   - Dispatches `markWhatsAppMessageAsRead` to Meta in a fire-and-forget promise.
   - Emits real-time Socket.IO events: `emitConversationRead()` and `emitConversationUpdated()`.

3. **`components/inbox/InboxPage.tsx`:**
   - Line 119: Dispatches `/api/conversations/${convId}/read` when an agent selects a conversation.
   - Line 300: Dispatches `/api/conversations/${newMsg.conversationId}/read` when a new inbound message arrives while that conversation is actively open.

---

### 4.2 Gaps Identified & Architectural Recommendations

| Gap # | Area | Current Codebase Behavior | Meta Specification Requirement | Recommended Remediation |
| :---: | :--- | :--- | :--- | :--- |
| **1** | **30-Day Window Check** | `app/api/conversations/[id]/read/route.ts` sends `lastInbound.metaMessageId` regardless of age. | Meta rejects messages older than 30 days with error `131009`. | Add a guard: Check `Date.now() - new Date(lastInbound.createdAt).getTime() < 30 * 86_400_000`. If older, skip Meta call and only reset local unread state. |
| **2** | **Local Inbound Messages Status Sync** | `resetConversationUnread` only updates `conversations.unreadCount = 0`. The individual rows in the `messages` table remain at `status: "delivered"`. | Inbound messages should transition to `status: "read"` locally when read by an agent or system. | In `resetConversationUnread` or `app/api/conversations/[id]/read/route.ts`, cascade `UPDATE messages SET status = 'read' WHERE conversation_id = ? AND direction = 'inbound' AND status != 'read'`. |
| **3** | **Detailed Error Return & Logging** | `markWhatsAppMessageAsRead` returns a plain `boolean` and logs a simple warning on failure. | Meta returns specific error subcodes (e.g. `131009`, `190`, `130429`). | Enhance `markWhatsAppMessageAsRead` to return `{ success: boolean; errorCode?: number; errorMessage?: string }` so the caller can distinguish authorization failures from expired message IDs. |
| **4** | **Bot / Flow Engine Auto-Read** | Inbound messages processed by automated flows (`lib/flows/flow-router.ts`) or AI agents remain unread until an agent opens the chat in UI, unless typing indicators are explicitly triggered. | Customer expects blue ticks when a chatbot or automated flow processes their query. | Automatically call `markWhatsAppMessageAsRead` when a chatbot or AI flow ingests an inbound customer message. |
| **5** | **Window Focus / Tab Visibility** | `InboxPage.tsx` immediately marks new incoming messages as read if `selectedConversationId === newMsg.conversationId`, even if the browser tab is minimized or in the background. | Messages should only be marked as read when the user actually views them. | Guard the auto-read call in `InboxPage.tsx` with `document.visibilityState === "visible"`. When the user refocuses the tab (`window.onfocus`), trigger mark-as-read. |

---

## 5. Technical Implementation Blueprint

### 5.1 Enhanced Meta API Client (`lib/meta/whatsapp-messaging.ts`)

```typescript
export interface MarkMessageReadParams {
  phoneNumberId: string;
  accessToken: string;
  messageId: string;
}

export interface MarkMessageReadResult {
  success: boolean;
  errorCode?: number;
  errorMessage?: string;
}

/**
 * Mark an incoming WhatsApp message as read via Meta Cloud API v26.0.
 * Automatically marks all earlier inbound messages in that thread as read.
 * Idempotent operation: safe to call multiple times.
 */
export async function markWhatsAppMessageAsRead(
  params: MarkMessageReadParams,
): Promise<MarkMessageReadResult> {
  const { phoneNumberId, accessToken, messageId } = params;

  if (!phoneNumberId || !accessToken || !messageId) {
    return {
      success: false,
      errorMessage: "Missing required parameters (phoneNumberId, accessToken, or messageId).",
    };
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;
  const payload = {
    messaging_product: "whatsapp",
    status: "read",
    message_id: messageId,
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (response.ok && data.success) {
      return { success: true };
    }

    const err = data.error || {};
    return {
      success: false,
      errorCode: err.code,
      errorMessage: err.message || "Failed to mark message as read on Meta Cloud API.",
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.warn("[markWhatsAppMessageAsRead Network Warning]:", err);
    return {
      success: false,
      errorMessage: message,
    };
  }
}
```

---

### 5.2 Server Route Implementation (`app/api/conversations/[id]/read/route.ts`)

```typescript
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  resetConversationUnread,
  getConversationById,
  getLastInboundMessage,
  getBusinessCredentialsByUserId,
} from "@/lib/db/queries";
import { markWhatsAppMessageAsRead } from "@/lib/meta/whatsapp-messaging";
import { emitConversationRead, emitConversationUpdated } from "@/lib/socket/server";
import { db } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import { and, eq, lte } from "drizzle-orm";

export const dynamic = "force-dynamic";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const conversationId = parseInt(id, 10);

    if (isNaN(conversationId)) {
      return NextResponse.json({ error: "Invalid conversation ID" }, { status: 400 });
    }

    const tenantUserId = getEffectiveUserId(user);

    // 1. Reset conversation unread counter in local DB
    const success = await resetConversationUnread(conversationId, tenantUserId);
    if (!success) {
      return NextResponse.json({ error: "Conversation not found or unauthorized" }, { status: 404 });
    }

    // 2. Cascade 'read' status to local inbound messages
    await db
      .update(messages)
      .set({ status: "read", updatedAt: new Date() })
      .where(
        and(
          eq(messages.conversationId, conversationId),
          eq(messages.direction, "inbound"),
          eq(messages.status, "delivered")
        )
      );

    // 3. Dispatch Meta Cloud API Mark-As-Read receipt (if within 30-day window)
    const lastInbound = await getLastInboundMessage(conversationId);
    if (lastInbound?.metaMessageId) {
      const messageAgeMs = Date.now() - new Date(lastInbound.createdAt).getTime();

      if (messageAgeMs <= THIRTY_DAYS_MS) {
        const credential = await getBusinessCredentialsByUserId(tenantUserId);
        if (credential?.phoneNumberId && credential?.accessToken) {
          // Fire-and-forget to avoid blocking HTTP response
          markWhatsAppMessageAsRead({
            phoneNumberId: credential.phoneNumberId,
            accessToken: credential.accessToken,
            messageId: lastInbound.metaMessageId,
          }).then((result) => {
            if (!result.success) {
              console.warn(
                `[Meta Read Receipt]: Meta rejected mark-as-read for ${lastInbound.metaMessageId}. Error: ${result.errorCode} - ${result.errorMessage}`
              );
            }
          }).catch((err) => {
            console.warn("[Meta Read Receipt Error]:", err);
          });
        }
      } else {
        console.info(`[Meta Read Receipt]: Inbound message ${lastInbound.metaMessageId} is older than 30 days. Skipping Meta API call.`);
      }
    }

    // 4. Real-time broadcast
    emitConversationRead(user.id, conversationId);
    const updatedConv = await getConversationById(conversationId, user.id);
    if (updatedConv) {
      emitConversationUpdated(user.id, updatedConv as unknown as Record<string, unknown>);
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to mark conversation as read.";
    console.error("[POST /api/conversations/[id]/read Error]:", err);
    return NextResponse.json({ success: false, error: errorMsg }, { status: 500 });
  }
}
```

---

## 6. Verification & Automated Test Checklist

| Test Scenario | Input / Action | Expected Result |
| :--- | :--- | :--- |
| **Standard Inbound Mark as Read** | POST `/messages` with `status: "read"` and valid inbound `wamid` | Returns HTTP `200 OK` `{"success": true}`. Customer sees blue ticks. |
| **Cascading Multiple Messages** | Mark only the latest `wamid` of 5 inbound messages in a thread | All 5 inbound messages transition to `read` on customer client. |
| **Message Older Than 30 Days** | POST `/messages` with `wamid` created 35 days ago | Meta returns HTTP `400` with code `131009`. Portal skips Meta call safely. |
| **Invalid Message ID** | POST `/messages` with non-existent `message_id` | Meta returns HTTP `400` with code `131009`. Handled gracefully without crash. |
| **Outbound Message ID Submitted** | POST `/messages` with outbound message `wamid` | Meta returns HTTP `400` with code `131009`. Guard rejects before dispatch. |
| **Customer Disabled Read Receipts** | POST `/messages` for customer with read receipts turned off | Meta returns HTTP `200` `{"success": true}`. Blue ticks not displayed to customer. |
| **Idempotent Retry** | POST `/messages` sent twice for same `wamid` within 5 seconds | Both requests succeed with `200 OK` `{"success": true}`. |
| **24-Hour Service Window Expired** | POST `/messages` with `status: "read"` 48 hours after customer message | Meta returns HTTP `200` `{"success": true}`. Marking as read works outside 24h. |
| **Throughput / Rate Limiting** | Exceed 80 mps across phone number | Meta returns HTTP `429` / error `130429`. Backoff retry queue engaged. |

---

## 7. Summary & Next Steps

This specification documents the complete architectural contract, Meta Graph API v26.0 endpoints, data structures, constraints, and edge cases for the **Mark Messages as Read** feature.

The document is stored in the project's canonical research directory at:  
`docs/research/meta-whatsapp-mark-messages-as-read-specification.md`
