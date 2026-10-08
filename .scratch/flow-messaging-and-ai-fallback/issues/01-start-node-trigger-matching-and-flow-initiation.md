# 01: Start Node Trigger Matching and Flow Initiation

**What to build:**
Enable inbound customer messages received via the Meta WhatsApp Cloud API webhook to trigger published flows. When a customer sends a message matching one of the trigger keywords/phrases configured on a published flow's Start Node (e.g. "hi", "hello", "menu"), the system creates an active flow session and immediately dispatches the flow's first executable node message (text, interactive buttons, list menu, or media) to the customer. Trigger matching is case-insensitive and tolerant of leading/trailing whitespace and punctuation.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Start node trigger matcher identifies matching active flows for a business tenant based on normalized incoming text.
- [x] Punctuation, casing, and whitespace in incoming customer messages are normalized before matching configured trigger words.
- [x] Matching an active flow creates a new `flow_sessions` record in `active` state and dispatches the initial node message via Meta Cloud API.
- [x] Outbound message is persisted in `messages` with `flowSessionId` and broadcast to live chat via Socket.IO / Redis Pub/Sub.
- [x] If no flow matches or the tenant has no active flows with triggers, matcher returns cleanly with no side effects.
