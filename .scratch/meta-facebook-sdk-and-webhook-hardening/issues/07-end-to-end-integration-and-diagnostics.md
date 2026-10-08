# 07: End-to-End Integration & Diagnostic Verification Suite

**What to build:** An end-to-end integration and diagnostic verification test suite validating the entire lifecycle: launching the in-page Embedded Signup dialog, storing verified credentials with auto-subscription to webhooks, receiving high-throughput live inbound messages without timeout, ensuring strict multi-tenant isolation, and idempotently absorbing duplicate webhook retries.

**Blocked by:** 03: Non-Blocking Webhook Acknowledgment (< 50ms) & Guaranteed Background Execution, 06: Backend Embedded Signup Token Exchange & Automated WABA Subscription

**Status:** resolved

- [x] End-to-end integration test simulating the client Embedded Signup flow (auth code + WABA ID + Phone Number ID exchange -> database persistence -> WABA subscription confirmation).
- [x] End-to-end webhook integration test sending multiple inbound message types (text, image, audio, interactive button, order) and asserting immediate HTTP 200 response.
- [x] Concurrency test simulating simultaneous identical webhook retries to verify atomic conflict resolution and zero PostgreSQL constraint errors.
- [x] Multi-tenant isolation test asserting that payloads with unmapped IDs return HTTP 200 and do not modify or leak into any registered tenant account.
- [x] Status receipt progression test verifying monotonic transition preserving event epoch timestamps across out-of-order deliveries.
- [x] Settings/manage dashboard UI verification confirming connected status and accurate WABA / Phone Number ID display.
