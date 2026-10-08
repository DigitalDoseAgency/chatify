# 01: Eliminate Cross-Tenant Fallback & Enforce Strict Webhook Isolation

**What to build:** When an inbound WhatsApp message or status delivery receipt arrives for a Phone Number ID or WABA ID that does not match any registered business credential, the system logs structured diagnostic telemetry and acknowledges Meta with HTTP 200 (to satisfy Meta's SLA and prevent retry storms). It strictly eliminates the arbitrary fallback that assigns unmapped incoming messages to the first business credential in the database, guaranteeing complete multi-tenant privacy and zero cross-tenant data leakage.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Remove the fallback query that retrieves the first arbitrary credential from `business_credentials` when an incoming payload cannot be resolved by Phone Number ID or WABA ID.
- [x] Inbound webhooks for unmapped phone number IDs or WABA IDs return HTTP 200 OK to Meta without creating any contact, conversation, or message record in the database.
- [x] Unmapped payloads trigger structured, high-visibility diagnostic logging and a realtime diagnostic event containing the unmapped Phone Number ID, display phone number, and WABA ID.
- [x] Valid webhooks matching a registered tenant's Phone Number ID or WABA ID continue to resolve the correct tenant user ID and process normally.
- [x] Automated regression tests verify that unmapped payloads do not touch or contaminate existing tenant conversations or contacts.
