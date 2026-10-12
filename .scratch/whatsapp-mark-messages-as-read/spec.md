# Spec: WhatsApp Mark Messages as Read (Inbound Read Receipts & Status Synchronization)

Status: implemented

---

## Problem Statement

When customers communicate with a business on WhatsApp, read receipts (the double blue checkmarks) provide fundamental conversational reassurance. From the perspective of customers, support agents, and system administrators, the lack of an end-to-end mark-as-read implementation introduces significant friction:

1. **Uncertainty for Customers:** When customers send an inquiry, seeing double grey checkmarks (delivered) without ever transitioning to blue checkmarks (read) makes them feel ignored. Customers cannot tell whether an agent or automated system has seen their request, leading to anxiety, repeated follow-up messages ("Did you get this?", "Hello?"), and conversation abandonment.
2. **Local Database Desynchronization:** While the portal may reset a conversation's unread badge count to zero when an agent opens a chat, individual inbound message records in the database often remain indefinitely at `delivered` status. This skews analytics, prevents accurate SLA tracking (time-to-read vs time-to-respond), and leads to inconsistent UI states across different views.
3. **API Rejection on Messages Older than 30 Days:** Meta enforces an immutable 30-day retention constraint on marking messages as read. If an agent views an archived or re-opened conversation with messages older than 30 days, dispatching a mark-as-read request triggers an unhandled `131009` ("Parameter value is not valid") error from Meta, generating unnecessary error logs and failing requests.
4. **Premature Reads in Background Tabs:** When an agent leaves a conversation thread open while switching to another application or minimizing the browser, incoming messages may be marked as read immediately by client-side event handlers despite no human agent actually viewing the screen. The customer sees blue checkmarks, expects an immediate reply, and becomes frustrated when the agent is actually away.
5. **Unacknowledged Automated Bot Conversations:** When an automated flow or AI agent processes a customer inquiry without triggering typing indicators, the customer's inbound message remains unacknowledged on WhatsApp until a human agent manually views the thread, creating an unnatural conversational experience.
6. **Redundant Network Calls:** Without leveraging Meta's native cascading behavior, systems risk dispatching an API call for every individual unread message in a thread, consuming unnecessary network bandwidth and exhausting Cloud API throughput limits.

---

## Solution

Implement a comprehensive, production-grade **Mark Messages as Read** capability adhering strictly to Meta Graph API `v26.0` specifications and repository standards:

1. **Meta Cloud API v26.0 Dispatcher:**
   - Connect to the Meta Cloud API messages endpoint with `status: "read"`, `messaging_product: "whatsapp"`, and the inbound `message_id`.
   - Leverage Meta's native cascading rule: submitting only the *latest* inbound message ID automatically marks all preceding unread messages in that conversation thread as read on WhatsApp.
   - Enforce strict idempotency: multiple invocations for the same message ID succeed safely without side effects.

2. **30-Day Retention Window Guard:**
   - Inspect the creation date of the referenced inbound message. If the message was received more than 30 days ago, bypass the Meta API call to prevent error `131009`, and proceed solely with local database status updates.

3. **Atomic Local Status Progression & Database Synchronization:**
   - When a conversation is marked as read, atomically reset `unreadCount` to 0 and record `readAt`.
   - Simultaneously cascade the `read` status to all local inbound message records in that conversation that are currently in `delivered` status.
   - Broadcast real-time events across Socket.IO and Redis Pub/Sub to instantly synchronize unread counters and message checkmarks across all active agent sessions.

4. **Tab Visibility & Focus-Aware Client Gating:**
   - In the live chat inbox interface, trigger mark-as-read requests only when the browser document is actively visible (`document.visibilityState === "visible"`).
   - If an inbound message arrives while the portal tab is hidden or minimized, defer marking as read until the agent returns to and focuses the window.

5. **Automated AI & Flow Bot Acknowledgment Hook:**
   - Provide an automated hook in the flow router and conversational AI engine to mark inbound customer messages as read as soon as the bot begins processing them, ensuring immediate visual confirmation on the customer's device.

6. **Asymmetric Outbound Webhook Integration:**
   - Maintain strict separation of concerns: inbound messages are marked as read via the API, while outbound messages sent by the business transition to `read` upon receipt of incoming Meta status webhooks, enforcing monotonic status progression (`pending` < `sent` < `delivered` < `read`).

---

## User Stories

### WhatsApp Customer User Stories

1. As a WhatsApp customer, I want my message checkmarks to turn blue when a support agent opens my chat, so that I have visual confirmation that my message has been seen.
2. As a WhatsApp customer, I want all my consecutive unread messages in a thread to be marked as read simultaneously when the business opens the chat, so that I don't see inconsistent checkmark states across my message history.
3. As a WhatsApp customer, I want to see blue checkmarks when an automated AI bot or self-service flow begins processing my inquiry, so that I know my request was received and is being handled.
4. As a WhatsApp customer, I want my privacy settings respected so that if I disable read receipts in WhatsApp, my messages do not display blue ticks, even when the business marks them as read via the API.
5. As a WhatsApp customer, I want blue checkmarks to reflect genuine human or system attention, rather than phantom reads triggered when an agent is away from their keyboard.

