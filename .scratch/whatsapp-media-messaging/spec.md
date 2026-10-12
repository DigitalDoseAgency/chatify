# Spec: WhatsApp Media Messaging (Cloud API v26.0)

Status: resolved

---

## Problem Statement

Support agents, sales specialists, and automated conversational assistants currently lack a comprehensive, unified media messaging workflow when communicating with WhatsApp customers.

From the user's perspective:
1. **Inability to Send Rich Visuals and Documents in Live Chat:** When customers ask for product catalogs, invoices, contracts, proof of service, or setup videos, agents cannot easily upload and send images, documents, audio recordings, or videos directly through the chat composer.
2. **Missing Captions and Custom Filenames:** When sending business documents (such as invoices or proposals), files lack descriptive filenames and context captions, appearing as anonymous attachments on customer devices.
3. **Voice Note Delivery Failures and Formatting Mismatches:** Agents attempting to communicate via voice messages encounter delivery rejections or generic audio attachment badges instead of native WhatsApp voice notes with waveforms and playback receipts because container formats, sample rates, and MIME types are not strictly normalized for Meta's speech engine.
4. **Asymmetrical and Expiring Inbound Customer Media:** When customers send photos, PDF receipts, or voice recordings to the business, media links provided by Meta webhooks expire on Meta's Content Delivery Network (within 5 minutes for temporary URLs and 7 days for media IDs). If not downloaded immediately into portal storage, agents are permanently locked out of viewing customer-provided assets.
5. **Opaque Upload and Format Rejection Errors:** When an agent attempts to send an unsupported file type, an oversized video, or a CMYK image, the platform offers vague error states rather than clear actionable feedback explaining Meta's platform constraints.

---

## Solution

Implement an end-to-end **WhatsApp Media Messaging** system for WhatsApp Business Platform (Cloud API v26.0) that handles all five official Meta media types (`image`, `audio`, `video`, `document`, and `sticker`).

The solution delivers:
1. **Unified Outbound Media Pipeline:**
   - Support for both direct Meta Media uploads (`POST /v26.0/{phone-number-id}/media`) generating reusable 30-day Media IDs, and public hosted link dispatches (`link`).
   - Strict client-side and server-side validation against Meta's file size boundaries (5 MB for images, 16 MB for video/audio, 100 MB for documents, 100 KB/500 KB for static/animated stickers) and allowed MIME types.
   - Optional caption support (up to 1,024 characters) for images, videos, and documents.
   - Custom display `filename` support for documents.
   - Native Push-To-Talk (PTT) voice note handling (`voice: true`) with automated audio transcoding to mono Opus OGG at 48 kHz.
   - Contextual quote-reply support (`context.message_id`) when dispatching media in direct response to a customer inquiry.

2. **Resilient Inbound Media Pipeline & Persistent Storage:**
   - Webhook processor capturing inbound customer attachments across all five media types.
   - Immediate asynchronous background retrieval: queries Meta Graph API (`GET /v26.0/{media-id}`) for temporary Lookaside CDN URLs and streams the raw binary using required authorization and User-Agent headers before the 5-minute CDN expiration.
   - Staging binaries into portal persistent storage and updating message records with permanent local URLs, checksums, and file metadata.

3. **Modern Chat Composer & Media Rendering UI:**
   - Attachment picker supporting Images, Documents, Videos, Audio/Voice Notes, and Stickers with drag-and-drop support.
   - Instant client preview with progress indicator and optional caption composer.
   - Dedicated chat bubble renderers: responsive image lightbox, inline HTML5 video player, inline audio player with playback speed and waveform representation, document card with filename and file size badges, and sticker display.
   - Real-time delivery and playback receipts, including the official Meta `played` receipt for voice messages.

---

## User Stories

### Support & Sales Agent User Stories

