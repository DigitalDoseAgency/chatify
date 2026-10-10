# 03: Chat Bubble URL Linkification & Native WhatsApp Web Preview Cards

**What to build:** Auto-linkify all URLs within chat message text and render a WhatsApp Web-styled Link Preview Card for the first URL in both outbound and inbound messages. If metadata is loading or unavailable, display smooth loading skeletons or gracefully collapse to clean clickable anchor tags.

**Blocked by:** 02: Secure Open Graph Metadata Scraper & SSRF Protection API

**Status:** ready-for-agent

- [x] Create `components/inbox/LinkPreviewCard.tsx` matching WhatsApp Web's exact design language (image banner/thumbnail, domain pill with favicon, bold title, truncated snippet, and external link icon).
- [x] Add loading skeleton animation to `LinkPreviewCard` while fetching metadata.
- [x] Add graceful fallback: silently collapse card if the target website has no OG tags or errors, leaving the plain link intact.
- [x] Update `components/inbox/MessageBubble.tsx` to linkify URLs in text bodies with `target="_blank" rel="noopener noreferrer"`.
- [x] Render `LinkPreviewCard` for the first URL detected in both outbound and inbound text messages.
- [x] Verify that tapping on links opens in a new tab without triggering bubble click events.

