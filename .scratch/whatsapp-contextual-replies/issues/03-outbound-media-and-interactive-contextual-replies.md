# 03: Outbound Media & Interactive Contextual Replies with Meta Rule Guards

**What to build:** Agents can send quoted replies when sending media (images, voice notes/PTT audio, videos, documents) and interactive button menus. Fixes metadata composition so media duration and interactive data coexist with `replyTo`. Adds platform guards preventing invalid quote attempts on templates and reactions, and handles expired/deleted quote targets gracefully.

**Blocked by:** 02: Outbound Free-Form Text Contextual Reply from Portal Inbox

**Status:** resolved

- [x] Outbound media dispatch (`sendWhatsAppMediaMessage`) attaches `context: { message_id: replyToMessageId }` when quoting.
- [x] Outbound interactive dispatch (`sendWhatsAppInteractiveMessage`) attaches `context: { message_id: replyToMessageId }` when quoting.
- [x] Database metadata composition preserves `replyTo` alongside `duration`, `voice: true`, `interactive`, and `location` without ternary drop bugs.
- [x] Quoting is explicitly excluded and rejected for WhatsApp Templates and emoji reactions.
- [x] 24-hour customer service window error (131047) is surfaced cleanly to the agent with advice to send a template.
- [x] If the quoted message is older than 30 days or was deleted, Meta's silent fallback is supported without throwing API errors.
