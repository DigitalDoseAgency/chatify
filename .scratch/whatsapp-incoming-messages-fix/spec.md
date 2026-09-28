# Spec: WhatsApp Inbound Webhook Reliability and Diagnostic Pipeline

Status: implemented

## Problem Statement

Tenants and businesses using the WhatsApp SaaS Portal report that while outbound marketing campaigns and direct messages transmit successfully, and the Meta App Dashboard displays a green verified checkmark for the Webhook Callback URL, incoming messages sent by customers fail to appear in their portal inbox.

From the tenant's perspective:
1. When prospective or existing customers message the business WhatsApp phone number, the incoming messages are completely missed. The customer sees sent or delivered checkmarks in their mobile WhatsApp client, but no conversation or message record is created in the portal dashboard, no real-time notification is received, and automated flow/AI responses fail to trigger.
2. The Meta App Dashboard "Test Webhook" button displays a misleading green success checkmark because it fires a mock console event that does not validate whether the live WhatsApp Business Account (WABA) is subscribed to the application or whether the app is in Development Mode versus Live Mode.
3. If an incoming message cannot be matched to a tenant's registered business credentials (such as during sandbox testing or when phone number IDs differ), the webhook route currently discards the event into a silent black hole while returning HTTP 200 to Meta, leaving the tenant and developer with no actionable diagnostics or visibility into why their messages disappeared.

---

## Solution

Implement an end-to-end inbound webhook hardening and diagnostic verification pipeline that ensures 100% reliable ingestion of incoming customer messages and provides proactive health diagnostics for administrators and tenants:

1. **Robust Webhook Signature & Environment Normalization**:
   - Resilient HMAC-SHA256 signature verification that automatically strips surrounding single or double quotes and whitespace from the configured application secret, preventing invalid 401 rejections in production environments.

2. **Tenant Credential Resolution & Fallback Telemetry**:
   - Enhanced multi-tenant credential resolution matching incoming events against Phone Number ID, WABA ID, and active connected business credentials.
   - Comprehensive error alerting when an inbound payload arrives from a phone number or WABA that cannot be mapped to any tenant, surfacing structured diagnostic events in real time rather than silently discarding customer inquiries.

3. **WABA Webhook Subscription Health & Self-Healing Diagnostics**:
   - An automated diagnostic check engine that queries the Meta Graph API to verify whether the WABA has actively subscribed the app to receive live events (`GET /{WABA_ID}/subscribed_apps`).
   - A one-click or automated subscription trigger (`POST /{WABA_ID}/subscribed_apps`) that immediately attaches the WABA to the app upon business credential connection or credential update, eliminating the primary cause of silent webhook delivery failures.

4. **Phone Registration & Webhook Mode Preflight Verification**:
   - Preflight inspection of the business phone number status (`CONNECTED` vs `UNVERIFIED` / `RESTRICTED`) and detection of conflicting phone-level callback overrides (`override_callback_uri`) from previous BSPs (such as Twilio, Wati, or Intercom).
   - Clear diagnostic status reporting indicating whether the Meta App is operating in Development Mode (which blocks incoming messages from real WhatsApp users) or Live Mode.

5. **Idempotent Ingestion & Fast Acknowledgment**:
   - Guaranteed message ingestion with strict idempotency guards based on the Meta message identifier (`wamid`).
   - Preservation of the non-blocking execution architecture ensuring an HTTP 200 OK acknowledgment is returned to Meta within milliseconds, well inside the strict 20-second Meta Cloud API timeout threshold.

---

## User Stories

### Tenant & Agent User Stories

