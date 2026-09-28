# Spec: Meta WhatsApp Cloud API Messaging Integration

Status: ready-for-agent

## Problem Statement

Businesses using the WhatsApp Portal need to communicate seamlessly with customers and prospects over WhatsApp in real time. However, Meta enforces strict API constraints:
1. **The 24-Hour Customer Care Window**: Businesses cannot send freeform text or attachments to customers if more than 24 hours have elapsed since the customer's last inbound message. Doing so triggers rejection errors from Meta.
2. **Payload & Formatting Complexity**: Messages span multiple formats (plain text, rich media attachments, interactive quick-reply buttons, list pickers, and pre-approved templates with dynamic parameter binding).
3. **Two-Step Inbound Media**: Inbound media messages do not contain the file content directly; they only contain temporary media IDs that require an authenticated two-step fetch from Meta's CDN.
4. **Asynchronous Delivery Receipts**: Message status updates (`sent`, `delivered`, `read`, `failed`) arrive asynchronously via webhook events and must be mapped back to internal conversations.
5. **Security & Idempotency**: Webhook events must be cryptographically verified against spoofing and deduplicated to prevent phantom messages or double replies during network retries.

Without a robust messaging integration, support agents cannot reliably send or receive rich messages, outbound campaigns risk rate limiting, and conversations outside the 24-hour window fail silently without clear fallback options.

---

## Solution

Build an enterprise-grade Meta WhatsApp Cloud API messaging engine integrated into the portal's live chat, campaigns, and webhook ingestion pipeline:

1. **Intelligent Outbound Dispatcher**:
   - Supports freeform text, media uploads, interactive buttons, and template messages.
   - Automatically inspects the 24-hour customer service window: allows freeform text if the window is open; prompts or automatically switches to approved templates if the window is closed.
   - Formats payloads strictly according to Meta Graph API specifications.

2. **Full-Duplex Webhook Engine**:
   - Cryptographically verifies incoming payloads using HMAC-SHA256 signatures.
   - Performs strict idempotency checking using Meta's unique message IDs (`wamid`).
   - Automatically triggers a two-step media download pipeline to persist inbound photos, voice notes, and documents in permanent application storage.
   - Ingests delivery receipts (`sent`, `delivered`, `read`, `failed`) and broadcasts them to the UI in real time.

3. **Interactive & Template Support**:
   - Enables Quick Reply buttons (up to 3) and List Menus (up to 10 items) for interactive agent and automated bot flows.
   - Interpolates variables dynamically for approved templates (`MARKETING`, `UTILITY`, `AUTHENTICATION`).

4. **Reliability & Rate Limiting**:
   - Differentiates permanent errors (invalid phone numbers, blocked recipients, closed 24h window) from transient errors (network timeouts, rate limits).
   - Throttles high-volume campaign dispatches to respect Meta's 80 messages/second Cloud API limit.

---

## User Stories

1. As a support agent, I want to send a text message from the live chat composer, so that the customer receives my answer immediately on their WhatsApp app.
2. As a support agent, I want to see a live visual indicator showing how many hours remain in the 24-hour customer care window, so that I know whether I can reply freely or need a template.
3. As a support agent, I want the portal to prevent me from sending a freeform text message when the 24-hour window is expired and offer approved templates instead, so that my message does not get rejected by Meta.
4. As a support agent, I want to select and preview an approved WhatsApp Message Template with customer variables pre-filled, so that I can re-engage a customer outside the 24-hour window.
5. As an end customer, I want to send photos, voice notes, and PDF documents to the business WhatsApp number, so that I can provide supporting documents for my inquiry.
6. As a support agent, I want inbound photos, audio recordings, and documents to render directly inside the live chat window, so that I do not have to download files externally to review them.
7. As a support agent, I want to send images, documents, and videos directly from the chat composer, so that I can share receipts, manuals, and updates with the customer.
8. As a support agent, I want to see real-time delivery ticks (single tick for sent, double tick for delivered, blue double tick for read), so that I know when the customer has seen my message.
9. As a support agent, I want to see an immediate error badge with the failure reason if a message fails to deliver (e.g. invalid number, blocked), so that I can take alternative action.
10. As a customer, I want to receive quick-reply buttons for common choices (e.g. "Yes", "No", "Talk to Human"), so that I can respond with a single tap.
11. As a customer, I want to receive organized list menus for selecting departments or products, so that I can navigate options without typing long text.
12. As a portal user, I want the system to automatically mark incoming customer messages as read on WhatsApp when an agent opens the conversation, so that the customer sees blue checkmarks acknowledging their query.
13. As a support agent, I want to send emoji reactions to customer messages, so that I can acknowledge their inputs warmly and quickly.
14. As a campaign manager, I want to dispatch broadcast messages to hundreds of contacts using approved templates, so that promotional campaigns reach target audiences safely.
15. As a system administrator, I want campaign dispatches to be automatically queued and throttled to 50–70 messages per second, so that our account never trips Meta's 80 msgs/sec rate limit.
16. As a system administrator, I want incoming webhooks from Meta to be cryptographically validated with our App Secret, so that attackers cannot forge fake customer messages.
17. As a system administrator, I want duplicate webhook deliveries from Meta network retries to be safely ignored, so that customer conversations are not cluttered with repeated messages.
18. As a business owner, I want multi-tenant credential isolation where each business can connect their own WhatsApp Business Account and Phone Number ID, so that messages and billing are cleanly segregated.

---

## Implementation Decisions

