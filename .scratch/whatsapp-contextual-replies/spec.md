# Spec: WhatsApp Contextual Replies (Quoted & Threaded Messaging)

Status: implemented

---

## Problem Statement

When businesses and support agents manage customer conversations in the WhatsApp SaaS Portal inbox, conversations frequently involve multiple simultaneous topics, product inquiries, price questions, and clarifications.

Currently, from the user's perspective:
1. **Ambiguous Agent Responses:** Support agents replying to a specific customer inquiry (e.g., answering "Yes, size 10 is available in black" when the customer previously inquired about three different shoes) have no way to quote or link their response to the customer's specific question. Outbound replies appear as isolated bubbles without context, confusing the customer and leading to repeated back-and-forth clarifications.
2. **Loss of Inbound Customer Quote Context:** When customers swipe right in their mobile WhatsApp client to quote an agent's previous message or answer a specific prompt, the portal inbox drops the quote entirely. The agent only sees the plain reply text without knowing which prior message, question, or quotation the customer responded to.
3. **Loss of Interactive & Flow Continuity:** When customers click an interactive Quick Reply button, select an item from a list menu, or submit a WhatsApp Flow, the relationship between that action and the original interactive prompt is disconnected in the chat timeline.
4. **Disjointed Product & Catalog Inquiries:** When customers click "Message Business" on a catalog item or quote a product card to ask a question (such as "Is this in stock?"), agents cannot see which product was referenced, forcing them to ask the customer to resend product details or links.
5. **No Navigation to Original Messages:** In long conversation histories, even if a user knows a message was a reply, there is no way to click the quote and smoothly jump to the original message in the chat timeline.

---

## Solution

Implement an end-to-end **Contextual Replies** system adhering strictly to Meta's WhatsApp Business Cloud API specifications across both inbound webhook ingestion and outbound message dispatch, backed by a responsive, WhatsApp-grade quoting user experience in the portal inbox:

1. **Outbound Contextual Message Dispatch:**
   - Allow agents to quote any message in the active conversation thread with a single click.
   - Dispatch outbound messages (text, image, video, audio/PTT voice note, document, sticker, location, contact, and interactive components) to Meta with the official root-level `context: { message_id: "<wamid>" }` parameter.
   - Enforce Meta platform constraints: strictly prevent invalid quoting attempts on WhatsApp Templates and Reactions, and prevent quoting failures outside the 24-hour customer service window.

2. **Inbound Webhook Context Ingestion & Snapshotting:**
   - Ingest Meta's inbound `context` object (`id`, `from`, `forwarded`, `frequently_forwarded`, and `referred_product`).
   - Automatically resolve and snapshot the parent message's sender name, message type, and text/media snippet into the saved reply record. This guarantees immediate, zero-latency rendering of quote cards even if the original message was sent weeks earlier or is outside the current pagination window.

3. **Catalog & Interactive Context Association:**
   - Extract and render `referred_product` details (`catalog_id`, `product_retailer_id`) when a customer inquires about catalog inventory.
   - Maintain the connection between interactive button/list selections and the originating interactive prompt message.

4. **Rich Inbox Quoting UI / UX:**
   - Provide a hover/contextual action on message bubbles to initiate a reply.
   - Display an active "Replying to [Name]" preview bar above the message composer with a snippet preview and an instant cancel/dismiss action.
   - Render native WhatsApp-style quoted bubbles inside message cards featuring the sender's accent bar, sender title, thumbnail, and truncated preview text.
   - Support interactive tap-to-scroll navigation that smoothly brings the original quoted message into view with a temporary highlight pulse.

---

## User Stories

### Support Agent & Business User Stories