1. As a tenant business owner, I want incoming WhatsApp messages from customers to reliably appear in my inbox within milliseconds, so that my team can respond to inquiries without delay.
2. As a tenant business owner, I want customer profile names sent in the webhook payload to automatically populate or update the contact directory, so that my team knows who is reaching out.
3. As a live support agent, I want incoming customer messages to trigger real-time audio and visual notifications on my dashboard, so that I don't miss urgent customer inquiries.
4. As a tenant business owner, I want inbound messages to trigger automated conversational flows or AI fallback assistance immediately, so that customers receive instant answers even outside business hours.
5. As a tenant business owner, I want incoming messages containing rich media (images, audio voice notes, videos, documents, and stickers) to be cleanly captured and displayed in the chat stream, so that our team has complete context.
6. As a tenant business owner, I want customer message reactions (emojis) to attach directly to existing message bubbles rather than generating extraneous new chat messages, so that conversation history remains clean and readable.
7. As a tenant business owner, I want customer interactive button taps and list selections to route smoothly into flow execution nodes, so that self-service automations proceed without interruption.
8. As a customer messaging a business, I want to receive an immediate automated or agent response, so that I know my inquiry has been received.
9. As a customer, I want to reply to specific previous messages (quoted context), so that the business agent understands the exact product or question I am referring to.
10. As a customer, I want to send my location or shared contact cards to the business, so that the agent can assist me with local services.

### Administrator & Diagnostic User Stories

11. As a platform administrator, I want a diagnostic tool in the settings dashboard that verifies whether our Meta App is actively subscribed to the WABA (`subscribed_apps`), so that I can instantly detect why incoming messages might not be flowing.
12. As a platform administrator, I want a one-click "Repair Subscription" action that calls `POST /{WABA_ID}/subscribed_apps`, so that I can resolve webhook routing disconnections without writing custom curl commands.
13. As a platform administrator, I want the system to automatically invoke `POST /{WABA_ID}/subscribed_apps` whenever a new business credential is saved or reconnected, so that human configuration error is prevented.
14. As a platform administrator, I want a clear warning banner if the Meta App is detected to be in Development Mode, so that I know external customer messages will be suppressed until the app is made Live.
15. As a platform administrator, I want the system to verify that the business phone number status is `CONNECTED` and not `RESTRICTED` or `UNVERIFIED`, so that registration issues are caught immediately.
16. As a platform administrator, I want the system to inspect the phone number for legacy `override_callback_uri` settings, so that previous provider redirects can be identified and cleared.
17. As a platform administrator, I want the webhook signature validator to tolerate quotes or whitespace in environment variable configuration, so that accidental formatting errors in production do not break message ingestion with 401 errors.
18. As a platform administrator, I want unmatched webhook payloads (where Phone Number ID or WABA ID does not match any registered tenant) to log structured, high-visibility alerts with the unmapped IDs, so that configuration mismatches can be diagnosed in seconds.
19. As a platform administrator, I want the webhook endpoint to acknowledge Meta with HTTP 200 within 200ms regardless of external media download latency, so that Meta never pauses or disables our webhook subscription due to timeouts.
20. As a platform administrator, I want repeated webhook retries from Meta to be safely deduplicated via idempotency checks, so that duplicate database rows and redundant flow triggers are never generated.

---

## Implementation Decisions

### Decision 1: Automatic WABA Subscription on Credential Setup & Sync
- Whenever a tenant connects or updates their WhatsApp Business credentials (saving their WABA ID and Access Token), the platform will proactively dispatch a registration request to the Meta Graph API endpoint `/{WABA_ID}/subscribed_apps`.
- A dedicated subscription management interface will expose methods to check current subscription status (`checkWabaSubscriptionStatus`) and repair subscription (`subscribeWabaToApp`).
- If an existing credential is found to have an empty or invalid subscription list, the system will log an actionable warning and provide a self-healing trigger.

### Decision 2: Resilient Webhook Signature Verification
- The signature verification routine in the messaging security module will sanitize the configured App Secret prior to generating the HMAC-SHA256 digest:
  - Trim surrounding whitespace.
  - Strip surrounding single (`'`) or double (`"`) quotes that may be injected by `.env` file parsers or deployment environments.
  - If no secret is configured in development, allow requests while emitting a visible warning. In production, enforce strict constant-time comparison (`crypto.timingSafeEqual`).

