# 01: Core Outbound Link Preview Dispatch & API Configuration

**What to build:** Enable dynamic and automatic link previews for outbound WhatsApp text messages across the messaging service and campaign engines. When an agent, campaign, or automated flow sends a message containing an HTTP/HTTPS URL, `"preview_url": true` is passed to Meta's Cloud API (`POST /{phoneNumberId}/messages`) by default, while supporting an explicit `previewUrl: false` override when callers wish to suppress preview card generation.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Update `sendWhatsAppTextMessage` in `lib/meta/whatsapp-messaging.ts` to accept optional `previewUrl?: boolean`, defaulting to `true` when URLs are present in the text body.
- [x] Update campaign and template fallback dispatch in `lib/meta/messages.ts` to dynamically enable `preview_url: true` when a URL is detected.
- [x] Update `POST /api/messages/send` route handler to accept `previewUrl` from the request body and forward it to `sendWhatsAppTextMessage`.
- [x] Verify that template messages, media messages, and interactive messages strictly exclude `preview_url` (adhering to Meta Graph API schemas).
- [x] Add unit tests in `tests/meta/link-preview.test.ts` verifying that outbound payloads contain `"preview_url": true` for links, `"preview_url": false` when no link or overridden, and that non-text messages omit `preview_url`.

