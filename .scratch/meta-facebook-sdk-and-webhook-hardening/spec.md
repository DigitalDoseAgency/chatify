# Spec: Meta Facebook JavaScript SDK Embedded Signup & Webhook Pipeline Hardening

Status: resolved

## Problem Statement

Businesses and administrators using this WhatsApp Business portal face two major hurdles that disrupt onboarding and live messaging reliability:

1. **Friction and Account Misalignment during Authentication**:  
   Connecting a WhatsApp Business Account currently requires a full-page browser redirect to Facebook OAuth. This full-page redirect forces users away from the application, breaks client context, and fails to return the exact WhatsApp Business Account (WABA) ID and Phone Number ID that the user selected or created during onboarding. As a result, the server must query multiple Graph API endpoints to guess which WABA and phone number belong to the user, creating onboarding failures whenever a business owns multiple accounts or numbers.

2. **Inbound Webhook Failures, Data Contamination, and Timeout Vulnerabilities**:  
   The current webhook processing pipeline contains critical structural vulnerabilities:
   - **Cross-Tenant Data Leakage**: When an incoming webhook payload arrives for an unrecognized phone number or WABA, the system falls back to selecting the first credential in the database and assigns the message and customer to that unrelated business.
   - **Meta 20-Second Timeout SLA Violations**: All database queries, contact creations, conversation updates, and batch status receipt updates run synchronously inside the incoming HTTP POST request. Under heavy load or batch status deliveries, the endpoint risks exceeding Meta's timeout, causing Meta to initiate an exponential retry storm and eventually disable the webhook.
   - **Serverless Dangling Promise Abortions**: Downstream chatbot routing and media downloads run as unawaited floating promises right before the HTTP 200 response is dispatched. In modern serverless and containerized runtimes, these background operations are terminated or frozen as soon as the response closes, causing missing media downloads and silent chatbot failures.
   - **Database Crashes on Concurrent Retries**: Concurrent duplicate webhook deliveries bypass the in-memory read check and trigger PostgreSQL unique constraint violations when inserting into the messages table.
   - **Silent Drops in Development Mode & Third-Party Overrides**: External customer messages are silently suppressed by Meta's edge servers when apps are in Development Mode or when legacy third-party provider overrides remain attached to the phone number, leaving tenants with no clear diagnostic visibility.

---

## Solution

Build an integrated, enterprise-grade solution that replaces full-page redirects with the official **Meta Facebook JavaScript SDK Embedded Signup flow** and completely hardens the **WhatsApp Webhook Ingestion Engine**:

1. **Facebook JavaScript SDK & WhatsApp Embedded Signup**:
   - Asynchronously load and initialize the Facebook JavaScript SDK with Meta Graph API version support.
   - Provide an in-app WhatsApp connection modal using `FB.login` configured with Meta Login Configuration ID, `response_type: 'code'`, and the WhatsApp Embedded Signup feature.
   - Attach a secure cross-origin window message listener (`sessionInfoListener`) that validates incoming messages from `https://www.facebook.com` and extracts the exact `waba_id` and `phone_number_id` emitted upon flow completion.
   - Coordinate the frontend state between the authorization code and session metadata, submitting them to a dedicated backend exchange endpoint.
   - Automatically exchange the authorization code for a long-lived access token, save the verified credentials, and immediately invoke the WABA webhook subscription edge.

2. **Webhook Ingestion Pipeline Hardening**:
   - **Eliminate Arbitrary Credential Fallback**: Require strict matching by Phone Number ID or WABA ID. Unmapped payloads will be safely acknowledged with HTTP 200 to satisfy Meta's SLA, but quarantined and surfaced in a structured diagnostic feed without contaminating any tenant's data.
   - **Decoupled Fast Acknowledgment (< 50ms)**: Decouple webhook receipt from heavy business processing. Validate the HMAC-SHA256 signature, acknowledge Meta with HTTP 200 immediately, and dispatch processing to a reliable background queue or execution context.
   - **Guaranteed Background Execution**: Ensure all media downloads and automated chatbot routing tasks complete reliably using guaranteed background execution primitives rather than dangling floating promises.
   - **Atomic Idempotent Ingestion**: Enforce atomic database inserts with conflict avoidance on message identifiers to gracefully absorb concurrent duplicate deliveries without unique constraint crashes.
   - **Timestamp-Aware Monotonic Status Machine**: Ensure status updates (sent, delivered, read, failed) evaluate event epoch timestamps alongside status hierarchy to prevent out-of-order retries from overwriting newer states.
   - **Self-Healing WABA App Subscription & Diagnostics**: Ensure WABA subscription requests explicitly specify subscribed fields (`messages`) and provide self-healing diagnostics to inspect and clear conflicting phone-number-level callback overrides.

