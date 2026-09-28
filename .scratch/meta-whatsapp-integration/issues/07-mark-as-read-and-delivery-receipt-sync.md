# 07: WhatsApp Mark-as-Read and Real-Time Delivery Receipt Sync

**What to build:**
Synchronize two-way read and delivery receipt transparency between the WhatsApp portal and Meta's servers. When an agent opens an active customer conversation with unread messages, dispatch Meta's `status: "read"` API call using the latest inbound message's Meta ID to show blue checkmarks on the customer's phone. In the webhook processor, handle incoming `statuses` arrays (`sent`, `delivered`, `read`, `failed`), update the message status in the database with error codes where applicable, and broadcast status changes over Socket.IO to update message tick icons in the UI in real time.

**Blocked by:** 01: Outbound Dispatch Bugfix and 24-Hour Service Window Enforcement

**Status:** resolved

- [x] Opening a conversation in the live chat dashboard marks the conversation unread count as 0 and sends a Meta `status: "read"` request for the most recent inbound message.
- [x] Inbound status updates from Meta (`sent`, `delivered`, `read`) transition message records in the database.
- [x] Terminal failure statuses (`failed`) record error codes (e.g., `131026` Undeliverable, `131047` Window expired) and failure descriptions.
- [x] Socket.IO broadcasts status transitions to connected agent browser sessions.
- [x] Message bubbles render dynamic status icons (single tick for sent, double gray tick for delivered, double blue tick for read, red exclamation badge with error tooltip for failed).
