# 04: Automated Bot Flow & AI Assistant Inbound Message Read Acknowledgment

**What to build:** An automated mark-as-read hook within the inbound customer message routing pipeline (`lib/flows/flow-router.ts`). When an automated chatbot flow or AI assistant takes over and processes an inbound message, the system automatically acknowledges receipt on Meta Cloud API, providing immediate blue checkmarks to the customer. This ensures automated workflows feel responsive and natural without waiting for a human agent to open the inbox.

**Blocked by:** 02: Conversation Read Route 30-Day Guard & Database Status Cascade

**Status:** resolved

- [x] In `lib/flows/flow-router.ts`, add an asynchronous, non-blocking hook to trigger `markWhatsAppMessageAsRead` for the incoming `wamid` when a flow session starts or when an AI agent handles the message (if not already handled by a typing indicator).
- [x] Ensure the mark-as-read execution does not block flow evaluation, database operations, or reply generation.
- [x] Add unit tests in `tests/flows/flow-read-acknowledgment.test.ts` verifying that automated routing triggers mark-as-read for customer messages.