### Live Support Agent User Stories

6. As a support agent, I want a conversation's unread counter to reset automatically when I click on and view the thread in the inbox, so that I don't have to perform manual clearance actions.
7. As a support agent, I want all previous incoming messages in the active thread to be marked as read locally, so that message status indicators accurately match the conversation state.
8. As a support agent, I want the portal to avoid marking incoming messages as read if my browser tab is minimized or in the background, so that customers don't assume I am ignoring them when I am looking at another window.
9. As a support agent, I want incoming messages to be marked as read as soon as I click back into the minimized or blurred tab, so that the customer receives prompt confirmation as soon as I actually view their message.
10. As a support agent, I want unread badges on the sidebar to decrement in real-time across all my open tabs and devices when a colleague reads a conversation, so that we don't duplicate triage effort.
11. As a support agent, I want the system to handle archived or re-opened conversations older than 30 days gracefully without throwing errors on screen, so that I can review historical chats without interruption.
12. As a support agent, I want to see double blue ticks on messages I sent to customers as soon as they read them, so that I know when they have seen my response.

### Business Owner & Platform Administrator User Stories

13. As a business owner, I want the mark-as-read feature to incur zero conversation charges from Meta, so that our team can provide responsive communication without increasing operational expenses.
14. As a business owner, I want mark-as-read requests to be strictly isolated by tenant workspace, so that credentials and conversation states cannot leak between businesses.
15. As a business owner, I want accurate timestamps recorded when conversations and messages are read, so that our analytics dashboard can calculate precise first-read and first-response SLA metrics.
16. As a platform administrator, I want mark-as-read API calls to target Meta Graph API `v26.0`, ensuring long-term compatibility and compliance with Meta's deprecation schedules.
17. As a platform administrator, I want mark-as-read operations to be idempotent, so that duplicate network events or concurrent agent actions do not cause API rejections or system crashes.
18. As a platform administrator, I want clear, categorized error logging when Meta rejects a mark-as-read request (distinguishing expired message IDs, token expirations, and rate limit errors), so that issues can be diagnosed rapidly.

### Flow Engine & Conversational AI User Stories

19. As a chatbot flow engine, I want to automatically mark a customer's incoming message as read when routing it through an automated flow, so that customers receive immediate acknowledgment.
20. As an AI assistant responder, I want to acknowledge inbound messages with a read status before executing multi-second retrieval or tool calls, maintaining conversational cadence.
21. As a flow engine, I want mark-as-read calls to be non-blocking and execute asynchronously, so that chatbot response latencies are not delayed by Meta status acknowledgment round-trips.

---

## Implementation Decisions

### 1. Meta Messaging Domain Module Interface
- Enhance the Meta messaging client with a typed mark-as-read function accepting the business phone number ID, access token, and the target inbound message ID.
- Return a typed result contract encoding success status, error codes, and error messages rather than a simple boolean:
  ```typescript
  interface MarkMessageReadResult {
    success: boolean;
    errorCode?: number;
    errorMessage?: string;
  }
  ```
- Target the centralized Meta Graph API version constant (defaulting to `v26.0`).
- Ensure the payload strictly matches Meta specifications:
  ```json
  {
    "messaging_product": "whatsapp",
    "status": "read",
    "message_id": "<wamid>"
  }
  ```

### 2. 30-Day Window Pre-Flight Validation
- Before dispatching any mark-as-read request to Meta, compute the elapsed duration since the target message's creation timestamp:
  - If `Date.now() - createdAt > 30 days` (2,592,000,000 ms), suppress the Meta HTTP call.
  - Log an informational diagnostic message and proceed directly to local database state updates.
  - This completely eliminates Meta error code `131009` on historical threads.

### 3. Server Route Orchestration (`POST /api/conversations/[id]/read`)
- Maintain the conversation read endpoint as the primary orchestration seam.
- Route processing sequence:
  1. Authenticate the active user session and resolve tenant context.
  2. Verify conversation ownership and tenant authorization.
  3. Reset the conversation unread count to 0 and update `readAt` in the database.
  4. Cascade `status = 'read'` across all inbound message records in the database belonging to that conversation where `status = 'delivered'`.
  5. Fetch the latest inbound message for that conversation.
  6. If a valid inbound message exists and satisfies the 30-day age limit, dispatch the Meta mark-as-read call asynchronously in a non-blocking background task.
  7. Broadcast real-time events (`conversation:read` and `conversation:updated`) via Socket.IO and Redis Pub/Sub to synchronize all connected clients.
  8. Return HTTP 200 `{ success: true }`.

