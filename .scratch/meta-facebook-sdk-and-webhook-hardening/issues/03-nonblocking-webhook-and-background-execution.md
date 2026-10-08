# 03: Non-Blocking Webhook Acknowledgment (< 50ms) & Guaranteed Background Execution

**What to build:** Inbound Meta webhook requests are acknowledged with HTTP 200 in under 50ms to strictly comply with Meta's 20-second timeout SLA and prevent retry storms during heavy marketing campaigns. Downstream media downloads, chatbot flow routing, and automated order confirmations are executed within guaranteed runtime execution contexts rather than dangling unawaited promises, ensuring that serverless runtime terminations do not abort media processing or chatbot replies mid-flight.

**Blocked by:** 02: Atomic Idempotent Ingestion & Timestamp-Aware Status Machine

**Status:** resolved

- [x] Incoming webhook POST requests validate HMAC signatures and envelope structure, then immediately return HTTP 200 OK without waiting on slow sequential database loops or media fetches.
- [x] Batch status updates (containing multiple status objects) are processed asynchronously without blocking the initial HTTP response.
- [x] Downstream conversational flow routing (`routeInboundCustomerMessage`) is executed within guaranteed execution contexts so bot replies reliably trigger and complete in serverless/containerized deployments.
- [x] Inbound media asset downloads (`downloadMetaMedia`) run within guaranteed execution contexts so media attachments are fully downloaded, stored, and attached without truncation or null URLs.
- [x] Automated order replies and confirmation text messages dispatch reliably without delaying the webhook response.
- [x] Automated benchmark/tests verify that the webhook route acknowledges incoming payloads within < 100ms.