1. As a support agent, I want to attach and send JPEG and PNG images from the chat composer, so that I can provide visual guides and product photos to customers.
2. As a support agent, I want to add a text caption (up to 1,024 characters) to images I send, so that the customer understands the context of the photo in the same message bubble.
3. As a support agent, I want to upload and send PDF documents to customers, so that I can deliver invoices, quotes, and user manuals directly on WhatsApp.
4. As a support agent, I want to specify a clean, descriptive filename when sending a document, so that the customer sees a professional filename (e.g. `Invoice_9821.pdf`) on their phone instead of a random hash.
5. As a support agent, I want to send MP4 videos up to 16 MB, so that I can share short video tutorials and product demonstrations.
6. As a support agent, I want to record or upload voice notes that play as native WhatsApp voice messages with a waveform, so that audio messages feel personal and convenient for the customer.
7. As a support agent, I want to see a "played" status badge when a customer listens to my voice message, so that I know they have heard my explanation.
8. As a support agent, I want to send static and animated WebP stickers, so that I can make customer conversations friendly and engaging.
9. As a support agent, I want to quote-reply to a customer's specific question when sending a media file, so that the customer knows exactly which question the file addresses.
10. As a support agent, I want to drag and drop files directly onto the chat window, so that I can quickly dispatch files without navigating file dialogs.
11. As a support agent, I want to see a live upload progress indicator while a file is uploading, so that I know the transfer is actively underway.
12. As a support agent, I want to cancel an upload before it is dispatched, so that I can correct accidental selections.
13. As a support agent, I want to see immediate validation feedback if a file exceeds Meta's size limit (e.g. >5 MB for images or >16 MB for video), so that I can compress or choose another file before wasting bandwidth.
14. As a support agent, I want to see clear error explanations if Meta rejects a media dispatch (e.g. unsupported video codec or unreachable link), so that I can diagnose and resolve the issue immediately.
15. As a support agent, I want to view images sent by customers in an interactive full-size lightbox, so that I can inspect high-resolution customer photos and proof-of-payment receipts.
16. As a support agent, I want to play audio and voice notes sent by customers directly inside the inbox with playback controls and speed adjustments (1x, 1.5x, 2x), so that I can listen to customer questions efficiently.
17. As a support agent, I want to download customer-provided PDF and Office documents directly from the chat bubble, so that I can review contracts and forms on my computer.
18. As a support agent, I want to see animated stickers play smoothly in the chat thread, so that the conversation feels lively and consistent with the mobile WhatsApp experience.
19. As a support agent, I want inbound customer media to remain accessible weeks after it was sent, so that I can review past case history without encountering broken or expired links.

### End Customer User Stories

20. As a WhatsApp customer, I want to receive high-quality images and documents directly in my WhatsApp app, so that I don't have to check email or log into external portals.
21. As a WhatsApp customer, I want invoices sent by the business to have clear filenames and descriptive captions, so that I can easily find and organize them in my phone's download folder.
22. As a WhatsApp customer, I want audio messages from agents to play as native voice notes, so that I can listen to them through the ear speaker and see familiar waveforms.
23. As a WhatsApp customer, I want to send photos of broken products, receipts, and ID documents to the business, so that my support requests can be resolved faster.
24. As a WhatsApp customer, I want to send voice messages when typing is inconvenient, so that I can explain complex inquiries effortlessly.

### Business Owner & Operations User Stories

25. As a business owner, I want media uploaded by my team to be cached by Meta Media ID for 30 days, so that frequently sent assets (catalogs, price sheets) can be dispatched repeatedly without re-uploading each time.
26. As a business owner, I want the portal to automatically download and persist customer-sent media before Meta's 7-day expiration window, so that our customer records and audit trails remain intact indefinitely.
27. As a business owner, I want outbound media messages to adhere strictly to Meta Cloud API v26.0 rate limits and throughput requirements, so that our phone number quality rating remains high and free of delivery blocks.
28. As a business owner, I want all media dispatches and inbound media processing to be isolated by tenant workspace, so that customer files and sensitive documents are never accessible across organizations.

---

## Implementation Decisions

### Architectural Decisions

1. **Two-Stage Media Ingestion vs. Direct-to-Meta Dispatch:**
   - For outbound files uploaded by agents: The file is first staged in the portal's persistent storage to establish a durable local preview URL and checksum, then uploaded directly to Meta's Media API (`POST /v26.0/{phone-number-id}/media`) to obtain a reusable `media_id`.
   - The outbound message payload uses the returned `media_id` rather than a public URL whenever possible. This eliminates Meta crawler latency, avoids origin server bandwidth spikes, and prevents delivery failures caused by temporary external hosting outages.