### 4. Database Persistence & Monotonic State Progression
- In the messages database module, ensure all inbound messages belonging to a read conversation transition from `delivered` to `read`.
- Preserve monotonic status ranking (`pending` [0] < `sent` [1] < `delivered` [2] < `read` [3]) across the board so that late or out-of-order network receipts cannot downgrade a message from `read` back to `delivered` or `sent`.

### 5. Client-Side Inbox Tab Visibility Gating
- In the inbox live chat component:
  - When an agent selects a conversation from the sidebar, dispatch the read API call immediately.
  - When a new message arrives for the currently active conversation, check `document.visibilityState === "visible"`.
    - If visible, dispatch the read API call immediately.
    - If hidden (tab minimized or inactive), store a pending read flag in component state or a React ref.
  - Attach a `visibilitychange` event listener to `document` and a `focus` event listener to `window`. When the document transitions to visible, check for a pending read flag and dispatch the read API call immediately.

### 6. Flow Engine & Bot Integration
- In the inbound message routing service, before invoking bot flows or AI agents, execute a fire-and-forget call to mark the incoming message as read if the flow does not already trigger typing indicators.

---

## Testing Decisions

### What Makes a Good Test
- Tests must verify **observable system behavior at domain seams**, never private implementation details or transient variable names.
- Tests must run deterministically with mocked external network boundaries (Meta Graph API) to prevent flakiness and external dependencies.
- Tests must validate both the happy path (successful acknowledgment, blue tick delivery, and database updates) and critical edge cases (messages older than 30 days, unauthorized access, and rate limiting).

### Testing Seams

1. **Primary Seam — Conversation Read API Route Handler (`POST /api/conversations/[id]/read`):**
   - **Test 1 (Standard Read):** Call the route with an authenticated session on a conversation with recent inbound messages. Assert:
     - HTTP 200 response with `{ success: true }`.
     - Meta HTTP client is called with `POST /v26.0/{phone-id}/messages`, `"status": "read"`, and the latest inbound message ID.
     - Database conversation record has `unreadCount: 0`.
     - Inbound messages in the database transition to `status: "read"`.
     - Real-time Socket.IO read event is emitted to the user room.
   - **Test 2 (30-Day Age Limit Guard):** Call the route on a conversation whose latest inbound message was created 35 days ago. Assert:
     - HTTP 200 response.
     - Meta HTTP client is **not** called.
     - Local database unread count is reset to 0.
     - No unhandled exceptions or error logs generated.
   - **Test 3 (Authorization & Tenant Isolation):** Attempt to call the route on a conversation belonging to a different tenant. Assert HTTP 404/403 and verify no database or Meta calls occur.
   - **Test 4 (No Inbound Messages):** Call the route on a conversation containing only outbound messages. Assert HTTP 200, verify local unread count is reset, and assert that no call to Meta is made (as outbound IDs cannot be marked as read).

2. **Secondary Seam — Meta Client Dispatcher (`markWhatsAppMessageAsRead`):**
   - Verify payload construction against Meta Graph API v26.0 specification.
   - Verify error parsing: when Meta returns HTTP 400 with `error.code: 131009`, verify the client returns `{ success: false, errorCode: 131009 }` without throwing unhandled exceptions.

3. **Tertiary Seam — Monotonic Database Progression (`updateMessageStatus`):**
   - Verify that an inbound or outbound message in `read` status ignores subsequent late-arriving `delivered` status receipts.

### Prior Art in Codebase
- Typing indicators route tests (`tests/api/conversations-typing.test.ts` and `tests/meta/typing-indicator.test.ts`) providing templates for mocking Meta Graph API and testing route validation.
- Messages webhook reference tests (`tests/webhook/messages-webhook-reference.test.ts`) establishing patterns for testing monotonic status progression and webhook status receipts.

---

## Out of Scope

1. **Marking Outbound Messages as Read via API:** Meta Cloud API does not support marking outbound business messages as read via an API call. Outbound read receipts arrive strictly via Meta incoming webhooks when customers open the message.
2. **Customer-to-Business Typing Webhooks:** Meta does not send webhook notifications when a human WhatsApp user is typing.
3. **Bypassing Customer Privacy Settings:** If a customer has toggled off "Read receipts" in WhatsApp client privacy settings, Meta will never display blue checkmarks or send `read` status webhooks. The application cannot and should not attempt to circumvent Meta's privacy model.
4. **Customer Service Window Extension:** Marking messages as read does not constitute an outbound response and does not extend or reopen the 24-hour Customer Service Window.
5. **Custom Read Tick Colors:** WhatsApp client UI controls tick color (grey vs blue); businesses cannot customize the visual presentation on customer devices.

---

## Further Notes

- **Meta Graph API Version:** Meta Graph API `v26.0` (also compatible with `v20.0`–`v25.0`).
- **Cost:** Marking messages as read is 100% free of charge and does not consume conversation credits or tier quotas.
- **Idempotency:** Calling the API repeatedly with the same message ID is completely safe and returns `{"success": true}`.
- **Cascading Principle:** Always mark the *latest* inbound message in a conversation to automatically catch up all earlier unread messages in that thread.
