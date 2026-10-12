# 04: Live Chat Composer Media Picker & Interactive Bubble Renderers (Drag-and-Drop, Lightbox & Stickers)

**What to build:** Deliver a seamless live chat agent experience for sending and viewing WhatsApp media assets. Add an attachment picker button to the chat composer with options for Photos, Documents, Audio/Voice Notes, Videos, and Stickers. Include drag-and-drop file target over the chat panel, live upload progress indicator, pre-flight file validation (size limits, MIME checks), a staging card with thumbnail preview and caption input, full-screen image lightbox, and frameless WebP sticker rendering.

**Blocked by:** 01: Core Outbound Media Upload & Dispatch Engine (Images & Documents Slice), 02: Inbound Media Webhook Ingestion & Resilient Lookaside CDN Download Worker, 03: Native Audio Voice Notes (PTT) & Video Messaging (Opus Mono Transcoding & Played Receipts)

**Status:** resolved

- [x] Create attachment menu in chat composer with options for Photos/Videos, Documents, Audio/Voice Notes, and Stickers.
- [x] Add drag-and-drop support over the conversation message area with visual dropzone overlay.
- [x] Implement client-side staging card showing file preview, formatted size, cancel button (`✕`), and an optional caption input field (max 1024 chars).
- [x] Wire up upload process to `POST /api/whatsapp/messages/media/upload` and dispatch message with staged media ID/URL.
- [x] Implement full-screen image lightbox modal for inspecting high-res images and receipts.
- [x] Render frameless WebP stickers with transparent backgrounds in chat bubbles.
- [x] Support contextual quote-replying (`context.message_id`) when sending media attachments.