2. **Inbound Two-Step Retrieval Worker with Strict CDN Hygiene:**
   - Inbound webhook notifications deliver a transient `media_id` without binary contents.
   - The webhook endpoint immediately responds with HTTP 200, creates the database record with a processing state, and delegates download to an asynchronous background worker.
   - The worker executes Step 1 (`GET /v26.0/{media-id}`) to fetch the temporary Lookaside CDN URL.
   - The worker executes Step 2 (`GET {cdnUrl}`) enforcing the mandatory `Authorization: Bearer <TOKEN>` header **AND** a valid, non-empty `User-Agent` header (`whatsapp-portal/1.0`). Omitting the User-Agent header triggers Meta CDN 403 Forbidden errors.
   - Binary is streamed to persistent local storage, and the database record is updated with the permanent URL.

3. **Strict Normalization for PTT Voice Messages:**
   - Meta requires native voice messages (`"voice": true`) to use single-channel (mono) Opus in an OGG container at 48,000 Hz with contiguous zero-based timestamps (`asetpts=N/SR/TB`).
   - Meta's media upload endpoint strictly expects the MIME type parameter to be `audio/ogg`. Passing `; codecs=opus` causes Meta's media preprocessor to fail with Error `131053` (`application/octet-stream` fallback). All audio uploads normalize the MIME header to `audio/ogg`.

4. **Meta Error Code Diagnostic Layer:**
   - Standardize error mapping for Meta media dispatch failures:
     - `131051`: Unsupported message type or invalid media structure.
     - `131052`: Media download failure (when dispatching via link; target URL unreachable or requires auth).
     - `131053`: Media upload or encoding failure (incorrect video/audio codecs or corrupt container).
     - `131054`: File size threshold exceeded.
     - `131057`: WhatsApp Business Account under maintenance.
   - Surface these exact diagnostic causes in human-readable alerts in the agent interface.

### Modules Built / Modified

1. **Outbound Media Dispatch Service:**
   - Encapsulates binary uploading to Meta Media endpoint (`POST /v26.0/{phone-number-id}/media`).
   - Encapsulates outbound media message dispatch (`POST /v26.0/{phone-number-id}/messages`) for images, videos, audio, documents, and stickers.
   - Handles parameter formatting: `caption` truncation to 1,024 characters, `filename` attribution for documents, `voice: true` flag for audio, and `context.message_id` for quote-replies.

2. **Inbound Webhook Media Download Worker:**
   - Listens for media messages in the webhook pipeline.
   - Manages the two-step Graph API and Lookaside CDN download pipeline.
   - Handles retries with exponential backoff if Meta CDN requests temporarily fail or rate limit.

3. **Chat Media Upload API Route:**
   - Receives multipart form data from the client composer.
   - Performs client authentication, tenant validation, MIME type verification, and file size boundary checks.
   - Stages file in persistent media storage and uploads to Meta, returning `{ mediaId, localUrl, filename, mimeType, fileSize }`.

4. **Live Chat Composer Media Picker Component:**
   - Renders a paperclip attachment button with a menu for:
     - Photos & Videos (`image/jpeg`, `image/png`, `video/mp4`)
     - Documents (`application/pdf`, `.doc`, `.docx`, `.xls`, `.xlsx`, `.txt`)
     - Audio / Voice Notes (`audio/ogg`, `audio/mp3`, `audio/aac`)
     - Stickers (`image/webp`)
   - Provides drag-and-drop file target over the chat panel.
   - Renders a floating staging card with a thumbnail preview, file size badge, remove button (`✕`), and an optional caption input field.

5. **Chat Message Bubble Media Renderers:**
   - **Image Bubble:** Responsive image thumbnail with rounded borders, lightbox click handler, and caption text underneath.
   - **Video Bubble:** Inline HTML5 video player with play/pause, time scrubber, volume, and caption text.
   - **Audio / Voice Note Bubble:** Native waveform or custom audio player with playback toggle, current time/duration, 1x/1.5x/2x speed controls, and a microphone badge for voice notes.
   - **Document Bubble:** File type icon (PDF, DOC, XLS, TXT), truncated filename, formatted byte size, download button, and caption text.
   - **Sticker Bubble:** Frameless WebP image rendering with transparent background.

### Schema & Data Model Decisions

