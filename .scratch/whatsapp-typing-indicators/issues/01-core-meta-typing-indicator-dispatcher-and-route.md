# 01: Core Meta Typing Indicator Dispatcher & Conversation Route

**What to build:** An end-to-end verifiable server capability to trigger WhatsApp typing indicators. Exposes `POST /api/conversations/[id]/typing`. When invoked with an authenticated tenant session, it verifies the active 24-hour Customer Service Window, fetches the conversation's latest inbound customer `metaMessageId` (`wamid`), dispatches the official payload to Meta Cloud API (`POST /{phoneNumberId}/messages` with `"status": "read"` and `"typing_indicator": { "type": "text" }`), and returns `{ success: true }`.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Implement `sendWhatsAppTypingIndicator` in `lib/meta/whatsapp-messaging.ts` calling Meta Cloud API `POST /{phoneNumberId}/messages` with `messaging_product: "whatsapp"`, `status: "read"`, `message_id`, and `typing_indicator: { type: "text" }`.
- [x] Create API route `POST /api/conversations/[id]/typing` with authentication and tenant isolation.
- [x] Verify that the conversation's 24-hour customer service window is active (`isCustomerServiceWindowActive`).
- [x] Retrieve the latest customer inbound message `metaMessageId` (`wamid`) using `getLastInboundMessage`.
- [x] Load tenant Meta credentials (`phoneNumberId`, `accessToken`) from `getBusinessCredentialsByUserId`.
- [x] Dispatch to Meta and return JSON result with `{ success: true }` on 200 OK.
- [x] Add unit / integration tests covering success path, expired window (400), missing inbound message (400), and unauthorized (401).

