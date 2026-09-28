# 03: Automated welcome greeting on new conversation during working hours

**What to build:**
When a customer reaches out to the business on WhatsApp during operational working hours and `welcomeEnabled` is true, the system detects if this is the customer's first inbound message in the conversation (or a conversation reopening after 24 hours of inactivity). If so, it dispatches the Welcome greeting message immediately via Meta WhatsApp Cloud API, persists it to the conversation history, broadcasts it to the live agent dashboard, and allows the customer's query to proceed smoothly to Flow triggers or AI Chatbot processing.

**Blocked by:** 02-automated-off-hours-reply

**Status:** resolved

## Acceptance Criteria
- [x] During active working hours, incoming customer message checks whether `welcomeEnabled` is active in the tenant's settings.
- [x] First message in a newly created conversation triggers outbound dispatch of `welcomeMessage` via Meta Cloud API.
- [x] Reopened conversations with over 24 hours of inactivity trigger outbound dispatch of `welcomeMessage`.
- [x] Ongoing multi-message conversations do not re-trigger welcome greetings on consecutive messages.
- [x] Welcome message is persisted in `messages` table, updates conversation snippet, and emits real-time WebSocket events.
- [x] Message routing proceeds to evaluate Flow Start Node triggers and AI Chatbot fallback after sending the welcome greeting.

## Answer
Implemented working-hours Welcome greeting automation:
1. Created `shouldSendWelcomeReply(conversationId)` in `lib/live-chat/working-hours.ts` to inspect conversation history for new threads (1 message) or reopened threads (>24h since previous message) without re-greeting during ongoing active chats.
2. Integrated Welcome reply into `lib/flows/flow-router.ts`:
   - Triggers when `isWithinWorkingHours` is true and `welcomeEnabled` is active.
   - Dispatches `welcomeMessage` via `sendWhatsAppTextMessage` with tenant credentials.
   - Records outbound message with `metadata.autoReplyType = "welcome"`.
   - Broadcasts real-time events via Socket.IO and Redis Pub/Sub.
   - Proceeds seamlessly down to evaluate active Flow sessions, Start Node keywords, and AI fallback.

