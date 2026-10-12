# 03: Native Audio Voice Notes (PTT) & Video Messaging (Opus Mono Transcoding & Played Receipts)

**What to build:** Provide end-to-end support for native WhatsApp voice messages (Push-To-Talk / PTT) and video messages. Ensure voice notes are normalized into mono Opus in an OGG container at 48 kHz with contiguous zero-based timestamps (`asetpts=N/SR/TB`), uploaded with strict MIME type `audio/ogg` (stripping `; codecs=opus` to prevent Meta Error `131053`), and dispatched with `"voice": true` to display waveforms and microphone badges on WhatsApp. Validate and dispatch MP4/3GP videos up to 16 MB with H.264 + AAC codecs. Render inline waveform audio players and inline HTML5 video players in the live chat.

**Blocked by:** 01: Core Outbound Media Upload & Dispatch Engine (Images & Documents Slice), 02: Inbound Media Webhook Ingestion & Resilient Lookaside CDN Download Worker

**Status:** resolved

- [x] Ensure audio uploads normalize MIME headers to `audio/ogg` without codec strings before posting to `POST /v26.0/{phone-number-id}/media`.
- [x] Enforce video constraints: reject videos exceeding 16 MB or non-MP4/3GP containers.
- [x] Update voice note message dispatch to pass `"voice": true` under the `audio` object when `voice` flag is set.
- [x] Implement inline waveform audio player and inline HTML5 video player components for conversation message bubbles.
- [x] Add unit tests in `tests/meta/audio-video-messaging.test.ts` verifying voice note normalization, `"voice": true` payload inclusion, video size validation, and error code handling.
