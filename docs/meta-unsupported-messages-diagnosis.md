# Research: Why Inbound Messages Display "⚠️ [Unsupported message: Message type unknown]"

**Document Version:** 1.0  
**Target Meta Graph API:** `v26.0`  
**Applicability:** WhatsApp Business Cloud API, Inbound Webhooks Engine, Live Chat Inbox  
**File Location:** `docs/meta-unsupported-messages-diagnosis.md`  
**Status:** Canonical Root-Cause Diagnosis & Mitigation Guide  
**Date:** October 2026  

---

## 1. Executive Summary

In the WhatsApp Portal live environment, incoming messages in conversation threads are displaying:
```text
⚠️ [Unsupported message: Message type unknown]
```
This string originates directly from `app/api/whatsapp/webhook/route.ts` (lines 746–756), where the application handles incoming webhook payloads with `msg.type === "unsupported"`:

```typescript
} else if (msgType === "unsupported") {
  const errList = Array.isArray(msg.errors) ? msg.errors : [];
  const firstErr = errList[0];
  const errDetail = firstErr?.message || firstErr?.title || "Message type not supported";
  contentText = `⚠️ [Unsupported message: ${errDetail}]`;
```

When Meta delivers an unsupported message, Meta's error payload is formatted as:
```json
{
  "from": "15551234567",
  "id": "wamid.HBgM...",
  "timestamp": "1739321024",
  "type": "unsupported",
  "errors": [
    {
      "code": 131051,
      "title": "Message type unknown",
      "message": "Message type is currently not supported."
    }
  ]
}
```
Here, `firstErr.title` is literally `"Message type unknown"`, resulting in the rendered message `⚠️ [Unsupported message: Message type unknown]`.

If **all** messages in the live project are displaying this warning, it indicates a systemic trigger rather than an isolated customer action.

---

## 2. Root Cause Breakdown (Primary Sources)

Based on official Meta Cloud API technical documentation and Graph API v26.0 specifications, there are **6 primary causes** for receiving `code: 131051` (`type: "unsupported"`):

---