---

## User Stories

### Tenant Onboarding & Facebook SDK User Stories

1. As a business owner, I want to connect my WhatsApp Business Account directly through an in-page popup modal without being redirected away from the portal, so that I maintain full context and complete onboarding smoothly.
2. As a business owner, I want the onboarding popup to allow me to create a new WABA or select an existing WABA and verified phone number, so that I can set up my business line without technical assistance.
3. As a business owner, I want the application to automatically capture the exact WABA ID and Phone Number ID I selected in the popup, so that my account credentials match my exact business identity.
4. As a business owner, I want the connection process to automatically subscribe my WABA to the portal's webhook pipeline, so that I can immediately start sending and receiving live WhatsApp messages without manual API calls.
5. As a business owner, I want to receive clear visual feedback and helpful error guidance if I close or cancel the Embedded Signup popup before completion, so that I understand what went wrong.
6. As a business owner, I want my session token to be automatically converted to a 60-day long-lived access token, so that I do not have to reconnect my account every hour.
7. As a business owner, I want to disconnect my WhatsApp credentials cleanly from the settings dashboard whenever needed, so that I can re-link or switch accounts securely.
8. As a business owner with multiple WhatsApp Business Accounts, I want the system to link only the specific account I authorized in the popup, so that other business accounts in my Meta portfolio remain unaffected.
9. As a business owner, I want my display phone number, verified business name, and messaging tier to synchronize into the portal immediately upon completing Embedded Signup, so that my dashboard accurately reflects my account limits.

### Customer & Messaging Reliability User Stories

10. As a customer messaging a business on WhatsApp, I want my messages and questions to be ingested and routed to the business inbox instantly, so that my inquiry is addressed without delay.
11. As a customer, I want to send photos, voice notes, documents, and videos to the business, and have them reliably displayed to the support agent, so that I can share necessary proof or details.
12. As a customer, I want automated chatbot flows to trigger reliably on my incoming messages at any time of day, so that I receive immediate answers even when live agents are unavailable.
13. As a customer, I want my emoji reactions and button selections to be processed accurately, so that my interactive choices guide the conversation correctly.
14. As a customer, I want message delivery receipts (sent, delivered, and read checkmarks) to update accurately on my phone, so that I know when the business has received and viewed my message.

### Multi-Tenant Isolation & Security User Stories

15. As a platform administrator, I want messages arriving from unmapped or unknown WhatsApp phone numbers to be quarantined in diagnostic logs rather than linked to an arbitrary tenant, so that tenant data and customer privacy are strictly preserved.
16. As a platform administrator, I want cryptographic HMAC-SHA256 signature verification to be strictly enforced on all incoming webhook requests in production, so that forged or unauthorized payloads are rejected.
17. As a platform administrator, I want the webhook signature validator to handle configuration formatting differences (such as quotes or extra whitespace in environment secrets) gracefully, so that production deployments do not fail due to environment parsing quirks.
18. As a tenant business, I want full data isolation ensuring that my incoming messages, conversations, and contact directories are strictly invisible to any other tenant on the platform.

### High-Throughput Webhook Processing & Concurrency User Stories

19. As a platform administrator, I want the webhook endpoint to return an HTTP 200 OK acknowledgment to Meta within 50 milliseconds, so that our service comfortably meets Meta's 20-second timeout SLA under all conditions.
20. As a platform administrator, I want heavy database mutations and batch status updates to be processed asynchronously, so that large broadcast campaign delivery receipts do not cause webhook timeouts.
21. As a platform administrator, I want concurrent duplicate webhooks for the same message identifier to be absorbed idempotently without throwing database constraint errors, so that retry traffic does not crash worker pipelines.
22. As a platform administrator, I want out-of-order status receipts to be reconciled using event epoch timestamps and monotonic rank guards, so that delayed retries cannot regress a message from "read" back to "sent".
23. As a platform administrator, I want background media downloads to run within guaranteed execution contexts so that serverless runtime shutdowns do not leave messages with broken or missing media attachments.
24. As a platform administrator, I want automated conversational flow routing to execute within guaranteed execution contexts, so that customer-facing bot responses are never aborted mid-flight.

### Diagnostic & Operational Telemetry User Stories

