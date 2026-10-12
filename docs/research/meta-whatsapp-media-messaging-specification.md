# Meta WhatsApp Business Platform: Media Messaging Specification & Architecture Guide (Graph API v26.0)

**Document Reference:** `docs/research/meta-whatsapp-media-messaging-specification.md`  
**API Target:** Meta Graph API `v26.0`  
**Platform:** WhatsApp Business Platform (Cloud API)  
**Status:** Official Meta Developer Documentation Research & Production Blueprint  
**Primary Sources:**
- Meta Cloud API Messages Reference: [developers.facebook.com/docs/whatsapp/cloud-api/reference/messages](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages)
- Meta Cloud API Media Reference: [developers.facebook.com/docs/whatsapp/cloud-api/reference/media](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media)
- Meta Business Messaging Documentation: [developers.facebook.com/documentation/business-messaging/whatsapp](https://developers.facebook.com/documentation/business-messaging/whatsapp)
- Meta Cloud API Webhooks Components: [developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components)
- Meta Cloud API Error Codes: [developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes](https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes)
- Meta Resumable Upload API Reference: [developers.facebook.com/docs/graph-api/guides/upload](https://developers.facebook.com/docs/graph-api/guides/upload)

---

## 1. Executive Summary & Core Principles

Media messaging in the **WhatsApp Business Platform (Cloud API v26.0)** allows businesses and customers to exchange rich multi-format assets:
- **Images** (JPEG, PNG)
- **Audio Files & Voice Notes** (AAC, MP4, MP3, AMR, Opus OGG)
- **Videos** (MP4, 3GPP with H.264 + AAC)
- **Documents** (PDF, Office DOC/DOCX/XLS/XLSX/PPT/PPTX, TXT)
- **Stickers** (Static and Animated WebP)

Meta enforces strict container formats, codec restrictions, file size boundaries, and authentication handshakes. Integrating media messaging requires mastering three distinct flows:
1. **Outbound Media Sending**: Dispatched either by a pre-uploaded **Media ID (`id`)** or an external **Hosted URL (`link`)**.
2. **Media Asset Lifecycle & Management**: Uploading (`POST /{phone-number-id}/media`), retrieving asset metadata and temporary CDN URLs (`GET /{media-id}`), downloading binary content from Meta's Lookaside CDN, and asset purging (`DELETE /{media-id}`).
3. **Inbound Media Pipeline**: Receiving event notifications via real-time webhooks, extracting media identifiers, downloading binaries asynchronously before expiration, and streaming or staging them to local portal storage.

---

## 2. Meta Media Constraints & Specifications Matrix (v26.0)

Meta strictly validates every uploaded or linked file. Files that fail MIME inspection, exceed byte thresholds, or utilize unsupported audio/video codecs are rejected synchronously or fail during delivery with errors `131051`, `131052`, `131053`, or `131054`.

### 2.1 Complete Formats & Constraints Matrix

| Media Type | Supported MIME Types | Extensions | Max File Size | Captions Supported | Special Parameters / Codec Requirements |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Image** | `image/jpeg`<br>`image/png` | `.jpg`, `.jpeg`<br>`.png` | **5 MB** | Yes (max 1024 chars) | • WebP is **not** accepted as an image (use sticker).<br>• RGB color space recommended; CMYK may fail to render. |
| **Audio** | `audio/aac`<br>`audio/mp4`<br>`audio/mpeg`<br>`audio/amr`<br>`audio/ogg` | `.aac`<br>`.m4a`<br>`.mp3`<br>`.amr`<br>`.ogg` | **16 MB** | No | • Standard audio is presented as an attachment file card.<br>• For native **Voice Notes (PTT)**: see Section 2.2. |
| **Video** | `video/mp4`<br>`video/3gpp` | `.mp4`<br>`.3gp` | **16 MB** | Yes (max 1024 chars) | • **Video Codec**: Strictly **H.264**.<br>• **Audio Codec**: Strictly **AAC**.<br>• Single audio stream only.<br>• Animated GIFs must be transcoded to MP4. |
| **Document** | `application/pdf`<br>`text/plain`<br>`application/msword`<br>`application/vnd.openxmlformats-officedocument.wordprocessingml.document`<br>`application/vnd.ms-excel`<br>`application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`<br>`application/vnd.ms-powerpoint`<br>`application/vnd.openxmlformats-officedocument.presentationml.presentation` | `.pdf`<br>`.txt`<br>`.doc`<br>`.docx`<br>`.xls`<br>`.xlsx`<br>`.ppt`<br>`.pptx` | **100 MB** | Yes (max 1024 chars) | • Supports optional `filename` property.<br>• Displayed on WhatsApp client with file extension icon and size badge. |
| **Sticker (Static)** | `image/webp` | `.webp` | **100 KB** | No | • Exact **512 × 512 pixels** square.<br>• Transparent background recommended.<br>• 16-pixel padding margin recommended. |
| **Sticker (Animated)** | `image/webp` | `.webp` | **500 KB** | No | • Exact **512 × 512 pixels** square.<br>• Max frame duration: **8 seconds**.<br>• Min 8 fps, max 30 fps.<br>• Transparent background recommended. |

### 2.2 Voice Messages (Push-to-Talk / PTT) Special Rules

When sending voice recordings, setting `"voice": true` instructs WhatsApp to render a native waveform player, blue microphone indicator, and voice playback receipts:

| Requirement | Specification | Consequence of Non-Compliance |
| :--- | :--- | :--- |
| **Container** | **OGG** (`.ogg`) | MP3, WAV, AAC, and WebM fail PTT rendering. |
| **Codec** | **OPUS** (`libopus`) | Non-Opus streams trigger delivery failure. |
| **MIME Parameter** | Strictly **`audio/ogg`** | Appending `; codecs=opus` causes Meta's media worker to fail with Error `131053` (`application/octet-stream` fallback). |
| **Channels** | **1 (Mono)** | Stereo audio causes waveform generation failure. |
| **Sampling Rate** | **48,000 Hz (48 kHz)** | Lower sample rates fail Meta's internal waveform preprocessor. |
| **Bitrate** | **16 kbps (`16k`)** | Exceeding standard speech bitrate wastes bandwidth; 16 kbps is native WhatsApp voice note standard. |
| **Timestamps (PTS)** | Zero-based contiguous timestamps | Browser `MediaRecorder` offsets cause delivery dropouts; must normalize PTS via `asetpts=N/SR/TB`. |

---

## 3. Media Lifecycle & Expiration Timeline

Understanding asset retention and URL expiration is critical for designing caching and storage pipelines:

```
[Business uploads file via API] ───> Valid for 30 DAYS on Meta Cloud Servers
                                           │
                                           ├── Dispatched to WhatsApp recipients
                                           └── Can be re-used in multiple messages

[Customer sends file to Business] ──> Webhook contains media_id
                                           │
                                           └── media_id expires in 7 DAYS

[API calls GET /{media-id}] ───────> Returns temporary lookaside.fbsbx.com CDN URL
                                           │
                                           └── URL expires in 5 MINUTES
```

- **Business Uploaded Media ID:** Valid for **30 days**. Can be sent to hundreds of different recipients without re-uploading.
- **Inbound Customer Media ID:** Valid for **7 days**. If your backend does not query `GET /{media-id}` within 7 days, the asset is permanently unrecoverable.
- **Temporary Lookaside Download URL:** Valid for **5 minutes**. Never store this URL in your persistent database; download the raw binary immediately to local storage or an S3 bucket.

---

## 4. Meta Media Management Endpoints (Graph API v26.0)

All media management requests are authenticated using a **System User or User Access Token** with the `whatsapp_business_messaging` permission.

### 4.1 Uploading Media (`POST /v26.0/{phone-number-id}/media`)

Used to upload a local binary asset and generate a reusable Meta `media_id`.

```http
POST /v26.0/{PHONE_NUMBER_ID}/media HTTP/1.1
Host: graph.facebook.com
Authorization: Bearer <META_ACCESS_TOKEN>
Content-Type: multipart/form-data; boundary=----WebKitFormBoundaryX7d3e21
```

#### Multipart Form Fields

| Field Name | Type | Description |
| :--- | :--- | :--- |
| `file` | File / Binary | The media file binary stream with its filename. |
| `type` | String | The exact supported MIME type (e.g. `image/jpeg`, `application/pdf`, `audio/ogg`). |
| `messaging_product` | String | Must be set to `"whatsapp"`. |

#### cURL Example
```bash
curl -X POST "https://graph.facebook.com/v26.0/104928372615482/media" \
  -H "Authorization: Bearer EAAG..." \
  -F "messaging_product=whatsapp" \
  -F "type=image/jpeg" \
  -F "file=@/var/data/uploads/invoice.jpg;type=image/jpeg"
```

#### Success Response (HTTP 200)
```json
{
  "id": "1948201948201948"
}
```

---

### 4.2 Retrieving Media URL (`GET /v26.0/{media-id}`)

Used to query Meta Graph API for metadata and the temporary Lookaside CDN download URL.

```http
GET /v26.0/{MEDIA_ID} HTTP/1.1
Host: graph.facebook.com
Authorization: Bearer <META_ACCESS_TOKEN>
```

*(Optional query parameter: `?phone_number_id={PHONE_NUMBER_ID}` to verify the media belongs to that phone number).*

#### Success Response (HTTP 200)
```json
{
  "messaging_product": "whatsapp",
  "url": "https://lookaside.fbsbx.com/whatsapp_business/attachments/?mid=1948201948201948&ext=1728912000&hash=AbCdEf...",
  "mime_type": "image/jpeg",
  "sha256": "3a525f0a3e9c8b7491d0e5f2a1b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1",
  "file_size": 245100,
  "id": "1948201948201948"
}
```

---

### 4.3 Downloading Binary from Meta Lookaside CDN

Once the temporary `url` is obtained from Step 4.2:

```http
GET /whatsapp_business/attachments/?mid=1948201948201948... HTTP/1.1
Host: lookaside.fbsbx.com
Authorization: Bearer <META_ACCESS_TOKEN>
User-Agent: whatsapp-portal/1.0
Accept: */*
```

> [!CAUTION]
> **Lookaside CDN Security & User-Agent Trap:**
> 1. Even though the URL contains a cryptographic `hash`, you **MUST** pass the `Authorization: Bearer <ACCESS_TOKEN>` header.
> 2. You **MUST** specify a valid `User-Agent` (e.g. `whatsapp-portal/1.0` or `curl/7.64.1`). If the HTTP client sends an empty or blocked User-Agent header, Meta CDN rejects the request with HTTP `403 Forbidden` or `500 Server Error`.
> 3. The URL expires after **5 minutes**. If the download is delayed, call `GET /v26.0/{media-id}` again to obtain a fresh URL.

---

### 4.4 Deleting Media (`DELETE /v26.0/{media-id}`)

Used to explicitly delete an uploaded media asset before the standard 30-day expiration.

```http
DELETE /v26.0/{MEDIA_ID}?phone_number_id={PHONE_NUMBER_ID} HTTP/1.1
Host: graph.facebook.com
Authorization: Bearer <META_ACCESS_TOKEN>
```

#### Success Response (HTTP 200)
```json
{
  "success": true
}
```

---

## 5. Outbound Media Messaging Payloads (`POST /v26.0/{phone-number-id}/messages`)

All outbound media messages share the standard transport schema:
```http
POST /v26.0/{PHONE_NUMBER_ID}/messages HTTP/1.1
Host: graph.facebook.com
Authorization: Bearer <META_ACCESS_TOKEN>
Content-Type: application/json
```

Businesses can choose between:
- **`id` (Pre-uploaded Media ID):** Fastest, most reliable, pre-scanned by Meta.
- **`link` (Publicly Hosted URL):** Convenient for assets already hosted on a CDN or cloud storage.

> [!IMPORTANT]
> **Requirements for Hosted Links (`link`):**
> 1. Must use `http://` or `https://` protocol.
> 2. Hostname must be a fully qualified domain name (FQDN); IP addresses are rejected.
> 3. Must be publicly accessible without login, basic auth, cookies, or Cloudflare challenge pages.
> 4. The origin server must return the exact matching `Content-Type` header (e.g. `image/jpeg`).

---

### 5.1 Image Message

#### A. By Media ID with Caption
```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "image",
  "image": {
    "id": "1948201948201948",
    "caption": "Here is your payment receipt for Order #84019"
  }
}
```

#### B. By Hosted Link
```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "image",
  "image": {
    "link": "https://digitaldose.agency/assets/products/spring-catalog-banner.jpg",
    "caption": "Spring Collection 2026 is now live!"
  }
}
```

---

### 5.2 Video Message

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "video",
  "video": {
    "id": "2849201948201950",
    "caption": "Quick video onboarding walkthrough (2 mins)"
  }
}
```

---

### 5.3 Audio Message & Voice Notes

#### A. Standard Audio File
```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "audio",
  "audio": {
    "id": "3849201948201962"
  }
}
```

#### B. Push-to-Talk (PTT) Voice Note (`"voice": true`)
```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "audio",
  "audio": {
    "id": "3849201948201962",
    "voice": true
  }
}
```

---

### 5.4 Document Message

Documents support both `caption` (up to 1024 characters) and `filename` (which defines the default save name on the recipient's phone).

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "document",
  "document": {
    "id": "4849201948201974",
    "filename": "DigitalDose_Q3_Financial_Statement.pdf",
    "caption": "Please review page 4 for the quarterly breakdown."
  }
}
```