1. As a support agent, I want to hover over any message in a conversation thread and click a "Reply" button, so that I can draft a contextual response without manually typing references to past questions.
2. As a support agent, I want to see a clear "Replying to [Sender]" preview banner above the text composer with a quote snippet, so that I have visual confirmation of which message I am answering while typing.
3. As a support agent, I want to dismiss or cancel an active reply preview by clicking an 'X' button or pressing Escape, so that I can return to sending a regular unquoted message if I change my mind.
4. As a support agent, I want my contextual replies to send successfully whether I respond with plain text, an image, a video, a voice note, a document, or an interactive button menu, so that I can provide rich assistance tailored to the customer's question.
5. As a support agent, I want to see a native quoted bubble rendered inside my outbound message card, so that our internal chat history clearly reflects what the customer will see on their WhatsApp client.
6. As a support agent, I want to see a quoted bubble inside inbound customer messages whenever a customer quotes an agent's prior message, so that I immediately understand what prompt or offer they are responding to.
7. As a support agent, I want to see the original sender's name clearly labelled in quoted bubbles ("You" for outbound agent messages, or the customer's name for inbound messages), so that attribution is unambiguous at a glance.
8. As a support agent, I want quoted cards that reference media messages (photos, videos, voice notes, PDFs) to display a small media icon or thumbnail alongside a descriptive tag, so that I know what asset was referenced without having to hunt for it.
9. As a support agent, I want to click on any quoted message bubble in the chat view to smoothly scroll up or down directly to the original message, so that I can review the full discussion context.
10. As a support agent, I want the target message to briefly pulse with a highlight border when I jump to it from a quote card, so that my eyes immediately locate the exact message in a dense timeline.
11. As a support agent, I want customer inquiries on catalog products to display the quoted product SKU and catalog identifier, so that I know which item the customer is asking about without requesting product screenshots.
12. As a support agent, I want forwarded message tags ("Forwarded" or "Frequently Forwarded") to display on customer messages where applicable, so that I can identify viral or forwarded queries.
13. As a business owner, I want the system to gracefully handle quotes to messages that have been deleted or are older than Meta's 30-day retention window, so that message delivery never fails due to an expired quote target.
14. As a business owner, I want outbound template dispatches to disallow contextual quoting automatically, so that our system never generates invalid Meta API calls that result in rejected templates.
15. As a business owner, I want contextual replies dispatched by our agents or automated bots to reflect in real time across all open agent browser sessions via WebSocket events, so that our team maintains synchronized visibility.
16. As a support agent, I want to see an informative error message if I attempt to send a free-form contextual reply outside the 24-hour customer service window, so that I know I must send an approved template instead.
17. As an automated bot flow, I want to preserve the incoming `context.id` from quick-reply buttons and list clicks, so that downstream routing nodes know exactly which prompt the customer interacted with.

### Customer User Stories

18. As a customer using WhatsApp, I want to receive business responses with a quoted bubble linking back to my original inquiry, so that I know exactly which of my questions the business has answered.
19. As a customer using WhatsApp, I want to swipe right on any message from the business to ask a follow-up question, so that the business agent understands what part of the service or bill I am asking about.
20. As a customer using WhatsApp, I want to tap a product in the business catalog and click "Message Business", so that the business receives my message with the exact item quoted.

---

## Implementation Decisions

### 1. Data Contract & Snapshot Storage Strategy
- Store the quoted message context within the existing JSON metadata field of the message domain model, rather than altering table column definitions or introducing circular relational joins that complicate pagination queries.
- Snapshot the quoted message details at the moment of creation (both for inbound webhooks and outbound dispatches). Snapshotting captures the target WhatsApp Message ID, sender display name, message type, truncated snippet, and optional media thumbnail.
- This architectural decision guarantees that when the frontend renders a message with a quote, it never needs an extra database query or network round-trip, and the quote continues to render perfectly even if the parent message was purged or is outside the current 50-message pagination window.

```typescript
export interface QuotedMessageContext {
  metaMessageId: string;
  dbMessageId?: string;
  senderName: string;
  senderPhone?: string;
  snippet: string;
  messageType: string;
  mediaUrl?: string | null;
  forwarded?: boolean;
  frequentlyForwarded?: boolean;
  referredProduct?: {
    catalogId: string;
    productRetailerId: string;
  };
}
```

### 2. Outbound Dispatch Pipeline
- The outbound message dispatch endpoint will accept an optional target message identifier (`replyToMessageId`) in the payload.
- Before contacting Meta, the dispatch service will inspect the target message in the local conversation store to assemble the `QuotedMessageContext` snapshot.
- If the target message is found, the dispatch service will attach `context: { message_id: targetWamid }` to Meta's Cloud API request.
- The outbound dispatch payload constructor will support `context` for text, media (image, video, audio, document, sticker), location, contacts, and interactive types.
- The dispatch constructor will explicitly exclude `context` when sending template messages or reaction emojis to strictly respect Meta platform rules.
- Fix metadata composition to ensure that reply context snapshots are never dropped or overwritten when media, location, audio duration, or interactive data are present in the same dispatch.

