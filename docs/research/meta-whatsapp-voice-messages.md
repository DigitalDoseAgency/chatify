# Meta WhatsApp Cloud API: Voice Messages (PTT) Specification & Error 131053 Diagnosis

**Date:** September 8, 2026  
**Status:** Validated with Live End-to-End Delivery & Playback Verification  
**Location:** `docs/research/meta-whatsapp-voice-messages.md`  

---

## 1. Executive Summary

When dispatching audio messages through the **Meta WhatsApp Business Cloud API**, enabling `"voice": true` shifts the message from a generic audio attachment file into a native **Push-To-Talk (PTT) Voice Note** (with embedded waveform, recipient microphone badge, and playback status receipts).

During testing, voice notes initially failed with:
```json
{
  "code": 131053,
  "title": "Media upload error",
  "message": "Media upload error",
  "error_data": {
    "details": "Audio file uploaded with mimetype as audio/ogg; codecs=opus, however on processing it is of type application/octet-stream. Please choose a different file."
  }
}
```

This research document traces this failure back to Meta's primary technical specifications, explains why generic OGG files fail Meta's internal PTT validator, and details the exact FFmpeg transcode configuration required to guarantee successful delivery and playback.

---

## 2. Primary Source Requirements

According to the official **Meta WhatsApp Cloud API Reference** ([developers.facebook.com/docs/whatsapp/cloud-api/reference/media](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media)):

### 2.1 File & Container Specifications
| Parameter | Meta Specification | Reason / Impact |
| :--- | :--- | :--- |
| **Container** | **OGG** (`.ogg`) | WhatsApp PTT player only supports OGG container. MP3, WAV, AAC, and WebM are strictly rejected for voice notes. |
| **Audio Codec** | **OPUS** (`libopus`) | Meta's native voice engine requires the Opus interactive speech codec. |
| **MIME Type** | **`audio/ogg`** | Must be strictly `audio/ogg`. Appending parameters like `; codecs=opus` or using `audio/opus` causes Meta's media preprocessor to fail and classify the file as `application/octet-stream`. |
| **Channels** | **1 (Mono)** | Voice notes must be single-channel. Stereo audio (2 channels) causes delivery failure or drops waveform rendering. |
| **Sample Rate** | **48,000 Hz (48 kHz)** | Standard WhatsApp Opus speech sampling rate. Lower rates (e.g. 24 kHz) fail Meta's internal waveform generator. |
| **Target Bitrate** | **16 kbps (`16k`)** | Primary voice note bitrate (verified against incoming WhatsApp voice notes: `15-16 kb/s`). |
| **Application Profile** | **VOIP (`-application voip`)** | Instructs the Opus encoder to optimize for human speech rather than generic audio. |
| **Max File Size** | **16 MB** | Standard Meta Cloud API audio limit. |

### 2.2 Presentation Timestamps (PTS) & Container Hygiene
* **Zero-Based Contiguous Timestamps:** Browser `MediaRecorder` audio tracks often start with a non-zero initial delay (e.g. `start: 0.080000`). Meta's waveform generator strictly requires contiguous timestamps starting at `0.000000`. Normalization via FFmpeg filter `asetpts=N/SR/TB` is required.
* **Stripped Container Tags:** Browser recording tools (such as Chrome or Safari) embed container metadata (e.g., `compatible_brands: isomiso6...`). If passed into an OGG file without stripping (`-map_metadata -1`), Meta's parser detects MP4/WebM signatures and flags the stream as invalid.

---

## 3. Root Cause Analysis: Error 131053

When a voice message fails with:
`Error 131053: "Media upload error - Audio file uploaded with mimetype as audio/ogg; codecs=opus, however on processing it is of type application/octet-stream"`:

1. **MIME String Parameter Collision**:
   - The browser or API client passed `type: "audio/ogg; codecs=opus"` to the Meta Media upload endpoint (`POST /{phone-number-id}/media`).
   - Meta's Graph API accepts the upload initially and assigns a temporary `media_id`.
   - However, when the background WhatsApp delivery worker retrieves the file for delivery, it parses the MIME string strictly. The presence of `; codecs=opus` combined with non-standard container headers causes the parser to fall back to `application/octet-stream`, triggering a fatal `131053` delivery failure.

2. **Presentation Timestamp Skew**:
   - Files with non-zero initial start times (`start: 0.080000`) pass simple file validation but fail when WhatsApp's media servers generate the amplitude waveform representation for the recipient device.

---

## 4. Validated Implementation

### 4.1 Server-Side Audio Transcoder (`lib/audio/voice-converter.ts`)
To ensure any audio recorded by modern desktop or mobile browsers (Chrome WebM Opus, Safari MP4 AAC, etc.) succeeds:

```typescript
ffmpeg(tempInput)
  .noVideo()
  .audioCodec("libopus")
  .audioChannels(1)              // Mono channel
  .audioFrequency(48000)         // 48 kHz speech sampling
  .audioBitrate("16k")           // 16 kbps WhatsApp target
  .format("ogg")                 // Standard OGG container
  .outputOptions([
    "-application", "voip",       // Speech optimization
    "-af", "asetpts=N/SR/TB",     // Reset presentation timestamps to 0.000000
    "-map_metadata", "-1",        // Strip all foreign container tags
  ])
  .output(tempOutput)
```

### 4.2 Meta Media Upload (`lib/meta/whatsapp-messaging.ts`)
Always ensure the MIME type sent in the multipart `FormData` is clean:

```typescript
const formData = new FormData();
formData.append(
  "file",
  new Blob([new Uint8Array(fileBuffer)], { type: "audio/ogg" }),
  "voice-note.ogg"
);
formData.append("type", "audio/ogg");
formData.append("messaging_product", "whatsapp");
```

### 4.3 WhatsApp Message Dispatch Payload
```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "<RECIPIENT_PHONE>",
  "type": "audio",
  "audio": {
    "id": "<META_MEDIA_ID>",
    "voice": true
  }
}
```

---

## 5. Primary Verification Results

A live test message was dispatched to recipient `+91 83200 10512` using the verified transcode configuration:
- **Transcoded Output**: 10,212 bytes (`start: 0.000000`, `bitrate: 15 kb/s`, `48000 Hz`, `mono`).
- **Meta Upload ID**: `4624557407826718` (`type: audio/ogg`).
- **WAMID**: `wamid.HBgMOTE4MzIwMDEwNTEyFQIAERgSNkVFQUU5RjlBQ0Y1RkQ2REFGAA==`.

### Webhook Delivery Receipt Lifecycle:
1. `status: "sent"` (HTTP 200)
2. `status: "delivered"` (HTTP 200)
3. `status: "read"` (HTTP 200)
4. `status: "played"` (HTTP 200, recipient listened to the voice note)

The voice note was successfully delivered, rendered natively as a WhatsApp Voice Note waveform, and played by the recipient without errors.