---

### 5.5 Sticker Message

Stickers do **not** support captions or filenames. They must be square 512×512 WebP files.

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "sticker",
  "sticker": {
    "id": "5849201948201986"
  }
}
```

---

### 5.6 Contextual Reply with Media (Quoting a Previous Message)

To send any media message as a direct reply to an earlier customer inquiry, include the `context` object containing `message_id`:

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "image",
  "context": {
    "message_id": "wamid.HBgLMOTE4MTA0ODQ1ODQzFQIAEhggM0Y2MzQ5OTQ1NzU4NzM2RDE5N0VCM0NGNUM4NkI5QkYA"
  },
  "image": {
    "id": "1948201948201948",
    "caption": "Here is the exact diagram you asked about in your message above."
  }
}
```

---

### 5.7 Dispatching Media in Approved Message Templates

Outside the 24-hour customer service window, media can be delivered as the dynamic header of an approved WhatsApp Template:

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "918104845843",
  "type": "template",
  "template": {
    "name": "monthly_account_statement_v2",
    "language": {
      "code": "en_US"
    },
    "components": [
      {
        "type": "header",
        "parameters": [
          {
            "type": "document",
            "document": {
              "link": "https://digitaldose.agency/invoices/INV-2026-09.pdf",
              "filename": "INV-2026-09.pdf"
            }
          }
        ]
      },
      {
        "type": "body",
        "parameters": [
          { "type": "text", "text": "John Doe" },
          { "type": "text", "text": "September 2026" }
        ]
      }
    ]
  }
}
```

---

## 6. Inbound Media Webhook Architecture

When a customer sends a photo, voice note, document, video, or sticker, Meta dispatches a POST request to your configured webhook URL.

### 6.1 Webhook Payload Anatomy

The file binary is **never** included directly in the webhook payload. Meta supplies the `id`, `mime_type`, `sha256` checksum, and optional metadata:

#### Inbound Image Payload
```json
{
  "from": "918104845843",
  "id": "wamid.HBgLMOTE4MTA0ODQ1ODQzFQIAEhggNkYwNDVEOUUyQjE0QkMxQjg5RTMzNzY5M0FEQTcxODUA",
  "timestamp": "1728912450",
  "type": "image",
  "image": {
    "caption": "Is this model in stock?",
    "mime_type": "image/jpeg",
    "sha256": "3a525f0a3e9c8b7491d0e5f2a1b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b1",
    "id": "928104810294821"
  }
}
```

#### Inbound Voice Note (Audio) Payload
```json
{
  "from": "918104845843",
  "id": "wamid.HBgLMOTE4MTA0ODQ1ODQzFQIAEhggOEQ2N0EyNjEwNzI3RjJGMjc2QzA5MzYwMDY4REI1QzkA",
  "timestamp": "1728912462",
  "type": "audio",
  "audio": {
    "mime_type": "audio/ogg; codecs=opus",
    "sha256": "4b636g1b4f0d9c8502e1f6g3b2c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b2",
    "id": "827104810294819",
    "voice": true
  }
}
```

#### Inbound Document Payload
```json
{
  "from": "918104845843",
  "id": "wamid.HBgLMOTE4MTA0ODQ1ODQzFQIAEhggRjAwQTFEOTM0QzBDNDY5MjlFMzM3NjkyOEUwM0Q3ODcA",
  "timestamp": "1728912478",
  "type": "document",
  "document": {
    "caption": "Signed contract",
    "filename": "Partnership_Agreement_Final.pdf",
    "mime_type": "application/pdf",
    "sha256": "5c747h2c5g1e0d9613f2g7h4c3d5e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b3",
    "id": "726104810294817"
  }
}
```

#### Inbound Sticker Payload
```json
{
  "from": "918104845843",
  "id": "wamid.HBgLMOTE4MTA0ODQ1ODQzFQIAEhggQTkzNDM1Mjg1ODU2OEY4OTU3RjE5M0RFRTBDOEUyNzgA",
  "timestamp": "1728912495",
  "type": "sticker",
  "sticker": {
    "mime_type": "image/webp",
    "sha256": "6d858i3d6h2f1e0724g3h8i5d4e6f7a8b9c0d1e2f3a4b5c6d7e8f9a0b4",
    "id": "625104810294815",
    "animated": false
  }
}
```

---

### 6.2 Status Receipts & The "Played" Status

When media is dispatched to WhatsApp users, standard delivery receipts arrive via webhooks:
- `sent` (Accepted by Meta Cloud API)
- `delivered` (Received by customer's phone)
- `read` (Customer opened the conversation / viewed the media)
- `played` (Customer listened to an outbound audio or voice note)
- `failed` (Delivery or media processing failed)

#### Example "Played" Webhook Receipt
```json
{
  "statuses": [
    {
      "id": "wamid.HBgLMOTE4MTA0ODQ1ODQzFQIAEhgg...",
      "status": "played",
      "timestamp": "1728912540",
      "recipient_id": "918104845843",
      "pricing": {
        "billable": false,
        "pricing_model": "CBP"
      }
    }
  ]
}
```

---

## 7. Error Codes, Diagnostic Matrix & Edge Cases

When handling media operations, Meta returns standard Graph API error responses. Developers should inspect both `code` and `error_data.details`:

| Error Code | Title / Type | Root Cause | Exact Resolution |
| :--- | :--- | :--- | :--- |
| **`131051`** | Unsupported message type | • Unsupported media MIME type (e.g. `.zip`, `.mp3` for stickers, `.exe`).<br>• Message type string misspelled in JSON payload. | Validate file MIME against the whitelist in Section 2.1 before dispatching. |
| **`131052`** | Media download error | • When using `"link"`: Meta crawler was unable to download the file from your origin server.<br>• URL timed out, returned 404/403, or required authorization cookies. | Ensure the link is publicly reachable via HTTPS without authentication. Verify the origin server sends correct `Content-Type`. |
| **`131053`** | Media upload error | • Media processing failed inside Meta's ingestion pipeline.<br>• Video container lacks H.264 video codec or AAC audio codec.<br>• Voice note was uploaded with MIME parameter `; codecs=opus` instead of `audio/ogg`.<br>• Corrupt image or audio header. | Transcode audio/video using FFmpeg with strict codec parameters before uploading. Strip non-standard container tags. |
| **`131054`** | File size limit exceeded | File exceeds platform thresholds (5 MB for image, 16 MB for video/audio, 100 MB for doc, 100/500 KB for stickers). | Pre-validate byte size in the browser or upload API and reject before hitting Meta. |
| **`131005`** | Permission denied | Access token does not have `whatsapp_business_messaging` scope or does not have permissions on the specified Phone Number ID. | Re-issue System User token in Meta Business Manager with correct asset permissions. |
| **`131057`** | Account in maintenance mode | Meta is upgrading throughput or performing scheduled WABA maintenance. | Temporary error; retry request with exponential backoff. |
| **`403 Forbidden`** | Lookaside CDN Download Error | • Missing `Authorization: Bearer <TOKEN>` header on `lookaside.fbsbx.com` download request.<br>• Missing or blocked `User-Agent` header. | Include both `Authorization` and a non-empty `User-Agent` (e.g. `curl/7.64.1`) on the GET request to Lookaside CDN. |
| **`404 Not Found`** | Lookaside CDN URL Expired | Attempted to download from `lookaside.fbsbx.com` more than 5 minutes after calling `GET /{media-id}`. | Re-fetch a fresh temporary download URL from `GET /v26.0/{media-id}`. |

---

## 8. Implementation Blueprint for `whatsapp-portal`

To deliver an enterprise-grade media messaging feature in this repository, follow this comprehensive architectural blueprint:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        OUTBOUND MEDIA PIPELINE                         │
├────────────────────────────────────────────────────────────────────────┤
│ 1. Frontend UI: Drag-and-drop / file selector                          │
│    ├── Client-side validation: MIME type check, byte limit guard       │
│    └── Show instant local thumbnail / audio waveform preview           │
│                                                                        │
│ 2. Portal Backend: POST /api/whatsapp/messages/media/upload            │
│    ├── Stage binary file in local storage (/lib/media-storage.ts)      │
│    ├── Normalize MIME type (audio/ogg without ; codecs=opus)           │
│    ├── Call Meta Media Upload API: POST /v26.0/{phone-number-id}/media │
│    └── Returns { mediaId, stagedUrl }                                  │
│                                                                        │
│ 3. Dispatch Message: POST /v26.0/{phone-number-id}/messages            │
│    ├── Payload: { type: "image", image: { id: mediaId, caption } }     │
│    ├── Store record in PostgreSQL (Drizzle) with 'pending' status      │
│    └── Emit WebSocket event to live-chat UI                            │
└────────────────────────────────────────────────────────────────────────┘

┌────────────────────────────────────────────────────────────────────────┐
│                         INBOUND MEDIA PIPELINE                         │
├────────────────────────────────────────────────────────────────────────┤
│ 1. Webhook Route (POST /api/whatsapp/webhook)                          │
│    ├── Inbound event received with media object (id, mime_type)        │
│    ├── Acknowledge HTTP 200 immediately (prevent Meta webhook timeout) │
│    ├── Create message row in PostgreSQL with placeholder media URL     │
│    │                                                                   │
│ 2. Background Worker (scheduleBackgroundTask / BullMQ)                 │
│    ├── Step A: GET /v26.0/{media-id} -> Retrieve Lookaside URL         │
│    ├── Step B: GET {cdnUrl} with Bearer Token & User-Agent             │
│    ├── Step C: Save binary to disk (/api/medias/{filename})            │
│    ├── Step D: Update database row with permanent local URL            │
│    └── Step E: Emit WebSocket update with final media asset            │
└────────────────────────────────────────────────────────────────────────┘
```

