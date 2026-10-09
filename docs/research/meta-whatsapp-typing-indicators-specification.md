# Meta WhatsApp Business Platform: Typing Indicators Specification & Implementation Blueprint

**Document Reference:** `docs/research/meta-whatsapp-typing-indicators-specification.md`  
**Date:** October 9, 2026  
**Status:** Official Meta Documentation Specification & Portal Implementation Blueprint  
**Primary Sources:**
- Meta Business Messaging Documentation: [developers.facebook.com/documentation/business-messaging/whatsapp/typing-indicators](https://developers.facebook.com/documentation/business-messaging/whatsapp/typing-indicators)
- Meta Cloud API Messages Reference: [developers.facebook.com/docs/whatsapp/cloud-api/reference/messages](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages)
- Meta Cloud API Mark As Read Guide: [developers.facebook.com/docs/whatsapp/cloud-api/guides/mark-message-as-read](https://developers.facebook.com/docs/whatsapp/cloud-api/guides/mark-message-as-read)
- Meta Graph API Error Codes: [developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes](https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes)

---

## 1. Executive Summary

In conversational messaging, **Typing Indicators** signal to users that the conversational partner (a human agent, automated system, or AI assistant) is actively preparing a response. This critical UX mechanism provides immediate feedback, manages user expectations during processing latency, and dramatically reduces abandoned conversations.

Meta officially supports Typing Indicators on the **WhatsApp Business Platform (Cloud API & On-Premises API)**.

Key takeaways from Meta's official documentation:
1. **Unified Endpoint & Payload:** Typing indicators are triggered via the standard `POST /{phone-number-id}/messages` endpoint by combining `"status": "read"` with a `"typing_indicator": { "type": "text" }` object tied to an inbound `message_id`.
2. **Read Status Side-Effect:** Triggering a typing indicator **automatically marks the referenced inbound message as read** (displaying blue ticks on the customer's WhatsApp client).
3. **Lifecycle & Auto-Dismissal:** The indicator remains visible on the user's phone for up to **25 seconds**, or until the business dispatches its next message, whichever occurs first.
4. **Directionality (Strict Constraint):** Typing indicators are **strictly Business-to-Consumer (B2C)**. Meta **does not** provide webhook notifications when a WhatsApp user is typing to the business.
5. **No Extra Cost:** Sending a typing indicator does not initiate a new billable conversation tier or incur template fees; it operates under the standard 24-hour Customer Service Window.

---

## 2. Meta Primary Source Specification

### 2.1 API Endpoint & Headers

To display a typing indicator to a customer on WhatsApp:

```http
POST /v22.0/{WHATSAPP_BUSINESS_PHONE_NUMBER_ID}/messages HTTP/1.1
Host: graph.facebook.com
Authorization: Bearer <META_ACCESS_TOKEN>
Content-Type: application/json
Accept: application/json
```

### 2.2 Request Payload Schema

```json
{
  "messaging_product": "whatsapp",
  "status": "read",
  "message_id": "<WHATSAPP_MESSAGE_ID>",
  "typing_indicator": {
    "type": "text"
  }
}
```

#### Field Specifications

| Field | Type | Required? | Description |
| :--- | :--- | :---: | :--- |
| `messaging_product` | String | **Yes** | Must always be `"whatsapp"`. |
| `status` | String | **Yes** | Must be `"read"`. Meta mandates message acknowledgement alongside the typing indicator. |
| `message_id` | String | **Yes** | The WhatsApp Message ID (`wamid.HBgL...`) of the incoming message you are responding to. |
| `typing_indicator` | Object | **Yes** | The container object for typing parameters. |
| `typing_indicator.type` | String | **Yes** | Must be set to `"text"`. Indicates that a textual reply is being composed. |

### 2.3 Success Response

```json
HTTP/1.1 200 OK
Content-Type: application/json

{
  "success": true
}
```

### 2.4 Error Responses & Edge Cases

| Error Code | HTTP Status | Root Cause | Solution |
| :--- | :---: | :--- | :--- |
| `100` / `Param Invalid` | `400` | Malformed JSON, missing `message_id`, or missing `type: "text"`. | Ensure payload strictly matches the schema. |
| `131051` / `Message Not Found` | `400` | The `message_id` provided does not exist or has expired past Meta retention. | Only use recent `wamid` IDs from incoming webhooks. |
| `131047` / `Re-engagement Window` | `400` | Customer Service Window (> 24 hours) has expired. | Typing indicators can only be sent while responding within the 24-hour service window. |
| `190` / `Invalid Access Token` | `401` | Expired or invalid System User access token. | Refresh credentials in settings. |

---

## 3. Behavior, Mechanics & Protocol Rules

### 3.1 Display Duration & Auto-Dismissal Lifecycle

```
[Inbound Webhook Received] ──> (Business receives user message wamid)
             │
             ▼
[POST /messages with typing_indicator] ──> (Customer WhatsApp UI shows "typing...")
             │                              (Customer message gets blue ticks)
             ├── If business sends reply within 25s ──> [Outbound Reply Sent] ──> Indicator IMMEDIATELY dismissed
             │
             └── If business takes > 25s ─────────────> [25s Timeout] ─────────> Indicator AUTO-EXPIRES silently
```

1. **Immediate Dismissal:** Once the business sends any subsequent message (text, media, template, or interactive) to the user, WhatsApp immediately clears the typing indicator.
2. **25-Second Timeout:** If the business encounters a delay or failure and does not send a message, the indicator automatically disappears after 25 seconds without crashing the conversation.
3. **No Explicit "Typing Off" API:** Unlike Meta Messenger (`sender_action: "typing_off"`), WhatsApp Cloud API does not feature an explicit stop endpoint. Stopping is achieved purely through sending a reply or allowing the 25-second timeout to elapse.

### 3.2 Directionality & Inbound Webhook Clarification

* **Outbound (Business $\rightarrow$ Customer):** Fully supported via Cloud API.
* **Inbound (Customer $\rightarrow$ Business):** **NOT SUPPORTED by Meta**.
  - Meta does **not** send webhook notifications when a human WhatsApp user starts or stops typing on their phone.
  - The webhook event types for WhatsApp Cloud API are strictly limited to `messages` and `statuses` (sent, delivered, read, failed).
  - Therefore, live agent dashboards cannot display "Customer is typing..." from native WhatsApp activity. (Dashboard typing indicators can only exist internally between dashboard operators/agents).

### 3.3 Meta UX & Policy Best Practices

Meta provides clear guidance for implementing typing indicators:
1. **Only Show When Intending to Reply:** Never trigger a typing indicator as a generic ping if the conversation will not receive a reply.
2. **Avoid for Instantaneous Replies (< 1s):** If a bot or canned response responds within 500ms, triggering a typing indicator results in an unpleasant screen flicker. Only trigger when latency is expected (e.g., 2–10 seconds).
3. **Ideal for AI / LLM Streaming & Human Agents:** Perfect for:
   - AI bots querying databases, calling tools, or generating large LLM completions.
   - Human agents actively composing replies in the portal.
4. **Refreshing for Long Operations:** If an AI task takes 30 seconds, a second typing indicator request can be issued around the 22–24 second mark to maintain the typing state until completion.

---

## 4. Integration Blueprint for `whatsapp-portal`

### 4.1 Architecture Diagram

```
┌────────────────────────────────────────────────────────┐
│                      Client Browser                    │
│   (Live Agent typing in textarea / AI Bot triggered)   │
└───────────────────────────┬────────────────────────────┘
                            │
                            │ Debounced POST /api/conversations/[id]/typing
                            ▼
┌────────────────────────────────────────────────────────┐
│                   Next.js API Route                    │
│           app/api/conversations/[id]/typing            │
│   - Validates tenant session & conversation            │
│   - Fetches last inbound message (wamid)               │
│   - Enforces 20s cooldown debounce                     │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼
┌────────────────────────────────────────────────────────┐
│                  Meta API Integration                  │
│       lib/meta/whatsapp-messaging.ts                   │
│       `sendWhatsAppTypingIndicator()`                  │
└───────────────────────────┬────────────────────────────┘
                            │
                            ▼ POST https://graph.facebook.com/v22.0/{phone-id}/messages
┌────────────────────────────────────────────────────────┐
│                   Meta WhatsApp Cloud                  │
│   - Marks message as read (blue ticks)                 │
│   - Displays "typing..." on customer phone             │
└────────────────────────────────────────────────────────┘
```

---

### 4.2 TypeScript Implementation (`lib/meta/whatsapp-messaging.ts`)

```typescript
export interface SendTypingIndicatorParams {
  phoneNumberId: string;
  accessToken: string;
  messageId: string; // The wamid of the incoming message
}

export interface MetaTypingResult {
  success: boolean;
  error?: string;
  errorCode?: number;
}

/**
 * Send a Typing Indicator to WhatsApp Cloud API.
 * Automatically marks the message as read and displays "typing..." on the customer's phone for up to 25s.
 */
export async function sendWhatsAppTypingIndicator(
  params: SendTypingIndicatorParams,
): Promise<MetaTypingResult> {
  const { phoneNumberId, accessToken, messageId } = params;

  if (!phoneNumberId || !accessToken || !messageId) {
    return {
      success: false,
      error: "Missing required parameters (phoneNumberId, accessToken, messageId).",
    };
  }

  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;
  const payload = {
    messaging_product: "whatsapp",
    status: "read",
    message_id: messageId,
    typing_indicator: {
      type: "text",
    },
  };

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      const err = data.error || {};
      const code = err.code || response.status;
      const message = err.message || `Meta API typing indicator failed (${response.status})`;

      console.warn(`[Meta Typing Indicator Error ${code}]:`, message);
      return {
        success: false,
        error: message,
        errorCode: code,
      };
    }

    return {
      success: Boolean(data.success),
    };
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : "Network error calling Meta typing indicator.";
    console.warn("[Meta Typing Indicator Network Warning]:", errorMsg);
    return {
      success: false,
      error: errorMsg,
    };
  }
}
```

---

### 4.3 API Route Endpoint (`app/api/conversations/[id]/typing/route.ts`)

```typescript
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  getConversationById,
  getLastInboundMessage,
  getBusinessCredentialsByUserId,
} from "@/lib/db/queries";
import {
  sendWhatsAppTypingIndicator,
  isCustomerServiceWindowActive,
} from "@/lib/meta/whatsapp-messaging";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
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
    const conversation = await getConversationById(conversationId, user.id);
    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    // Verify 24-hour window
    const windowStatus = isCustomerServiceWindowActive(conversation.lastCustomerMessageAt);
    if (!windowStatus.isActive) {
      return NextResponse.json(
        { error: "Customer service window expired. Typing indicators not permitted." },
        { status: 400 },
      );
    }

    // Fetch last incoming message
    const lastInbound = await getLastInboundMessage(conversationId);
    if (!lastInbound?.metaMessageId) {
      return NextResponse.json(
        { error: "No incoming message found to attach typing indicator." },
        { status: 400 },
      );
    }

    const credentials = await getBusinessCredentialsByUserId(tenantUserId);
    if (!credentials?.phoneNumberId || !credentials?.accessToken) {
      return NextResponse.json(
        { error: "Meta WhatsApp credentials not configured." },
        { status: 400 },
      );
    }

    const result = await sendWhatsAppTypingIndicator({
      phoneNumberId: credentials.phoneNumberId,
      accessToken: credentials.accessToken,
      messageId: lastInbound.metaMessageId,
    });

    return NextResponse.json(result);
  } catch (error) {
    console.error("[Typing Indicator Route Error]:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
```

---

### 4.4 Agent Dashboard UI Integration (Throttled Dispatch)

Because typing indicators expire after 25 seconds, triggering an API call on every keystroke will hit Meta rate limits and waste quota.

**Recommended Client-Side Throttling Rule:**
- Trigger the first typing indicator upon the agent's first keystroke in an active conversation.
- Maintain a local cooldown timer of **20 seconds**.
- Only dispatch another typing indicator if the agent is still typing after the 20 seconds have elapsed.
- Cancel the cooldown immediately when the message is sent.

```typescript
// Example React hook snippet inside ChatInput
const lastTypingSentRef = useRef<number>(0);

const handleAgentInput = () => {
  const now = Date.now();
  const COOLDOWN_MS = 20000; // 20 seconds

  if (now - lastTypingSentRef.current > COOLDOWN_MS) {
    lastTypingSentRef.current = now;
    fetch(`/api/conversations/${conversationId}/typing`, { method: "POST" }).catch(() => {});
  }
};
```

---

## 5. Comparison Matrix: WhatsApp vs Messenger/Instagram

| Feature | WhatsApp Business Platform | Messenger / Instagram Messaging |
| :--- | :--- | :--- |
| **API Endpoint** | `POST /{phone-number-id}/messages` | `POST /me/messages` |
| **Payload Structure** | `"status": "read"`, `"message_id"`, `"typing_indicator": {"type": "text"}` | `"recipient": {"id": "..."}, "sender_action": "typing_on"` |
| **Duration Limit** | **25 seconds** (auto-dismissed on send or timeout) | **20 seconds** (auto-dismissed on send or timeout) |
| **Explicit "Typing Off" API** | ❌ None (handled by sending reply or timeout) |  `sender_action: "typing_off"` supported |
| **Read Receipt Binding** | Mandatory (`status: "read"` required) | Optional (`sender_action: "mark_seen"`) |
| **Customer $\rightarrow$ Business Webhook** | ❌ None (No inbound typing webhook) | ❌ None |
