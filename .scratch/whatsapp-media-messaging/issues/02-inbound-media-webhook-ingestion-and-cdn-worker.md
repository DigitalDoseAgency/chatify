# 02: Inbound Media Webhook Ingestion & Resilient Lookaside CDN Download Worker

**What to build:** Ingest incoming WhatsApp customer attachments (images, audio, video, documents, and stickers) delivered via Meta Webhooks (`POST /api/whatsapp/webhook`). Acknowledge Meta immediately with HTTP 200, insert an initial message record, and trigger an asynchronous background worker that queries Meta Graph API (`GET /v26.0/{media-id}`) and streams the file binary from Meta's Lookaside CDN before the 5-minute CDN expiration. Enforce the required `Authorization: Bearer <TOKEN>` header and non-empty `User-Agent` header, persist the binary to local media storage, update the message record with the permanent URL, and process status receipts including the `played` receipt for voice notes.

**Blocked by:** 01: Core Outbound Media Upload & Dispatch Engine (Images & Documents Slice)

**Status:** resolved

- [x] Update `downloadMetaMedia` in `lib/meta/whatsapp-messaging.ts` to supply a valid `User-Agent` header (`whatsapp-portal/1.0`) alongside the Bearer token to prevent Lookaside CDN 403 Forbidden / 500 errors.
- [x] Ensure inbound webhook handler in `app/api/whatsapp/webhook/route.ts` correctly extracts `media_id`, MIME type, `filename`, `caption`, and metadata across all media types (`image`, `audio`, `video`, `document`, `sticker`).
- [x] Ensure background worker downloads binary, writes to disk using correct file extensions, and updates message records in database with final `mediaUrl`.
- [x] Handle delivery status receipts for `played` in status webhooks, updating message status in database and emitting status updates over WebSocket.
- [x] Add unit tests in `tests/webhook/media-webhook.test.ts` verifying webhook media extraction, Lookaside CDN download execution, and receipt handling.