25. As a platform administrator, I want a diagnostic tool that inspects whether the Meta App is in Development Mode versus Live Mode, so that I can explain why external non-role phone numbers are blocked by Meta.
26. As a platform administrator, I want an automated check that queries `GET /{WABA_ID}/subscribed_apps` to verify active webhook subscriptions, with a self-healing action to re-subscribe if the link is broken.
27. As a platform administrator, I want an inspection tool that checks if a phone number has a conflicting `override_callback_uri` left over from a previous provider, with a one-click action to remove the override.
28. As a platform administrator, I want incoming unmapped payload warnings to surface in real-time telemetry events, so that onboarding misconfigurations can be pinpointed within seconds.
29. As a platform administrator, I want structured JSON logging for all webhook stages (handshake, tenant resolution, deduplication, status receipt, and routing), so that production incidents can be traced end-to-end.

---

## Implementation Decisions

### Decision 1: Facebook JavaScript SDK Integration & Client Flow
- **SDK Loading**: Introduce a dedicated client SDK component that injects the official Meta JavaScript SDK (`connect.facebook.net/en_US/sdk.js`) using asynchronous script loading.
- **Initialization**: Initialize `window.FB.init` with the configured Meta Application ID, cookie persistence enabled, XFBML enabled, and Graph API version `v26.0`.
- **Embedded Signup Trigger**: The connection button initiates `FB.login` passing the Meta Login Configuration ID (`config_id`), `response_type: 'code'`, `override_default_response_type: true`, and the `whatsapp_embedded_signup` feature flag under `extras` with `sessionInfoVersion: '3'` (with forward compatibility for version '4').
- **Message Listener (`sessionInfoListener`)**: Register a window message listener filtering strictly for origins `https://www.facebook.com` and `https://web.facebook.com`. The listener parses the `WA_EMBEDDED_SIGNUP` event payload to extract `waba_id`, `phone_number_id`, and `current_step`.
- **State Coordination**: A client coordinator manages the race condition between the `FB.login` callback (which returns the authorization code) and the `sessionInfoListener` (which receives account metadata). Once both are acquired, it submits the payload to the server.

### Decision 2: Backend Embedded Signup Endpoint Contract
- A dedicated server route (`/api/whatsapp/embedded-signup`) accepts the verified client payload:
  - Input: `{ code: string, wabaId?: string, phoneNumberId?: string }`
  - Authentication: Requires a valid authenticated session belonging to the tenant.
  - Processing:
    1. Exchanges authorization code for user access token via Graph API.
    2. Upgrades the token to a 60-day long-lived access token.
    3. Resolves phone number details (display number, verified name, quality score) if not provided.
    4. Automatically invokes `POST /{wabaId}/subscribed_apps` with `subscribed_fields: ["messages"]`.
    5. Persists the credentials in the database for the authenticated tenant.
  - Output: `{ success: true }` or `{ success: false, error: string }`.

### Decision 3: Removal of Single-Tenant Credential Fallback (Zero Cross-Tenant Leakage)
- The webhook tenant resolution logic will strictly match incoming events by `metadata.phone_number_id` or `entry.id` (WABA ID) against the credentials table.
- **The arbitrary fallback (`db.select().from(businessCredentials).limit(1)`) is completely removed.**
- Payloads that cannot be matched to any registered tenant will emit a structured unmapped payload diagnostic log and return HTTP 200 to satisfy Meta's SLA, but will never attach messages, contacts, or conversations to an arbitrary user.

### Decision 4: High-Throughput Non-Blocking Webhook Ingestion (< 50ms ACK)
- Incoming POST webhooks will immediately:
  1. Validate the `X-Hub-Signature-256` header against the sanitized App Secret.
  2. Parse and validate the JSON envelope structure.
  3. Acknowledge Meta with `NextResponse.json({ received: true }, { status: 200 })` in under 50 milliseconds.
- Heavy operations (contact creation, conversation snippet updates, batch status updates, automated flow routing) are decoupled from the HTTP response handler and executed in an asynchronous background pipeline or job queue.

### Decision 5: Elimination of Serverless Dangling Promises
- Background operations (downstream chatbot routing, automated order confirmation replies, and media asset downloads) must not run as floating unawaited promises right before the HTTP response.
- Background tasks will be orchestrated via serverless execution lifecycles (such as Next.js server lifecycle functions or persistent queue workers), guaranteeing that media downloads and chatbot responses complete even after the HTTP acknowledgment has been delivered.

### Decision 6: Atomic Idempotent Ingestion on Message Identifiers
- In the message persistence layer, message creation queries will use atomic insert statements with conflict avoidance (`onConflictDoNothing` targeting `meta_message_id`).
- When a concurrent duplicate webhook arrives, the duplicate insert will resolve cleanly without throwing a PostgreSQL unique key constraint violation, eliminating unhandled exceptions in the worker pipeline.