### Root Cause 1: Disappearing Messages (Ephemeral Mode) is Enabled in Chat
* **Primary Source:** [Meta Cloud API Webhook Components](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components#unsupported-messages)
* **The Mechanism:**
  When a WhatsApp user or the business has **Disappearing Messages** turned **ON** in their WhatsApp chat (e.g., 24 hours, 7 days, or 90 days expiration):
  1. The consumer WhatsApp client encrypts and tags the message as ephemeral (`disappearing_mode`).
  2. The WhatsApp Business Cloud API **does not support ephemeral disappearing messages**.
  3. Rather than dropping the message silently, Meta's edge server intercepts the transmission and delivers an `unsupported` webhook payload with `code: 131051` and `title: "Message type unknown"`.
* **Symptom:** **Every single message** sent by that user (or in that conversation thread) will arrive as `⚠️ [Unsupported message: Message type unknown]`.

---

### Root Cause 2: WhatsApp Coexistence Mode (Simultaneous Mobile App & Cloud API)
* **Primary Source:** [Meta WhatsApp Business Platform: Coexistence](https://developers.facebook.com/docs/whatsapp/coexistence)
* **The Mechanism:**
  If the phone number registered to your WhatsApp Business Cloud API is also logged in to the **WhatsApp Business mobile application** on a phone or tablet (Coexistence Mode):
  1. Actions performed on the phone (sending messages, archiving, marking as read, editing, or replying) generate server synchronization signals.
  2. Cloud API relays these mutation/echo events to your webhook as `type: "unsupported"` (`code: 131051`) because the Cloud API payload schema cannot map mobile client internal state mutations to standard inbound message objects.
  3. If team members are actively replying or chatting from the mobile app, each outgoing message from the phone arrives at your webhook as an `unsupported` message from the customer or system.

---

### Root Cause 3: Testing from WhatsApp Web / Desktop with Unsupported Features
* **Primary Source:** [Meta Graph API: Supported & Unsupported Media Types](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media)
* **The Mechanism:**
  WhatsApp Web and WhatsApp Desktop clients frequently package messages differently than mobile clients:
  * **Bundled / Multi-Image Uploads:** Sending multiple photos at once on WhatsApp Web sends an album envelope that the Cloud API cannot deserialize as a single `image` object, triggering `code: 131051`.
  * **Custom Emojis & Animated Stickers:** Unsupported third-party sticker packs or custom reaction emojis send `unsupported`.
  * **Edited or Deleted Messages:** Clicking "Edit" or "Delete for Everyone" on WhatsApp sends a mutation payload that arrives as `type: "unsupported"`.

---

### Root Cause 4: Business-to-Business (B2B) Messaging / Inter-WABA Testing
* **Primary Source:** [Meta WhatsApp Cloud API Guidelines](https://developers.facebook.com/docs/whatsapp/cloud-api/get-started)
* **The Mechanism:**
  If developers or testers send messages to the portal's WhatsApp number from **another WhatsApp Business Account (WABA)** or another API-managed number (instead of a personal consumer WhatsApp account):
  * Meta restricts inter-business interactive components and routing.
  * Certain standard interactive features, catalogs, or business cards exchanged between two WABAs trigger `131051 Message type unknown`.

---

### Root Cause 5: Webhook Version Mismatch in Meta App Dashboard
* **Primary Source:** [Meta Webhooks Versioning Guide](https://developers.facebook.com/docs/graph-api/webhooks/getting-started)
* **The Mechanism:**
  In the **Meta Developer App Dashboard** (`developers.facebook.com`):
  * Under **WhatsApp > Configuration > Webhook**, there is a **Webhook API Version** selector.
  * If the webhook subscription is pinned to an old Graph API version (or if the Meta App's Default API version is outdated), the JSON payload structure delivered by Meta may deviate from Graph API v26.0 standards.
  * In particular, if newer field structures are stripped or marked invalid by an older parser at the Meta gateway level, messages fall back to `type: "unsupported"`.

---

### Root Cause 6: Pipeline Architecture Bug — Treating Unsupported Signals as Inbound Chat Messages
* **Primary Source:** [`app/api/whatsapp/webhook/route.ts`](file:///g:/CompanyDigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts#L746-L840)
* **The Mechanism:**
  In [`app/api/whatsapp/webhook/route.ts`](file:///g:/CompanyDigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts), when `msgType === "unsupported"` is encountered, the webhook handler:
  1. Formats `contentText = "⚠️ [Unsupported message: Message type unknown]"`.
  2. Calls `createMessage(...)` which persists a permanent chat message bubble in the `messages` table.
  3. Updates the conversation's `lastMessageText` to `"⚠️ [Unsupported message: Message type unknown]"`.
  4. Emits `emitNewMessage(...)` over WebSockets to all live dashboard agents.
  5. Triggers downstream flow routing (`routeInboundCustomerMessage`).

  **Contrast with Reactions:** Notice how emoji reactions are handled at line 517:
  ```typescript
  if (msgType === "reaction") {
    // updates reaction metadata on referenced message
    continue; // DOES NOT insert a new message bubble
  }
  ```
  Reactions do not pollute the chat. However, every system mutation (edit, delete, disappearing mode notice, coexistence echo) that Meta tags as `unsupported` is currently being saved as a full chat message.

---

## 3. Diagnostic Checklist & Investigation Steps

To pinpoint the exact cause in your live environment, run through this diagnostic checklist:

### Step 1: Check Disappearing Messages
1. Open the WhatsApp chat on the customer / test phone.
2. Tap the chat header / contact name.
3. Check the **"Disappearing Messages"** setting.
4. **If it is ON (24 hours, 7 days, 90 days): Turn it OFF.**
5. Send a new text message. If it now arrives as plain text, **Root Cause 1** is confirmed.

### Step 2: Check WhatsApp Business Coexistence
1. Is the business phone number currently active on a physical phone using the **WhatsApp Business mobile app**?
2. If yes, check if the "unsupported" messages correspond to actions or replies made on the mobile phone.
3. If an agent replies from the mobile app, Meta notifies the Cloud API with an `unsupported` event.

### Step 3: Check Meta Developer App Webhook Version
1. Log in to [Meta App Dashboard](https://developers.facebook.com/apps/).
2. Select your App -> **WhatsApp** -> **Configuration**.
3. Under **Webhook**, verify:
   * **Webhook version:** Must be set to `v26.0` (or `v25.0`+).
   * **Subscribed fields:** Ensure `messages` is subscribed.
4. Go to **Settings > Advanced > Upgrade API Version** and check the core API version.

### Step 4: Inspect Live Webhook Payload in Server Logs
Check your live server terminal or log stream for `[Meta Webhook:RawPayload]`. Inspect the `messages` array:
```json
{
  "messages": [
    {
      "from": "...",
      "id": "wamid...",
      "type": "unsupported",
      "errors": [
        {
          "code": 131051,
          "title": "Message type unknown",
          "message": "..."
        }
      ]
    }
  ]
}
```
* If `msg.type` is indeed `"unsupported"`, Meta generated this event before reaching your server.
* If `msg.type` is `"text"`, but our server parsed it as `"unsupported"`, verify if any middleware or proxy altered the body.

---

## 4. Recommended Code Fixes & Best Practices

To prevent `⚠️ [Unsupported message: Message type unknown]` from polluting conversation threads, apply the following industry-standard improvements in [`app/api/whatsapp/webhook/route.ts`](file:///g:/CompanyDigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts):

### Improvement 1: Distinguish System Mutations from User Messages
Instead of creating a prominent user message bubble for every `unsupported` webhook:
1. **If the error represents an edited or deleted message:** Update the existing message status or attach a subtle mutation tag instead of inserting a new inbound bubble.
2. **If the error is due to disappearing messages or live location:** Provide actionable guidance in the chat UI (e.g., *"Customer sent an unsupported item (e.g. Live Location or Disappearing Message). Please ask them to share a static pin or disable disappearing messages."*) rather than an obscure technical error.

### Improvement 2: Do Not Trigger Flow Bots on Unsupported Payloads
Currently, unsupported messages can trigger automated flow routing. The routing engine should explicitly skip `unsupported` payloads so bots do not respond with generic "I did not understand" prompts to system mutation events.

---

## 5. Primary Documentation Citations

1. **Meta WhatsApp Cloud API Webhook Components:**  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components#unsupported-messages](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components#unsupported-messages)
2. **Meta Cloud API Error Codes (131051):**  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes](https://developers.facebook.com/docs/whatsapp/cloud-api/support/error-codes)
3. **WhatsApp Coexistence Overview & Limitations:**  
   [https://developers.facebook.com/docs/whatsapp/coexistence](https://developers.facebook.com/docs/whatsapp/coexistence)
4. **Meta Cloud API Media Support & Constraints:**  
   [https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/media)
5. **Graph API v26.0 Changelog:**  
   [https://developers.facebook.com/docs/graph-api/changelog/version26.0](https://developers.facebook.com/docs/graph-api/changelog/version26.0)
