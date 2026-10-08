# 04: Inbound Two-Step Media Download Pipeline

**What to build:**
Implement the automated two-step download pipeline for incoming media files delivered via Meta's webhook. When a customer sends an image, voice note/audio recording, video, or PDF document, extract the Meta `media.id`, query Meta Graph API `GET /{MEDIA_ID}` with Bearer authentication to retrieve the temporary CDN download URL, stream the binary file using the application's media storage utility (`lib/media-storage.ts`), and save the permanent storage URL in the message record. Render the media asset directly inside the live chat interface so agents can view photos, listen to voice recordings, and open documents.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Inbound webhook detects media payloads (`image`, `audio`, `video`, `document`).
- [x] Successfully calls Meta Graph API `GET /{MEDIA_ID}` to acquire the temporary CDN URL.
- [x] Streams the binary payload with `Authorization: Bearer <ACCESS_TOKEN>` from Meta CDN and saves to persistent storage.
- [x] Saves the message with `mediaUrl` and `mediaMimeType` in the database.
- [x] If media download encounters an error, gracefully fall back to storing the placeholder text and metadata without dropping the webhook message.
- [x] Live chat UI displays rendered media: thumbnail images with lightboxes, inline audio player for voice notes, and clickable download links for PDFs.