### Decision 7: Timestamp-Aware Monotonic Status Machine
- In `updateMessageStatus`, incoming delivery receipt updates will record and compare the Meta event epoch timestamp (`statusObj.timestamp`) against previously stored status metadata.
- If a late or retried status update arrives with an older epoch timestamp than the current record, it will not downgrade the recorded status, ensuring timeline accuracy across multi-device deliveries.

### Decision 8: Subscription Health & Override Clearing
- The WABA subscription helper will pass `subscribed_fields: ["messages"]` to ensure Meta registers message events regardless of developer console defaults.
- Diagnostic tools will expose methods to query `GET /{PHONE_NUMBER_ID}?fields=webhook_configuration` and execute `DELETE /{PHONE_NUMBER_ID}/webhook_configuration` to remove conflicting third-party provider overrides.

---

## Testing Decisions

### What Makes a Good Test
- Tests must verify observable system behavior from the outside (black-box testing) rather than internal implementation details.
- Tests must exercise realistic Meta Graph API payloads and verify that:
  - Valid signatures pass and invalid signatures fail.
  - Incoming messages create correct contacts, conversations, and message records with proper tenant isolation.
  - Unmapped payloads return HTTP 200 without creating records for existing tenants.
  - Duplicate webhooks do not throw database exceptions or create duplicate records.
  - Embedded Signup endpoint correctly exchanges codes and triggers WABA subscriptions.

### Modules to Test
1. **Facebook SDK Embedded Signup API Route**:
   - Test code exchange, token upgrade, WABA auto-subscription, and credential persistence.
   - Test rejection of unauthenticated or missing-code requests.
2. **Webhook Ingestion & Multi-Tenant Routing**:
   - Test signature verification with quoted and trimmed secrets.
   - Test strict tenant mapping (verifying that unmapped payloads do NOT mutate any tenant's data).
   - Test concurrent retry idempotency on `meta_message_id`.
   - Test status progression with out-of-order timestamps.
3. **Diagnostic & Telemetry Services**:
   - Test detection of phone-number-level callback overrides and app subscription status reporting.

### Testing Seams
- **Primary Seam 1 (Webhook Ingestion)**: `POST /api/whatsapp/webhook` via `NextRequest` with mock HTTP headers and JSON bodies (matching existing tests in `tests/webhook/`).
- **Primary Seam 2 (Embedded Signup Exchange)**: `POST /api/whatsapp/embedded-signup` via `NextRequest` with mock authorization code payloads.
- **Primary Seam 3 (Database Query Idempotency)**: `createMessage` and `updateMessageStatus` queries tested directly against the database or mocked query layers.

### Prior Art in Codebase
- `tests/webhook/webhook-meta-v26-compliance.test.ts`: Tests Graph API v26.0 inbound payload structures and status receipts.
- `tests/webhook/message-status-progression.test.ts`: Tests status rank progression.
- `tests/webhook/webhook-orchestration-e2e.test.ts`: End-to-end simulation of incoming messages and status receipts.

---

## Out of Scope

1. **Meta Ads OAuth Flow Modifications**: Changes to the separate Meta Ads marketing OAuth connection (`app/api/ads/auth/connect/route.ts`) are out of scope; this spec strictly addresses WhatsApp Cloud API messaging and Embedded Signup.
2. **Legacy Twilio/Gupshup BSP Webhook Compatibility**: Support for non-Meta WhatsApp BSPs is out of scope; this spec focuses 100% on official Meta WhatsApp Cloud API.
3. **Visual Flow Builder Node Redesign**: Changes to visual flow canvas nodes or drag-and-drop UI are out of scope; only the flow router trigger execution lifecycle is addressed.
4. **Third-Party SMS/Email Gateways**: SMS fallback or email messaging pipelines are out of scope.

---

## Further Notes

- **Meta Embedded Signup Version Roadmap**: Meta has scheduled the deprecation of Embedded Signup `sessionInfoVersion` versions 2 and 3 by October 15, 2026. This implementation uses version 3 with the clean abstraction needed to transition directly to version 4 before the cutoff date.
- **Allowed Domains Configuration**: Prior to launching Embedded Signup in staging or production, the hosting domain (e.g. `https://portal.digitaldose.agency`) must be added to the **Allowed Domains for JavaScript SDK** under Meta App Dashboard -> Facebook Login for Business -> Settings.