### 8.1 TypeScript Service Implementation (`lib/meta/whatsapp-media-service.ts`)

```typescript
import { META_API_VERSION, cleanPhoneNumber, getAppUrl } from "./constants";
import { saveMediaFile } from "@/lib/media-storage";

export interface OutboundMediaOptions {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  type: "image" | "video" | "audio" | "document" | "sticker";
  mediaId?: string;
  mediaUrl?: string;
  caption?: string;
  filename?: string;
  voice?: boolean;
  replyToMessageId?: string;
}

/**
 * Upload binary file buffer directly to Meta WhatsApp Media API
 */
export async function uploadBinaryToMetaMedia(params: {
  phoneNumberId: string;
  accessToken: string;
  fileBuffer: Buffer;
  mimeType: string;
  filename: string;
}): Promise<{ success: boolean; mediaId?: string; error?: string }> {
  const { phoneNumberId, accessToken, fileBuffer, mimeType, filename } = params;
  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/media`;

  // Strict MIME normalization: Never send codec parameters to Meta's media upload
  const normalizedMimeType = mimeType.split(";")[0].trim().toLowerCase();

  const formData = new FormData();
  formData.append(
    "file",
    new Blob([new Uint8Array(fileBuffer)], { type: normalizedMimeType }),
    filename,
  );
  formData.append("type", normalizedMimeType);
  formData.append("messaging_product", "whatsapp");

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${accessToken}` },
      body: formData,
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      const err = data.error || {};
      return {
        success: false,
        error: err.message || `Meta upload failed with status ${res.status}`,
      };
    }

    return { success: true, mediaId: data.id };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Network error uploading to Meta",
    };
  }
}

/**
 * Two-Step Download of Inbound Customer Media from Meta CDN
 */
export async function downloadInboundMetaMedia(params: {
  mediaId: string;
  accessToken: string;
}): Promise<{ filename: string; mimeType: string; localUrl: string } | null> {
  const { mediaId, accessToken } = params;

  try {
    // Step 1: Query Meta Graph API for temporary Lookaside URL
    const metaRes = await fetch(
      `https://graph.facebook.com/${META_API_VERSION}/${mediaId}`,
      { headers: { Authorization: `Bearer ${accessToken}` } },
    );

    if (!metaRes.ok) return null;
    const metaData = await metaRes.json();
    const cdnUrl = metaData.url;
    const mimeType = metaData.mime_type || "application/octet-stream";
    if (!cdnUrl) return null;

    // Step 2: Stream binary from Lookaside CDN with Bearer token & valid User-Agent
    const fileRes = await fetch(cdnUrl, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "User-Agent": "whatsapp-portal/1.0 (DigitalDose)",
      },
    });

    if (!fileRes.ok) return null;

    const arrayBuffer = await fileRes.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Map MIME to extension
    const extMap: Record<string, string> = {
      "image/jpeg": "jpg",
      "image/png": "png",
      "image/webp": "webp",
      "audio/ogg": "ogg",
      "audio/mpeg": "mp3",
      "audio/mp4": "m4a",
      "audio/aac": "aac",
      "video/mp4": "mp4",
      "video/3gpp": "3gp",
      "application/pdf": "pdf",
      "text/plain": "txt",
    };
    const baseMime = mimeType.split(";")[0].trim().toLowerCase();
    const ext = extMap[baseMime] || "bin";
    const filename = `inbound_${mediaId}_${Date.now()}.${ext}`;

    await saveMediaFile(buffer, filename);

    return {
      filename,
      mimeType,
      localUrl: `/api/medias/${filename}`,
    };
  } catch (error) {
    console.error("[downloadInboundMetaMedia Error]:", error);
    return null;
  }
}

