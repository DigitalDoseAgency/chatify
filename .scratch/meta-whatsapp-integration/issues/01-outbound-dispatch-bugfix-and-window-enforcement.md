# 01: Outbound Dispatch Bugfix and 24-Hour Service Window Enforcement

**What to build:**
Fix the runtime variable reference bug (`isTemplate`) in the message send API route so that messages can be dispatched without crashing. Enforce the 24-hour customer service window rule: when sending freeform text, verify that the customer has sent an inbound message within the last 24 hours. If valid, dispatch the message via Meta's WhatsApp Cloud API and record it in the database. If more than 24 hours have elapsed (or no inbound message exists), reject the freeform message with an explicit `WINDOW_EXPIRED` error status and prompt the user to use an approved message template.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] The undeclared `isTemplate` runtime error in the send API handler is resolved.
- [x] Freeform text messages dispatched within 24 hours of the customer's last inbound message succeed and return HTTP 200 with the Meta message ID.
- [x] Freeform text messages attempted outside the 24-hour window fail fast with a `WINDOW_EXPIRED` error code and descriptive message without triggering Meta error 131047.
- [x] Destination phone numbers are validated and stripped of non-digit formatting before sending to Meta.
- [x] Outbound messages and conversation `lastMessage` / `lastMessageAt` records are updated in the database and broadcasted via real-time socket events.
