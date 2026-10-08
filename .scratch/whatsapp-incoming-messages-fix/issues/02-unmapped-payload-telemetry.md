# 02: Unmapped Inbound Payload Telemetry and Diagnostic Alerting

**What to build:** When Meta delivers an incoming message payload for a Phone Number ID or WABA ID that cannot be resolved to any registered tenant credentials in the database, the system returns HTTP 200 to satisfy Meta's strict 20-second delivery SLA while immediately publishing a structured diagnostic event via real-time websockets and logging the unmapped IDs. Developers and tenants can immediately identify why messages from sandbox test numbers or unconfigured phone numbers are not appearing in their inbox.

**Blocked by:** 01 (Resilient Webhook Security and Signature Sanitization)

**Status:** resolved

- [x] Webhook route safely inspects incoming `metadata.phone_number_id` and entry `waba_id`.
- [x] If no tenant business credential matches the incoming IDs and no active fallback credential exists, the route captures the unmapped `phoneNumberId`, `displayPhoneNumber`, and `wabaId`.
- [x] An unmapped payload diagnostic event is emitted via real-time WebSocket (`account:status` or `diagnostic:alert`) to connected tenant sessions.
- [x] A structured, high-visibility server log is written indicating the unmapped phone number ID and recommending configuration in the dashboard.
- [x] The webhook returns an HTTP 200 OK acknowledgment (`{ received: true }`) to Meta within < 100ms, preventing Meta retry backoffs or webhook disabling.
- [x] Automated integration tests verify that unmapped payloads do not crash the route, return HTTP 200, and trigger expected diagnostic telemetry.
