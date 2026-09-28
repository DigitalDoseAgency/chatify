# 05: End-to-End Inbound Message Ingestion Integration and Verification

**What to build:** Complete end-to-end integration test suite and validation verifying that an incoming WhatsApp customer message (text, media, reaction, interactive button reply) flows through the hardened webhook into the database, updates conversation and contact records, broadcasts via Socket.IO, triggers flows, and returns HTTP 200 within Meta's 20-second SLA.

**Blocked by:** 04 (WhatsApp Health and Webhook Diagnostic Dashboard Panel)

**Status:** resolved

- [x] End-to-end integration tests in `tests/webhook/` simulate authentic Meta Cloud API inbound payloads (text, images, reactions, button clicks).
- [x] Assert that new incoming messages create or update contacts, create or update conversations, and insert message records with correct `meta_message_id`.
- [x] Assert that duplicate Meta webhook deliveries are deduplicated via idempotency guards without re-executing business logic.
- [x] Assert that Socket.IO and Redis Pub/Sub events are dispatched to connected tenant agent clients.
- [x] Assert that the HTTP response returned to Meta is strictly HTTP 200 OK within < 200ms.
- [x] Assert that unmapped payloads and signature verification failures behave predictably according to the specification.
- [x] Run the complete test suite with `bun test` to confirm 100% green status.
