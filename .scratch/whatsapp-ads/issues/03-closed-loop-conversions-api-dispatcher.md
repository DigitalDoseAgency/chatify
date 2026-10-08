# 03: Closed-Loop Conversions API (CAPI) Dispatcher

**What to build:**
Build a server-to-server Conversions API client for Business Messaging that dispatches downstream conversion events (`Lead`, `Purchase`, `Schedule`, `Contact`) to Meta's Dataset `/events` endpoint. Attributes events directly to the original ad click using the stored `ctwa_clid` and SHA-256 hashed customer phone numbers. Add an intuitive "Mark as Converted" / "Report Conversion" drawer in the live chat sidebar allowing agents to trigger conversion events with optional order value and currency, closing the feedback loop to optimize Meta's ad delivery algorithm.

**Blocked by:** 02: Inbound Webhook Referral Ingestion and 72-Hour Free Window

**Status:** resolved

- [x] A dedicated CAPI service formats payloads strictly per Meta specifications (`action_source: "business_messaging"`, `messaging_channel: "whatsapp"`).
- [x] Customer phone numbers are formatted to E.164 and cryptographically hashed with SHA-256 before transmission.
- [x] If `ctwa_clid` is present on the conversation, it is attached to the CAPI `user_data` payload for 100% deterministic ad attribution.
- [x] An interactive modal or sidebar button in the live chat window lets agents trigger conversion events (`Qualified Lead`, `Completed Purchase`, `Scheduled Call`) with custom monetary values.
- [x] Dispatched conversion events are logged with timestamps and Meta API response statuses.
- [x] Actionable error feedback is displayed if the Dataset lacks WABA association (Error code 400).