### Architecture Overview
The integration is structured into four core modules:
1. **Outbound Messaging Service**: Encapsulates payload creation, parameter interpolation, 24h service window validation, and HTTP dispatch to Meta's Cloud API.
2. **Inbound Webhook Processor**: Receives, verifies, and routes incoming webhook events, handles idempotency, creates contacts/conversations, and coordinates media ingestion.
3. **Media Retrieval & Storage Pipeline**: Executes the two-step media download from Meta CDN using bearer authentication and persists files to permanent storage.
4. **Real-time Event Bridge**: Bridges database updates and delivery receipt changes to the frontend interface via WebSocket events.

### Module Interfaces & API Contracts

#### 1. Outbound Message Dispatch Request
```typescript
interface OutboundMessagePayload {
  conversationId: number;
  recipientPhone: string;
  messageType: "text" | "image" | "audio" | "video" | "document" | "template" | "interactive" | "reaction";
  content?: string;
  mediaUrl?: string;
  mediaMimeType?: string;
  filename?: string;
  templateData?: {
    templateName: string;
    languageCode: string;
    components: Array<{
      type: "header" | "body" | "button";
      sub_type?: string;
      index?: string;
      parameters: Array<{
        type: "text" | "currency" | "date_time" | "image" | "document" | "video";
        text?: string;
        image?: { link: string };
        document?: { link: string; filename?: string };
      }>;
    }>;
  };
  interactiveData?: {
    type: "button" | "list";
    headerText?: string;
    bodyText: string;
    footerText?: string;
    buttons?: Array<{ id: string; title: string }>;
    listButtonTitle?: string;
    listSections?: Array<{
      title: string;
      rows: Array<{ id: string; title: string; description?: string }>;
    }>;
  };
  reactionData?: {
    metaMessageId: string;
    emoji: string;
  };
}
```

#### 2. Message Lifecycle States
Every message tracks lifecycle states:
- `pending`: Stored in database, awaiting API response or queue dispatch.
- `sent`: Successfully accepted by Meta Cloud API servers (receives `metaMessageId`).
- `delivered`: Delivered to the recipient's WhatsApp client device.
- `read`: Opened and read by the recipient.
- `failed`: Terminal failure from Meta (records `errorCode` and `errorMessage`).

#### 3. The 24-Hour Customer Window Rules
- Inbound messages set `conversation.lastInboundAt = NOW()`.
- Prior to sending any non-template message, the Outbound Service checks: `(NOW() - conversation.lastInboundAt) < 24 hours`.
- If expired, outbound requests with non-template types return an explicit `WINDOW_EXPIRED` client error and guide the user to select an approved template.

#### 4. Two-Step Inbound Media Ingestion Pipeline
When the webhook receives an inbound message of type `image`, `video`, `audio`, or `document`:
1. Extract `media.id` and `media.mime_type` from the webhook payload.
2. Query Meta Graph API: `GET /{MEDIA_ID}` with Bearer token $\to$ receive temporary CDN `url`.
3. Fetch the binary file stream from `url` including the `Authorization: Bearer <TOKEN>` header.
4. Save the binary stream to application media storage and obtain a permanent public/authenticated storage URL.
5. Save the message record in the database with `mediaUrl` pointing to the stored asset and emit the real-time event.

#### 5. Webhook Idempotency & Speed
- The webhook endpoint checks `metaMessageId` against existing database records. If found, processing is skipped.
- Webhook route processes events asynchronously and guarantees returning HTTP `200 OK` within Meta's 20-second timeout threshold.

---

## Testing Decisions

### What Makes a Good Test
Tests should verify external system behavior at the boundary, without asserting on internal private helper functions. A good test simulates real Meta webhooks and outbound user requests, verifying that:
1. Valid payloads result in correct database records and real-time socket events.
2. Invalid tokens or mismatched HMAC signatures are rejected with appropriate HTTP status codes.
3. Outbound messages outside the 24h window are blocked from sending freeform text.
4. Delivery status receipts transition message states cleanly.

### Testing Seam
- **Primary Seam**: The HTTP API Route boundary:
  - Inbound: `POST /api/whatsapp/webhook` with simulated Meta payloads and HMAC headers.
  - Outbound: `POST /api/messages/send` with mocked Meta Graph API (`fetch`) responses.
- **Secondary Seam**: Unit contract tests for the Meta Cloud API payload builder functions to verify JSON schema compliance.

### Test Scenarios to Cover
- Webhook GET verification handshake with correct and incorrect `hub.verify_token`.
- Webhook POST HMAC-SHA256 signature verification pass and fail.
- Webhook inbound text message ingestion with automatic contact and conversation creation.
- Webhook duplicate message deduplication (idempotency).
- Webhook status receipt updates (`sent` $\to$ `delivered` $\to$ `read`).
- Outbound text message dispatch inside the 24-hour service window.
- Outbound text message dispatch rejection outside the 24-hour service window.
- Outbound template message dispatch outside the 24-hour service window.
- Outbound interactive quick-reply button message formatting.
- Inbound media fetch and storage pipeline error resilience (graceful fallback if CDN fetch fails).

---

## Out of Scope

- WhatsApp Voice Calling / Video Calling (VoIP APIs).
- WhatsApp Pay / in-app payment transactions.
- WhatsApp Channel / Newsletter broadcasting.
- Legacy On-Premises Docker WhatsApp Business API (Cloud API only).
- Embedded Facebook Login frontend widget implementation (OAuth token handling exists; UI wizard is separate).

---

## Further Notes

- **Primary Source Documentation**: All payload formats, error codes, and webhook schemas are aligned with [Meta WhatsApp Cloud API Reference](file:///g:/Company%20DigitalDose/whatsapp-portal/docs/research/meta-whatsapp-messaging-api.md).
- **Access Tokens**: Production environments should strictly use permanent System User Access Tokens created in Meta Business Manager to avoid unexpected token expiration during active operations.
