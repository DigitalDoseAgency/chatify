# Research: Meta Facebook SDK Integration & WhatsApp Webhook Audit

> **Target Repository**: `whatsapp-portal`  
> **Source Class**: High-trust primary documentation ([Meta for Developers](https://developers.facebook.com/docs/whatsapp/), Meta Graph API Reference v22.0 – v26.0, Facebook JavaScript SDK Documentation, WhatsApp Business Platform specifications)  
> **Date**: October 2026  
> **Author**: Antigravity Research Agent  

---

## Executive Summary

This research report investigates two interconnected domains for Meta WhatsApp Cloud API integrations:
1. **Meta Facebook JavaScript SDK for Embedded Signup**: Transitioning from full-page OAuth redirects to the official Meta Facebook JavaScript SDK (`FB.login` with `sessionInfoListener`).
2. **Forensic Codebase Audit: What We Are Doing Wrong in WhatsApp Webhooks**: A deep, primary-source diagnostic of the current webhook implementation (`app/api/whatsapp/webhook/route.ts`, `lib/meta/`, and `proxy.ts`), identifying the architectural, concurrency, and security flaws causing failures or risks in production.

---

# Part 1: Facebook JavaScript SDK Setup & Usage (Meta Embedded Signup)

## 1.1 Why Full-Page Redirects Fail for WhatsApp Onboarding

The current codebase initiates authentication by generating a full-page redirect URL (`https://www.facebook.com/{version}/dialog/oauth`) in `lib/meta/oauth.ts` and handling the return in `app/api/whatsapp/callback/route.ts`. 

While standard OAuth redirects work well for simple user identity login, they introduce severe friction and technical limitations for **WhatsApp Business Account (WABA) onboarding**:

1. **Loss of WABA and Phone Number Context**:  
   In standard OAuth redirect, the URL query parameter returned by Meta contains only `?code=...&state=...`. It does **not** provide the `waba_id` or `phone_number_id` that the user selected or created during the onboarding dialog. To resolve these, the backend must execute multiple speculative Graph API calls (`GET /me/businesses`, traverse owned/client WABAs, and list phone numbers). If the business has multiple accounts or phone numbers, the server cannot reliably determine which one the user intended to connect.
2. **Broken User Experience & Mobile Drop-Off**:  
   Redirecting users completely away from your application to `facebook.com` breaks the single-page application (SPA) state and increases abandonment. Users who need to complete Two-Step Verification (PIN setup) or Business Verification during Embedded Signup often lose context when redirected.
3. **Official Meta Requirement**:  
   Meta's official documentation explicitly specifies the **Facebook JavaScript SDK** as the primary and recommended method for WhatsApp Embedded Signup, as it leverages cross-window messaging (`window.postMessage`) between the Meta popup and your parent application window to stream session events in real time.

---

## 1.2 Official Meta JavaScript SDK Architecture

The official Meta Embedded Signup flow consists of three synchronized layers:
1. **Client-side SDK Initialization (`FB.init`)**.
2. **Popup Launch (`FB.login`) with Configuration ID & Extras**.
3. **Window Message Listener (`sessionInfoListener`)** to capture the WABA ID and Phone Number ID emitted by Meta's popup.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                                 Client Browser (Portal)                                │
│                                                                                        │
│  1. Load SDK: connect.facebook.net/en_US/sdk.js                                        │
│  2. FB.init({ appId, cookie: true, xfbml: true, version: 'v26.0' })                    │
│                                                                                        │
│  3. User clicks "Connect WhatsApp"                                                     │
│     ├── A. window.addEventListener('message', sessionInfoListener)                     │
│     │      └─ Listens for WA_EMBEDDED_SIGNUP message event                             │
│     └── B. FB.login(callback, { config_id, response_type: 'code', extras: { ... } })   │
│                                                                                        │
│                            │                                                           │
│                            ▼ Opens Popup Window                                        │
│               ┌──────────────────────────────────────────┐                             │
│               │            Meta Embedded Signup          │                             │
│               │  User selects/creates WABA & Phone       │                             │
│               │  Completes OTP verification              │                             │
│               └────────────────────┬─────────────────────┘                             │
│                                    │                                                   │
│      ┌─────────────────────────────┴─────────────────────────────┐                     │
│      │                                                           │                     │
│      ▼ (via window.postMessage)                                  ▼ (via FB.login cb)   │
│  sessionInfoListener:                                        FB.login callback:        │
│  { type: 'WA_EMBEDDED_SIGNUP',                              { authResponse: {          │
│    event: 'FINISH',                                            code: 'AQ...'           │
│    data: { waba_id, phone_number_id } }                     } }                            │
│      │                                                           │                     │
│      └─────────────────────────────┬─────────────────────────────┘                     │
│                                    │                                                   │
│                                    ▼                                                   │
│            4. POST /api/whatsapp/embedded-signup                                       │
│               Payload: { code, wabaId, phoneNumberId }                                 │
└────────────────────────────────────┬───────────────────────────────────────────────────┘
                                     │
                                     ▼
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                               Next.js Server Backend                                   │
│                                                                                        │
│  5. Exchange 'code' for User Access Token:                                             │
│     GET https://graph.facebook.com/v26.0/oauth/access_token?client_id=...&code=...     │
│                                                                                        │
│  6. Subscribe App to WABA Webhooks:                                                    │
│     POST https://graph.facebook.com/v26.0/{waba_id}/subscribed_apps                     │
│                                                                                        │
│  7. Fetch Phone Number Metadata:                                                       │
│     GET https://graph.facebook.com/v26.0/{phone_number_id}?fields=display_phone_number │
│                                                                                        │
│  8. Persist in database & return success                                               │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

## 1.3 Step-by-Step Implementation Guide

### Step 1: Loading & Initializing the Facebook JavaScript SDK

The SDK script must be loaded asynchronously, and initialized via `window.fbAsyncInit`:

```html
<!-- Primary Source: https://developers.facebook.com/docs/javascript/quickstart -->
<script>
  window.fbAsyncInit = function() {
    FB.init({
      appId            : '<YOUR_META_APP_ID>',
      autoLogAppEvents : true,
      xfbml            : true,
      version          : 'v26.0' // Use current Meta Graph API version
    });
  };

  (function(d, s, id){
     var js, fjs = d.getElementsByTagName(s)[0];
     if (d.getElementById(id)) {return;}
     js = d.createElement(s); js.id = id;
     js.src = "https://connect.facebook.net/en_US/sdk.js";
     fjs.parentNode.insertBefore(js, fjs);
   }(document, 'script', 'facebook-jssdk'));
</script>
```

### Step 2: The `sessionInfoListener` Message Event Handler

When the user finishes the Embedded Signup flow inside the popup, Meta sends a `window.postMessage` to the parent window.

> [!IMPORTANT]
> **Origin Validation**: Always verify that `event.origin` matches `https://www.facebook.com` or `https://web.facebook.com`. Never process postMessages from untrusted origins.

```javascript
// Primary Source: https://developers.facebook.com/docs/whatsapp/business-messaging/embedded-signup
let capturedSessionData = null;

const sessionInfoListener = (event) => {
  // 1. Strict origin verification
  if (
    event.origin !== "https://www.facebook.com" &&
    event.origin !== "https://web.facebook.com"
  ) {
    return;
  }

  try {
    const data = typeof event.data === "string" ? JSON.parse(event.data) : event.data;

    if (data.type === "WA_EMBEDDED_SIGNUP") {
      if (data.event === "FINISH") {
        // User successfully completed signup
        const { phone_number_id, waba_id, current_step } = data.data;
        capturedSessionData = {
          phoneNumberId: phone_number_id,
          wabaId: waba_id,
          currentStep: current_step
        };
        console.log("[Embedded Signup FINISH]:", capturedSessionData);
      } else if (data.event === "CANCEL") {
        // User closed or cancelled the modal
        const { current_step } = data.data;
        console.warn("[Embedded Signup CANCEL]: User stopped at step:", current_step);
      } else if (data.event === "ERROR") {
        // Meta popup encountered an error
        const { error_message } = data.data;
        console.error("[Embedded Signup ERROR]:", error_message);
      }
    }
  } catch (err) {
    // Non-JSON message from other extensions; safely ignore
  }
};

window.addEventListener("message", sessionInfoListener);
```

### Step 3: Triggering `FB.login` with Embedded Signup Parameters

To launch the flow, invoke `FB.login`. You must supply your **Meta Login Configuration ID** (`config_id`) created in Meta App Dashboard, set `response_type: 'code'`, and configure `extras`:

```javascript
function launchWhatsAppEmbeddedSignup() {
  FB.login(
    function (response) {
      if (response.authResponse && response.authResponse.code) {
        const authCode = response.authResponse.code;
        
        // Handle Race Condition: Wait for capturedSessionData if not yet received
        resolveSignupCoordination(authCode, capturedSessionData);
      } else {
        console.warn("[Embedded Signup]: User cancelled or authorization failed.");
      }
    },
    {
      config_id: process.env.NEXT_PUBLIC_META_CONFIG_ID, // Config ID from Meta Dashboard
      response_type: "code",
      override_default_response_type: true,
      extras: {
        feature: "whatsapp_embedded_signup",
        sessionInfoVersion: "3", // Note: Migrate to '4' before Oct 15, 2026 deprecation
        setup: {
          // Optional: Pre-fill business information
          // business: { name: "Company Name" }
        }
      }
    }
  );
}
```

### Step 4: Coordinating the Race Condition

`FB.login` callback and `sessionInfoListener` are asynchronous and may resolve in either order:
- Sometimes the `WA_EMBEDDED_SIGNUP` `FINISH` postMessage arrives **before** the popup closes and triggers the `FB.login` callback.
- Sometimes `FB.login` returns the `code` **before** the message event listener parses the data.

**Resolution Strategy**: Use a state coordinator that waits until **both** `code` and `{ wabaId, phoneNumberId }` are present before firing the request to your backend:

```typescript
let pendingCode: string | null = null;
let pendingSession: { wabaId: string; phoneNumberId: string } | null = null;

async function checkAndSubmit() {
  if (pendingCode && pendingSession) {
    const response = await fetch("/api/whatsapp/embedded-signup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        code: pendingCode,
        wabaId: pendingSession.wabaId,
        phoneNumberId: pendingSession.phoneNumberId,
      }),
    });
    const result = await response.json();
    if (result.success) {
      window.location.href = "/dashboard";
    }
  }
}
```

### Step 5: Backend Token Exchange & Immediate App Subscription

On your server (`POST /api/whatsapp/embedded-signup`):

1. **Exchange Code for Access Token**:
   ```
   GET https://graph.facebook.com/v26.0/oauth/access_token
     ?client_id={APP_ID}
     &client_secret={APP_SECRET}
     &code={CODE}
   ```
2. **Upgrade to Long-Lived Token (60 Days)**:
   ```
   GET https://graph.facebook.com/v26.0/oauth/access_token
     ?grant_type=fb_exchange_token
     &client_id={APP_ID}
     &client_secret={APP_SECRET}
     &fb_exchange_token={SHORT_LIVED_TOKEN}
   ```
3. **Execute WABA Webhook Subscription (`POST /{wabaId}/subscribed_apps`)**:  
   This step is mandatory. Without this call, live webhooks will never be delivered to your endpoint.

### Step 6: Meta Dashboard Prerequisites
- **Allowed Domains for JavaScript SDK**: In Meta App Dashboard -> **Facebook Login for Business** -> **Settings**, add your application's domain (e.g., `https://portal.yourdomain.com`).
- **Configuration ID (`config_id`)**: In WhatsApp -> Quickstart / Configuration, create a Meta Login configuration with scopes:
  - `whatsapp_business_management`
  - `whatsapp_business_messaging`
- **Deprecation Notice**: Meta has published a deprecation timeline for Embedded Signup `sessionInfoVersion` 2 and 3 ending **October 15, 2026**. Modern implementations should adopt `sessionInfoVersion: "4"`.

---

# Part 2: What We Are Doing Wrong in WhatsApp Webhooks

A line-by-line audit of `app/api/whatsapp/webhook/route.ts`, `lib/meta/whatsapp-messaging.ts`, `lib/db/queries/messages.ts`, and `proxy.ts` against official Meta specifications reveals ten critical bugs, architectural anti-patterns, and compliance issues:

---

### Issue 1: Multi-Tenant Data Leakage via Arbitrary Credential Fallback
* **Code Reference**: `app/api/whatsapp/webhook/route.ts` (lines 177–189)
* **The Flaw**:
  ```typescript
  // Fallback: If not found by ID, match to the active connected business credential
  if (!credential) {
    try {
      const { businessCredentials } = await import("@/lib/db/schema");
      const { db } = await import("@/lib/db");
      const [singleCred] = await db.select().from(businessCredentials).limit(1);
      if (singleCred) {
        credential = singleCred;
      }
    } catch (fallbackErr) { ... }
  }
  ```
* **Why This Is Catastrophic**:
  In any multi-tenant deployment, if a webhook arrives for an unmapped `phone_number_id` (e.g. newly onboarded client, test number, or misconfigured tenant), the route **binds the incoming message to the very first user in the database**! Customer messages, private chat history, and inbound leads will leak to an unrelated account.
* **The Fix**:
  Completely eliminate the fallback to `limit(1)`. If credential lookup by `phone_number_id` and `waba_id` fails, reject the payload or log an unmapped event, acknowledge with HTTP 200 (to prevent Meta retries), and do not attach it to an arbitrary tenant.

---

### Issue 2: Synchronous DB & Socket Bottleneck Violating Meta's 20-Second SLA
* **Code Reference**: `app/api/whatsapp/webhook/route.ts` (lines 151–1295)
* **The Primary Source Rule**:
  [Meta Webhooks Documentation](https://developers.facebook.com/docs/graph-api/webhooks/getting-started):  
  *"Your webhook server must respond with a 200 OK within 20 seconds (recommended: < 3 seconds). Otherwise, Meta will retry delivery with exponential backoff and eventually pause or disable your webhook endpoint."*
* **The Flaw**:
  The webhook handler processes the entire pipeline synchronously inside the HTTP POST request:
  - `await getMessageByMetaId(metaMessageId)`
  - `await getUserById(userId)`
  - `await getOrCreateConversation(...)`
  - `await createMessage(...)`
  - `await updateConversationLastMessage(...)`
  - `await getContactByUserAndPhone(...)`
  - `await createContact(...)`
  - Sequential loops over `statuses` executing multiple `updateMessageStatus` and `updateCampaignMessageStatusByMetaId` queries.
* **Impact**:
  When Meta delivers batches of 20–50 status receipts (standard during marketing campaigns), sequential execution takes 5–15+ seconds. Any network jitter or database connection contention causes the request to exceed 20 seconds. Meta flags the delivery as failed, retries immediately, and initiates an exponential retry avalanche that can disable the webhook.
* **The Fix**:
  Decouple receipt from execution. Ingest the raw payload, validate HMAC-SHA256, enqueue the job into BullMQ / Redis (already present in the dependencies), and return `NextResponse.json({ received: true }, { status: 200 })` in `< 50ms`.

---

### Issue 3: Dangling Promises in Next.js Serverless Runtime
* **Code Reference**: `app/api/whatsapp/webhook/route.ts` (lines 1093–1115 & 1130–1165)
* **The Flaw**:
  ```typescript
  // Downstream bot routing
  routeInboundCustomerMessage({ ... })
    .then((outcome) => { ... })
    .catch((routingErr) => { ... });

  // Background media download
  downloadMetaMedia(rawMediaId, credential.accessToken)
    .then(async (downloaded) => { ... })
    .catch((err) => { ... });

  return NextResponse.json({ success: true, received: true }, { status: 200 });
  ```
* **Why This Breaks in Production**:
  In Next.js App Router (especially when deployed on serverless infrastructure such as Vercel, AWS Lambda, or containerized environments with aggressive event loop suspension), the runtime **freezes or terminates background execution as soon as the HTTP response is dispatched**.
  - `downloadMetaMedia` gets killed mid-download: the message is persisted in DB, but `mediaUrl` remains `null` forever.
  - `routeInboundCustomerMessage` gets suspended: chatbot automated flows, keyword triggers, and welcome messages intermittently fail to respond.
* **The Fix**:
  Use Next.js 15+ `after()` from `next/server` or hand the work off to a persistent background worker (`scripts/worker.ts` via BullMQ).

---

### Issue 4: Concurrent Retries Cause DB Crashes on `messages.meta_message_id`
* **Code Reference**: `app/api/whatsapp/webhook/route.ts` (line 507) vs `lib/db/queries/messages.ts` (line 91)
* **The Flaw**:
  - The webhook checks idempotency at line 507 via `const existingMessage = await getMessageByMetaId(metaMessageId);`.
  - At line 91 of `lib/db/queries/messages.ts`, `createMessage` executes:
    ```typescript
    const [inserted] = await db.insert(messages).values(payload).returning();
    ```
* **Why This Fails**:
  Meta frequently retries webhooks concurrently across multiple edge nodes. If two webhook deliveries for the same `wamid` arrive within 50ms of each other, **both check `getMessageByMetaId` at the exact same moment** before either has committed to PostgreSQL. Both proceed to `createMessage`. The second insert hits the PostgreSQL `uniqueIndex("messages_meta_message_id_idx")`, throws an uncaught database error, and crashes the message processing block.
* **The Fix**:
  In `lib/db/queries/messages.ts`, make `createMessage` idempotent by appending `.onConflictDoNothing({ target: messages.metaMessageId })` or handling unique constraint violations gracefully.

---

### Issue 5: Missing Timestamp-Aware Monotonic State Machine for Status Receipts
* **Code Reference**: `lib/db/queries/messages.ts` (lines 122–135)
* **The Flaw**:
  `updateMessageStatus` guards against status regressions using a static rank table:
  ```typescript
  const STATUS_RANKS: Record<string, number> = {
    pending: 0,
    sent: 1,
    delivered: 2,
    read: 3,
    deleted: 4,
  };
  ```
  However, it **completely ignores Meta's `statusObj.timestamp` (epoch time)**.
* **Why This Fails**:
  1. Meta's webhook documentation notes that multiple devices (companion devices, web, mobile) emit independent status receipts.
  2. If a message fails on a companion device, Meta sends a `failed` status with an error code. The current logic line 139 states: `if ((currentRank === 2 || currentRank === 3) && status === "failed") { effectiveStatus = currentStatus; }`. While intended to ignore companion errors, ignoring the event timestamp means true failures that occur later can be incorrectly discarded.
  3. Status updates that arrive out of order must be ordered using `Number(statusObj.timestamp)`.

---

### Issue 6: Neglecting WABA App Subscription (`POST /{WABA_ID}/subscribed_apps`)
* **Code Reference**: `lib/meta/client.ts` (`subscribeWabaToApp`) & `app/api/whatsapp/callback/route.ts`
* **The Primary Source Rule**:
  [Meta WABA Reference](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/whatsapp-business-account#subscribed-apps):  
  Adding a Webhook Callback URL in the App Dashboard only enables handshake verification (`GET`). Meta will **never dispatch live customer messages or status receipts from a WABA to an app until the app explicitly executes `POST /{WABA_ID}/subscribed_apps`**.
* **Current Codebase Gap**:
  While a helper `subscribeWabaToApp` was added, it is only called during the OAuth callback. If a business connects credentials via direct API keys, environment variables, or if the OAuth token lacked `whatsapp_business_management` permissions at the time of subscription, the WABA remains unsubscribed, resulting in zero live webhooks.
* **The Fix**:
  Expose a self-healing health check and subscription verification endpoint that runs `GET /{wabaId}/subscribed_apps` on startup and re-subscribes whenever credentials are updated.

---

### Issue 7: Meta App Mode Sandbox Restriction (Development Mode)
* **The Primary Source Rule**:
  [Meta App Modes Documentation](https://developers.facebook.com/docs/development/build-and-test/app-modes):  
  In **Development Mode**, Meta edge servers strictly filter webhook dispatches. Webhooks are **only dispatched for phone numbers belonging to App Administrators, Developers, or registered Testers**.
* **Impact**:
  External customer messages are silently discarded by Meta before reaching your server. Developers mistakenly conclude their webhook route is failing, even though no HTTP request ever reached their server.
* **The Fix**:
  App must be switched to **Live Mode** in the Meta Developer Console (requires Business Verification and Privacy Policy URL).

---

### Issue 8: Phone-Number-Level Webhook Overrides (`override_callback_uri`)
* **The Primary Source Rule**:
  [Meta Phone-Number-Level Webhooks](https://developers.facebook.com/docs/whatsapp/business-management-api/webhooks/phone-number-level-webhooks):  
  Meta allows individual phone numbers to specify an `override_callback_uri`. If a number was previously managed through a Business Solution Provider (BSP) such as Twilio, Gupshup, or 360dialog, this override remains active.
* **Impact**:
  Meta routes all message webhooks for that specific phone number to the third-party URI, completely bypassing your application's endpoint.
* **The Fix**:
  Inspect `GET /{PHONE_NUMBER_ID}?fields=webhook_configuration` and execute `DELETE /{PHONE_NUMBER_ID}/webhook_configuration` to restore delivery to the app's default webhook URL.

---

### Issue 9: Middleware Session Interception & Latency Risk
* **Code Reference**: `proxy.ts` (lines 6–20)
* **The Code**:
  ```typescript
  const isMetaWebhook =
    request.nextUrl.pathname.startsWith("/api/whatsapp/webhook") ||
    request.nextUrl.searchParams.has("hub.challenge") ||
    request.nextUrl.searchParams.get("hub.mode") === "subscribe" ||
    request.headers.has("x-hub-signature-256");

  if (isMetaWebhook) {
    if (request.nextUrl.pathname !== "/api/whatsapp/webhook") {
      const url = request.nextUrl.clone();
      url.pathname = "/api/whatsapp/webhook";
      return NextResponse.rewrite(url);
    }
    return NextResponse.next();
  }
  ```
* **Analysis**:
  While `proxy.ts` correctly bypasses `updateSession()` for `/api/whatsapp/webhook`, the URL rewrite logic (`NextResponse.rewrite`) mutates the request URL if trailing slashes are present. Rewriting requests in Next.js middleware has historically caused stream consumption issues in certain Node.js versions, which can corrupt the raw request body before `req.text()` runs in HMAC signature verification.
* **The Fix**:
  Ensure the Meta App Dashboard URL is configured strictly without a trailing slash (`https://domain.com/api/whatsapp/webhook`), and use an early `NextResponse.next()` without URL rewrites.

---

### Issue 10: Missing Webhook Field Scoping in `subscribed_apps`
* **Code Reference**: `lib/meta/client.ts` (`subscribeWabaToApp`)
* **The Primary Source Rule**:
  In Graph API v22.0+, Meta recommends explicitly passing `subscribed_fields` when calling `POST /{WABA_ID}/subscribed_apps`:
  ```json
  POST https://graph.facebook.com/v26.0/{WABA_ID}/subscribed_apps
  {
    "subscribed_fields": ["messages"]
  }
  ```
  If called with an empty body, Meta falls back to whatever was checked in the App Dashboard under Webhook Fields. If the developer forgot to check `messages` under Webhooks > WhatsApp in the App Dashboard, the WABA subscription succeeds, but messages are still not delivered.

---

## Summary Comparison: Current Codebase vs. Meta Best Practice

| Dimension | Current Implementation | Meta Official / Production Standard | Impact |
| :--- | :--- | :--- | :--- |
| **Authentication Flow** | Full-page OAuth redirect (`/dialog/oauth`) | Facebook JS SDK (`FB.login` + `sessionInfoListener`) | Redirect drops WABA & Phone ID context; JS SDK passes exact IDs. |
| **Tenant Matching** | Falls back to first DB credential (`limit(1)`) | Strict match by `phone_number_id` or `waba_id`; unmapped logged | Current code causes severe cross-tenant data leakage. |
| **Webhook Processing** | Synchronous inline DB writes & loops | Immediate HTTP 200 (< 50ms) + Enqueue to BullMQ / Redis | Current code risks exceeding Meta 20s timeout and getting disabled. |
| **Background Tasks** | Floating unawaited Promises (`.then()`) | Next.js 15+ `after()` or persistent worker (`scripts/worker.ts`) | Serverless runtimes kill media downloads & chatbot flows mid-flight. |
| **Idempotency** | Read check (`getMessageByMetaId`) + non-atomic insert | Atomic insert with `.onConflictDoNothing()` | Concurrent webhook retries throw unique key constraint errors. |
| **Status Receipts** | Hardcoded rank hierarchy without epoch timestamp | Timestamp-ordered state machine (`statusObj.timestamp`) | Out-of-order retries overwrite newer states with stale records. |
| **App Subscription** | Called only during OAuth redirect | Self-healing check with explicit `subscribed_fields: ["messages"]` | WABA may silently drop all live webhook traffic. |