### 3. Inbound Webhook Pipeline
- The incoming webhook processor will inspect `entry[].changes[].value.messages[].context` on all inbound message types.
- If `context.id` is present, the processor will query the local message store by the Meta message ID to retrieve the original message.
- If the original message exists locally, the processor will extract the sender name, message type, and content snippet for the snapshot.
- If the original message does not exist locally (e.g., sent before system onboarding or in another channel), the processor will construct a graceful fallback snapshot referencing the sender phone from `context.from`.
- If `context.referred_product` is present, it will be mapped into the snapshot to preserve catalog product references.
- Forwarding indicators (`context.forwarded`, `context.frequently_forwarded`) will be captured and saved in metadata.
- The hydrated message object containing `replyTo` will be emitted via real-time WebSocket and Redis pub-sub channels so all connected clients render the quote instantaneously.

### 4. User Interface & Interaction Design
- **Bubble Hover Interaction:** Message bubbles will display a subtle, accessible action toolbar on hover/focus containing a Reply icon button.
- **Composer Active Reply Banner:** When a message is selected for reply:
  - An animated banner will dock above the message input field.
  - It will display the target author's name, a truncated text/media snippet, and an explicit cancel button.
  - The text input will automatically receive focus.
  - Pressing the Escape key while the composer is focused will cancel the active reply.
- **Quote Card Rendering:** Message bubbles with reply metadata will render an internal quote card docked at the top of the bubble:
  - High-contrast vertical accent border (emerald for outbound, neutral/primary for inbound).
  - Author title in semi-bold text.
  - Text preview truncated to two lines with ellipsis.
  - Thumbnail preview for media messages.
- **Tap-to-Scroll Navigation:** Clicking any quote card in the chat window will smoothly scroll the viewport to center the target message card and trigger a temporary highlight ring for two seconds.

---

## Testing Decisions

### What Makes a Good Test
- Tests must evaluate **observable external behavior** at the system seams, not internal variable names or private helper functions.
- An outbound test should verify that passing `replyToMessageId` produces an outgoing Meta Cloud API payload with `context.message_id`, returns a success response, and stores the message with a retrievable quote snapshot.
- An inbound test should feed a synthetic Meta webhook payload containing `context: { id, from }` into the webhook endpoint and verify that the resulting stored message and emitted real-time event contain the properly hydrated `replyTo` snapshot.
- Tests must verify degradation resilience: if the quoted message ID is unknown, the message must still send or ingest successfully without throwing errors.

### Testing Seams
1. **Primary Seam — HTTP Webhook Route:**
   - Exercise `POST /api/whatsapp/webhook` with signed payloads containing `messages[].context`.
   - Verify database persistence of `metadata.replyTo`, contact attribution, and event dispatch.
2. **Primary Seam — HTTP Outbound Message Route:**
   - Exercise `POST /api/messages/send` with `conversationId`, `message`, and `replyToMessageId`.
   - Mock the external Meta Graph API call to assert the exact outgoing JSON payload structure while verifying local database persistence.
3. **Component Interaction Seam — Inbox Chat Interface:**
   - Verify that clicking Reply on a message mounts the composer banner and populates outbound payload parameters.
   - Verify that messages containing `metadata.replyTo` render the visual quote card.

### Prior Art
- Existing webhook verification and signature parsing in `tests/` and `app/api/whatsapp/webhook/route.ts`.
- Interactive and order webhook handling in `app/api/whatsapp/webhook/route.ts` (lines 650–730) where custom metadata is mapped into message persistence.

---

## Out of Scope

1. **WhatsApp Status Quoting:** Replying directly to ephemeral WhatsApp Status / Stories is out of scope.
2. **Cross-Tenant Quoting:** Quoting messages that belong to a different business tenant or unrelated phone number is strictly rejected.
3. **Quoting on Template Messages:** Disallowed by Meta Cloud API platform design; will not be supported.
4. **Retroactive Thread Reconstruction:** Backfilling quote trees for legacy messages ingested prior to this feature deployment is not included.

---

## Further Notes

- **Meta Graph API Version:** Built for Meta Graph API `v22.0` / `v26.0`.
- **Silent Fallback Guarantee:** If a user quotes a message that was deleted or sent > 30 days ago, Meta Cloud API returns HTTP 200 OK and delivers the text without a quote bubble. Our local UI will continue to render the stored local quote snapshot regardless of Meta's remote 30-day purge, providing superior audit history for agents.
