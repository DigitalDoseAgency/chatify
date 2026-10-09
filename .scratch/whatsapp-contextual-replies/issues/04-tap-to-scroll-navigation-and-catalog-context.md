# 04: Interactive Tap-to-Scroll Quote Navigation & Catalog Product Context

**What to build:** Clicking on any quoted card in the chat window smoothly scrolls the viewport to the original message and triggers a 2-second visual pulse ring around the target card. In addition, when customers inquire about a catalog product, `context.referred_product` (`catalog_id`, `product_retailer_id`) is captured and rendered inside the quote card with a catalog product badge.

**Blocked by:** 03: Outbound Media & Interactive Contextual Replies with Meta Rule Guards

**Status:** resolved

- [x] Each message bubble has a stable DOM ID (`msg-${message.id}` and `msg-${message.metaMessageId}`).
- [x] Clicking a quote card triggers smooth scrolling to the target message in `MessageList`.
- [x] The target message card pulses with a highlight ring (emerald border glow) for 2 seconds upon scroll.
- [x] If target message is not in the currently loaded window, user receives a gentle fallback.
- [x] Inbound webhooks with `context.referred_product` store `catalogId` and `productRetailerId` in the snapshot.
- [x] Quote cards render a catalog product badge when `referredProduct` is present.
