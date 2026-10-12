# 01: Core Outbound Media Upload & Dispatch Engine (Images & Documents Slice)

**What to build:** Enable agents and automated systems to upload and dispatch outbound images (JPEG, PNG up to 5 MB) and documents (PDF, Word, Excel, PowerPoint, Text up to 100 MB) to WhatsApp contacts via Meta Cloud API v26.0. Files are validated against Meta size thresholds, staged in persistent portal media storage, uploaded to Meta Media API (`POST /v26.0/{phone-number-id}/media`) to obtain a 30-day `media_id`, dispatched to `POST /v26.0/{phone-number-id}/messages` with optional captions (max 1024 chars) and custom document filenames, recorded in PostgreSQL, and emitted via real-time WebSocket events.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Implement `uploadBinaryToMetaMedia` in `lib/meta/whatsapp-messaging.ts` with multipart form data, strict MIME validation, and normalized error responses.
- [x] Enhance `sendWhatsAppMediaMessage` to enforce Meta v26.0 parameter rules: captions for images and documents (capped at 1,024 characters), `filename` for documents, and contextual replies (`context.message_id`).
- [x] Create API route `POST /api/whatsapp/messages/media/upload` accepting multipart file upload, validating file size and MIME against Meta boundaries, staging in `lib/media-storage.ts`, uploading to Meta, and returning `{ mediaId, localUrl, filename, mimeType, fileSize }`.
- [x] Enhance `POST /api/messages/send` or media dispatch route to support media dispatches with database persistence and real-time WebSocket emission to active conversations.
- [x] Add unit tests in `tests/meta/media-messaging.test.ts` verifying outbound payloads, size limit enforcement, caption formatting, document filename inclusion, and Meta error code handling (`131051`, `131053`, `131054`).