The messages table stores:
- `type`: Extended enum / string supporting `"text"`, `"image"`, `"video"`, `"audio"`, `"document"`, `"sticker"`, `"interactive"`, `"template"`, `"reaction"`.
- `mediaUrl`: Permanent path or URL to the stored media asset.
- `mediaMimeType`: Exact MIME type of the file (e.g. `image/jpeg`, `application/pdf`, `audio/ogg`).
- `metaMediaId`: Meta's 15–16 digit media identifier for reference, re-use, and audit logging.
- `caption`: Optional text caption attached to the media (up to 1,024 characters).
- `filename`: Original or user-defined filename for document attachments.
- `metadata`: JSON object capturing extended properties (e.g. `{ isVoice: true, fileSize: 245100, sha256: "...", isAnimated: false }`).
- `status`: Standard delivery status supporting `"pending"`, `"sent"`, `"delivered"`, `"read"`, `"played"`, and `"failed"`.

---

## Testing Decisions

### What Makes a Good Test

Tests must verify **external behavior and observable contracts**, never private internal implementation details. Good tests verify:
1. That invoking the outbound media dispatch function produces the exact JSON request body, HTTP headers, and URL endpoints required by Meta Cloud API v26.0 specifications.
2. That files exceeding Meta's size limits or using disallowed MIME types fail synchronously with descriptive error reasons before network calls are dispatched.
3. That voice notes correctly normalize MIME types and inject `"voice": true` and appropriate container settings.
4. That documents accurately include `filename` and `caption` properties.
5. That contextual reply IDs (`context.message_id`) are preserved across all media types when quoting a previous message.
6. That the inbound media worker successfully extracts media IDs from simulated webhook payloads, contacts the Graph API endpoint, and streams binary data using the mandatory Bearer and User-Agent headers.

### Modules to Test

1. **Outbound Media Messaging Suite (`tests/meta/media-messaging.test.ts`):**
   - Dispatches each media type (`image`, `video`, `audio`, `document`, `sticker`) and asserts on the mocked fetch payload.
   - Tests file size boundary validation (rejecting >5 MB images, >16 MB videos, >100 MB documents).
   - Tests MIME type normalization (stripping `; codecs=opus` from `audio/ogg` uploads).
   - Tests error handling and diagnostic mapping for Meta error codes (`131051`, `131052`, `131053`, `131054`).
2. **Inbound Webhook Media Extraction Suite (`tests/webhook/media-webhook.test.ts`):**
   - Ingests mock Meta webhooks for inbound images, audio voice notes, documents, and stickers.
   - Asserts that media IDs, MIME types, filenames, and captions are correctly extracted and persisted.
   - Asserts that the two-step Lookaside CDN download is triggered with required authorization and User-Agent headers.
   - Asserts that receipt updates (including the `played` status for voice notes) correctly update message statuses.

### Prior Art in the Codebase

- `tests/meta/link-preview.test.ts`: Demonstrates mocking `globalThis.fetch` to inspect outbound message payloads and verify Meta Graph API compliance.
- `tests/meta/mark-as-read.test.ts`: Demonstrates asserting on header structures and payload shapes for Meta Cloud API actions.
- `tests/webhook/messages-webhook-reference.test.ts`: Demonstrates processing mock incoming Meta webhook events and verifying persistence and state updates.

---

## Out of Scope

1. **Real-time Live Audio/Video Calls:** WhatsApp Cloud API does not support real-time WebRTC calling; this spec covers recorded and uploaded media assets only.
2. **Multi-Image Album Bubbles:** Meta Cloud API delivers multiple images as separate individual message events. Creating multi-image composite albums within a single message is not supported by Meta's API.
3. **In-Portal Sticker Creation Studio:** Dynamic generation or rasterization of WebP stickers inside the portal is out of scope; agents select pre-existing WebP files.
4. **Automated AI Voice Transcription / Audio Speech-to-Text:** Converting inbound voice notes to text transcriptions is reserved for a future AI assistant feature.
5. **Video Transcoding Engine:** Converting non-H.264 video formats on the server is out of scope; videos must be uploaded in compatible MP4/3GP containers with H.264 + AAC codecs.

---

## Further Notes

- **Graph API Version:** Strictly targets Meta Graph API `v26.0`.
- **CDN Expiration Safeguard:** Meta Lookaside CDN URLs expire in **5 minutes**. System workers must never store or expose Lookaside URLs directly in client-facing HTML; raw binaries must be cached immediately to portal storage.
- **Webhook Expiration Safeguard:** Customer media IDs in webhooks expire after **7 days**. All media download tasks must be queued and processed promptly to ensure historical conversation records remain complete.