/**
 * Dispatch outbound media message via Meta Cloud API v26.0
 */
export async function dispatchOutboundMediaMessage(
  params: OutboundMediaOptions,
): Promise<{ success: boolean; metaMessageId?: string; error?: string }> {
  const {
    phoneNumberId,
    accessToken,
    to,
    type,
    mediaId,
    mediaUrl,
    caption,
    filename,
    voice,
    replyToMessageId,
  } = params;

  const cleanPhone = cleanPhoneNumber(to);
  const url = `https://graph.facebook.com/${META_API_VERSION}/${phoneNumberId}/messages`;

  const mediaObject: Record<string, unknown> = {};
  if (mediaId) {
    mediaObject.id = mediaId;
  } else if (mediaUrl) {
    mediaObject.link = mediaUrl.startsWith("/") ? `${getAppUrl()}${mediaUrl}` : mediaUrl;
  } else {
    return { success: false, error: "Either mediaId or mediaUrl must be provided" };
  }

  if (caption && (type === "image" || type === "video" || type === "document")) {
    mediaObject.caption = caption.slice(0, 1024);
  }
  if (filename && type === "document") {
    mediaObject.filename = filename;
  }
  if (voice && type === "audio") {
    mediaObject.voice = true;
  }

  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type,
    [type]: mediaObject,
    ...(replyToMessageId ? { context: { message_id: replyToMessageId } } : {}),
  };

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    const data = await res.json();
    if (!res.ok || data.error) {
      return { success: false, error: data.error?.message || "Meta API dispatch failed" };
    }

    return {
      success: true,
      metaMessageId: data.messages?.[0]?.id,
    };
  } catch (err: unknown) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Network error contacting Meta",
    };
  }
}
```

---

## 9. Primary Source Citations & References

1. **Meta Cloud API Messages Endpoint Specification**:
   - URL: `https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages`
   - Defines request structure for `image`, `video`, `audio`, `document`, and `sticker` media types, including `context.message_id` for contextual replies.

2. **Meta Cloud API Media Reference**:
   - URL: `https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media`
   - Defines `POST /{phone-number-id}/media`, `GET /{media-id}`, `DELETE /{media-id}`, supported MIME types, size thresholds, and the 30-day retention policy.

3. **Meta Webhooks Components & Payload Reference**:
   - URL: `https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components`
   - Details incoming webhook objects (`image`, `audio`, `video`, `document`, `sticker`) and delivery receipts (`sent`, `delivered`, `read`, `played`).

4. **Meta Cloud API Support & Error Codes**:
   - URL: `https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes`
   - Documents error codes `131051` (unsupported type), `131052` (media download error), `131053` (media upload/processing error), `131054` (file size exceeded), and `131057` (maintenance mode).

5. **Meta Lookaside Content Delivery Network (CDN) Guidelines**:
   - URL: `https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media#download-media`
   - Details Bearer authentication requirement, User-Agent header rules, and 5-minute URL lifetime.