### Decision 3: Unmatched Tenant Inbound Payload Telemetry
- When an inbound webhook payload arrives containing valid WhatsApp messages, but the `phone_number_id` or `waba_id` fails to match any registered tenant credentials in the database:
  - The endpoint will continue to return HTTP 200 to satisfy Meta's ingestion SLA and avoid endless retry storms.
  - The system will emit a structured system event and persistent diagnostic log specifying the unmapped `phone_number_id`, `display_phone_number`, and `waba_id`.
  - The diagnostic log will be accessible via the admin/settings dashboard so developers can instantly identify if a test number was used or if the database contains a typo.

### Decision 4: Phone Number Health & Registration Preflight Verification
- The credential verification routine will query the phone number node on Meta Graph API to verify:
  - Phone number `status` (`CONNECTED`, `UNVERIFIED`, `PENDING`).
  - `code_verification_status`.
  - Existing `webhook_configuration` to ensure no third-party `override_callback_uri` is capturing inbound traffic.
- If an override is detected, the UI will warn the user and offer an action to remove the override.

### Decision 5: Preserved Idempotency and High-Concurrency Execution
- The webhook route handler will retain its non-blocking architecture:
  - Parse the raw request text once for HMAC validation and JSON decoding.
  - Check message idempotency against existing `meta_message_id` records before initiating database mutations.
  - Dispatch media downloads, flow router evaluations, and Socket.IO/Redis event emissions asynchronously.
  - Immediately return an HTTP 200 OK JSON response (`{ received: true }`) to Meta within < 100ms.

---

## Testing Decisions

### What Makes a Good Test
- Tests must exclusively evaluate external, observable behavior rather than internal private variables or implementation details:
  - For incoming webhooks: Given an HTTP request (GET handshake or POST message event), assert the HTTP status code, returned response headers/body, database records created (contacts, conversations, messages), and dispatched real-time events.
  - For diagnostic utilities: Given mock Graph API responses, assert the parsed diagnostic status (`subscribed`, `missing_subscription`, `connected_phone`, `override_detected`).
- Tests must never make live outbound network calls to Meta in automated CI suites; all Meta Graph API and webhook payloads must use canonical mock fixtures aligned with official Meta Cloud API v22.0+ specifications.

### Modules Under Test
- **Webhook Inbound Orchestration**: Test the entire end-to-end webhook handler with complete Meta payload envelopes (text, reactions, media, interactive replies, locations, contacts, and envelope errors).
- **Webhook Handshake & Security**: Test the `GET` verification challenge and `POST` signature validation with valid, malformed, quoted, and mismatched secret keys.
- **Diagnostic & Subscription Helpers**: Test the WABA subscription inspector and phone health verification routines.
- **Multi-Tenant Routing**: Test credential lookup matching by Phone ID, WABA ID, and unmatched fallback alerting.

### Prior Art in the Codebase
- `tests/webhook/webhook-orchestration-e2e.test.ts`: End-to-end route testing using `bun:test` with mocked database queries and spies.
- `tests/webhook/webhook-inbound-edge-cases.test.ts`: Edge cases for media, reactions, and unknown message types.
- `tests/webhook/message-status-progression.test.ts`: State machine testing for status receipts.

---

## Out of Scope

1. **Meta Embedded Signup OAuth Flow**: Re-architecting the entire Meta OAuth / Embedded Signup UI flow is out of scope. The diagnostic pipeline operates on saved WABA credentials regardless of whether they were entered manually or generated via embedded signup.
2. **On-Premises WhatsApp Business API Support**: Only Meta WhatsApp Cloud API is supported. On-Premises Docker-based core/web app installations are out of scope.
3. **Modifying Meta Business Verification Requirements**: The platform cannot bypass Meta's requirement for Business Verification or Privacy Policy URLs to switch an app from Development to Live mode; the system will only detect and display this status to the user.

---

## Further Notes

- **Primary Source Documentation**: The specifications and expected payload schemas follow official Meta documentation cited in `docs/research/meta-whatsapp-webhook-inbound-troubleshooting.md`.
- **Meta API Versioning**: All Graph API calls in this pipeline adhere to Graph API `v22.0` (with forward compatibility through `v26.0`).
