# 01: Inbound Quoted Message Ingestion & Quote Bubble Display

**What to build:** When a customer quotes a previous message on WhatsApp and sends a reply, the portal webhook captures the parent context, resolves the original message snippet and sender, and stores it as a quote snapshot. The incoming message bubble in the inbox renders the native WhatsApp-style quote preview with the sender title, truncated preview, and media thumbnail.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Inbound webhook extracts `messages[].context` (`id`, `from`, `forwarded`, `frequently_forwarded`, `referred_product`).
- [x] Original message is queried by Meta Message ID (`context.id`) to snapshot the sender name, message type, and content snippet.
- [x] If original message is not in the database, a fallback snapshot is created using `context.from`.
- [x] Quoted context is stored in `metadata.replyTo` and emitted via Socket.IO `message:new` and Redis pub-sub.
- [x] Message bubble component renders a styled quote card above the message text with vertical accent bar, author name, and snippet.
- [x] Forwarding badges ("Forwarded" / "Frequently Forwarded") are rendered when present.
