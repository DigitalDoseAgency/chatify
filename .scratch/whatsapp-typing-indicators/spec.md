# Spec: WhatsApp Typing Indicators (Business-to-Customer Response Signaling)

Status: implemented

---


## Problem Statement

When customers message a business on WhatsApp, any delay in receiving a response—whether caused by a human live-agent reading and drafting a reply, an AI assistant retrieving context and generating an answer, or a backend system looking up order details—is experienced as complete silence.

Currently, from the user's perspective:
1. **Uncertainty During Processing Latency:** When a customer asks a complex question, they receive no visual cues that their message was seen or that someone is actively working on a response. Customers frequently assume their message was missed or ignored.
2. **Conversation Abandonment & Message Spam:** Faced with silence, customers often send repetitive messages ("Hello??", "Are you there?", "Anyone available?"), cluttering support queues and creating duplicate tickets.
3. **Disjointed Agent Experience:** When support agents in the SaaS portal are actively typing a thoughtful, detailed answer, WhatsApp mobile customers have no idea an agent is typing, causing them to close the app or navigate away.
4. **Lack of Automated AI Processing Feedback:** When automated conversational AI bots take 3–8 seconds to execute tools, search vector databases, or stream responses, the lack of a "typing..." bubble breaks the natural cadence of a WhatsApp conversation.
5. **Architectural Confusion Over Customer-to-Business Typing:** Product teams and agents often wonder why the dashboard doesn't show "Customer is typing...". Without a definitive specification documenting Meta's strict platform boundaries (namely that Meta's Cloud API provides no customer-to-business typing webhooks), developers risk wasting engineering cycles trying to build unsupported inbound listeners.

---

## Solution

Implement an end-to-end **WhatsApp Typing Indicators** feature strictly adhering to Meta's WhatsApp Business Cloud API specifications (Graph API `v22.0` / `v26.0`):

1. **Unified Meta Cloud API Dispatcher:**
   - Implement `sendWhatsAppTypingIndicator` in the Meta messaging domain module.
   - Dispatch `POST /{phone-number-id}/messages` with `"messaging_product": "whatsapp"`, `"status": "read"`, the target inbound `"message_id"`, and `"typing_indicator": { "type": "text" }`.
   - Take advantage of Meta's unified protocol: activating the typing indicator automatically marks the customer's message as **read** (delivering double blue ticks) while simultaneously activating the animated "typing..." status on the customer's WhatsApp client.

2. **Dedicated Conversation Typing API Route:**
   - Expose `POST /api/conversations/[id]/typing` protected by tenant authorization and role guards.
   - Verify that the 24-hour Customer Service Window is active.
   - Resolve the latest inbound customer message ID (`wamid`) to attach the indicator.
   - Broadcast an internal real-time typing event via Socket.IO / Redis Pub/Sub so other team agents viewing the same conversation thread see that a colleague is currently handling and typing a reply.

3. **Intelligent UI / UX Throttling in Portal Inbox:**
   - In the live chat composer, detect the agent's active typing events.
   - Enforce a client-side **20-second throttle/cooldown**: dispatch the typing indicator immediately on the first keystroke, but suppress redundant dispatches during the active 20-second window.
   - If the agent continues typing beyond 20 seconds, automatically refresh the indicator before Meta's 25-second timeout expires.
   - When the agent clicks "Send", immediately clear the local cooldown; the outbound message dispatch will natively dismiss the typing indicator on the customer's phone upon receipt.

4. **Conversational AI & Bot Integration Hook:**
   - Provide an automatic hook in the automation/flow engine and AI responder services to dispatch a typing indicator immediately prior to invoking LLMs or external tool APIs.

---

## User Stories

### WhatsApp Customer User Stories

1. As a WhatsApp customer, I want to see an animated "typing..." status under the business's name when they are drafting an answer, so that I know my inquiry is actively being addressed.
2. As a WhatsApp customer, I want to see double blue check marks on my message when the business starts typing, so that I have visual confirmation that my message has been read by an agent or system.
3. As a WhatsApp customer, I want the "typing..." indicator to disappear immediately when the business's reply arrives, so that the chat interface updates smoothly and cleanly.
4. As a WhatsApp customer, I want the typing indicator to disappear automatically if an agent steps away without sending a message, so that I am not left waiting for a phantom message indefinitely.
5. As a WhatsApp customer, I want to see the typing indicator while an automated AI agent is thinking and retrieving information, so that the interaction feels responsive and conversational.

### Support Agent & Team User Stories

6. As a support agent, I want the portal to automatically signal my typing activity to the customer as soon as I begin drafting a response in the chatbox, so that I don't have to click manual buttons to show I am working.
7. As a support agent, I want my typing signals to be throttled so that typing rapidly does not trigger hundreds of unnecessary network requests to Meta.
8. As a support agent, I want my active typing indicator to automatically clear on the customer's phone as soon as I press Enter or click Send, so that the transition from typing to delivered message is seamless.
9. As a support agent, I want to see an indicator in the inbox if another team member is already typing a response to the same conversation, so that we don't duplicate work or send colliding answers to the customer.
10. As a support agent, I want the portal to gracefully ignore typing indicator requests if the customer's 24-hour service window has elapsed, so that I am reminded to use an approved Message Template instead of free-form text.
11. As a support agent, I want clear feedback in developer console logs if Meta rejects a typing indicator request (e.g., due to an expired token or invalid message ID), so that communication issues can be diagnosed quickly.

### Business Owner & Platform Administrator User Stories

12. As a business owner, I want typing indicators to operate within our existing Meta WhatsApp Cloud API credentials without incurring extra conversation billing fees, so that we can improve user satisfaction with zero additional operational cost.
13. As a business owner, I want typing indicators to be scoped strictly per-tenant, so that one business tenant's typing events cannot be seen or triggered in another tenant's workspace.
14. As a platform administrator, I want the typing indicator implementation to adhere strictly to Meta's official Graph API specifications (`v22.0` / `v26.0`), so that our system remains fully compliant and avoids breaking changes.
15. As a business owner, I want clear technical documentation explaining that customer-to-business typing webhooks are not provided by Meta, so that our team sets realistic expectations for live dashboard telemetry.

### Automated Bot & Flow Engine User Stories

16. As an automated bot flow, I want to dispatch a typing indicator before making external HTTP requests or database queries, so that customers remain engaged during API latency.
17. As an AI support assistant, I want to trigger a typing indicator when beginning LLM generation, so that the customer experiences a natural response delay rather than an unexpected pause.
18. As a flow engine, I want to refresh the typing indicator if a complex multi-step automated process exceeds 20 seconds, so that the customer's typing bubble does not prematurely expire before the final message is dispatched.

---

## Implementation Decisions

### 1. Meta Messaging Module Interface & Contract
- Add a strongly-typed helper function `sendWhatsAppTypingIndicator` to the Meta messaging domain module.
- The function will construct the Meta-compliant payload:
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
- The function returns a typed `Result` or boolean indicating whether Meta accepted the request.
- The implementation will reuse the existing HTTP client patterns, constants, and logging standards present across the Meta client library.

### 2. Conversation Typing Route (`POST /api/conversations/[id]/typing`)
- Build a dedicated route handler that accepts a conversation ID parameter.
- The handler will:
  1. Authenticate the user session and derive the effective tenant ID.
  2. Verify that the conversation belongs to the active tenant.
  3. Check `isCustomerServiceWindowActive(conversation.lastCustomerMessageAt)`; if expired, return a clear 400 error.
  4. Query the latest inbound message for that conversation to retrieve its Meta Message ID (`metaMessageId`). If no inbound message ID exists, return a 400 error.
  5. Fetch the tenant's WhatsApp business credentials (`phoneNumberId`, `accessToken`).
  6. Dispatch the typing indicator to Meta Cloud API via `sendWhatsAppTypingIndicator`.
  7. Emit a lightweight real-time event (`agent_typing`) to the conversation's WebSocket room so other workspace agents viewing the thread are notified.

### 3. Client Composer Throttling & Lifecycle Management
- Inside the inbox chat composer component:
  - Track `lastTypingSentTimestamp` using a React ref.
  - Set a cooldown duration of 20,000 milliseconds (20 seconds).
  - When the user types (on `input` or `change`), if `Date.now() - lastTypingSentTimestamp > 20000`, dispatch `POST /api/conversations/[id]/typing` and update the timestamp ref.
  - When the message is submitted, reset `lastTypingSentTimestamp` to 0.

### 4. Explicit Directionality & Scope Boundaries
- **Supported:** Outbound Business $\rightarrow$ Customer typing indicators via Meta Cloud API.
- **Not Supported / Out of Scope:** Inbound Customer $\rightarrow$ Business typing indicators. Meta's webhook architecture does not dispatch typing events from mobile users. The codebase will not implement fake polling or simulate incoming typing events.

---

## Testing Decisions

### What Makes a Good Test
- Tests must evaluate **observable external behavior at system seams**, not internal variable names or private functions.
- An HTTP API test should verify that calling the typing endpoint with an authorized session results in a properly formed payload to Meta's Graph API, a successful response, and an internal WebSocket broadcast.
- Edge case tests must verify proper rejection when:
  - The session is unauthorized.
  - The conversation does not exist or belongs to another tenant.
  - The conversation has no inbound message to link to.
  - The 24-hour customer service window has expired.
- Client tests must verify that typing continuously over 5 seconds fires only one network request, while typing after 21 seconds fires a second request.

### Testing Seams
1. **Primary Seam — HTTP Route Handler (`POST /api/conversations/[id]/typing`):**
   - Exercise the route with a mock session, mock database queries, and a mocked `fetch` call to Meta.
   - Assert that `fetch` is called with:
     - URL: `https://graph.facebook.com/{version}/{phoneNumberId}/messages`
     - Method: `POST`
     - Body containing `{ messaging_product: "whatsapp", status: "read", message_id: "<wamid>", typing_indicator: { type: "text" } }`
   - Assert HTTP 200 response with `{ success: true }`.

2. **Error Seam — Business Validation Rules:**
   - Assert HTTP 400 when conversation is outside the 24-hour service window.
   - Assert HTTP 400 when no inbound message exists.
   - Assert HTTP 401 when unauthenticated.

3. **Frontend Seam — Composer Throttling:**
   - Render the chat composer and simulate multiple rapid input events.
   - Assert that the typing API call is executed exactly once within the 20-second throttle window.

### Prior Art
- Read receipt route in `app/api/conversations/[id]/read/route.ts` (serves as the direct architectural template for inspecting the conversation, finding `lastInbound`, verifying credentials, and dispatching to Meta).
- Meta messaging client tests in `tests/` and helper dispatchers in `lib/meta/whatsapp-messaging.ts`.

---

## Out of Scope

1. **Inbound Customer Typing Webhooks:** Meta Cloud API does not support receiving typing notifications from human WhatsApp users.
2. **Explicit "Typing Off" API:** Meta does not provide a `typing_off` parameter for WhatsApp Cloud API. Typing indicators are dismissed exclusively when an outbound message is sent or when the 25-second timeout elapses.
3. **Audio / Voice Recording Indicators:** Meta currently only supports `"type": "text"` inside the `typing_indicator` object.
4. **Proactive Outbound Template Messages:** Typing indicators cannot be sent alongside proactive marketing templates initiated by the business, because typing indicators strictly require an existing inbound customer `message_id`.

---

## Further Notes

- **Meta Graph API Versions:** Compatible with Graph API `v21.0`, `v22.0`, and `v26.0`.
- **Auto-Expiration:** Exactly 25 seconds on Meta's infrastructure.
- **Combined Effect:** In Meta's implementation, `typing_indicator` and `status: "read"` are coupled. Triggering a typing indicator will always mark the customer's message as read.
