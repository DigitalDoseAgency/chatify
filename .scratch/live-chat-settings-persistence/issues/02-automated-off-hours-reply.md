# 02: Automated off-hours reply and routing precedence during closed hours

**What to build:**
When a customer sends an inbound WhatsApp message outside the business tenant's operational working hours (or on a day marked as closed) and `offHoursEnabled` is true, the system evaluates the schedule using the tenant's configured timezone, automatically dispatches the Off-Hours reply via Meta WhatsApp Cloud API, persists the outbound message in the database, updates the live chat thread in real time, throttles dispatch to only once per off-hours session, and halts further automated Flow or AI chatbot executions for that closed-hours interaction.

**Blocked by:** 01-settings-persistence-and-ui

**Status:** resolved

## Acceptance Criteria
- [x] Operational schedule utility module evaluates whether a target timestamp is within operational hours against configured timezone and weekly schedule.
- [x] Timezone normalizer safely maps formatted dropdown labels to valid IANA identifiers without runtime errors.
- [x] Inbound message routing checks tenant's live chat settings outside working hours.
- [x] If `offHoursEnabled` is true, automatically sends the configured off-hours message using Meta Cloud API.
- [x] Outbound off-hours message is stored in `messages` table, updates `conversations` last message snippet, and emits Socket.IO/Redis real-time events.
- [x] Reply is throttled so that consecutive customer messages during the same off-hours session do not trigger duplicate off-hours replies.
- [x] Inbound message routing halts further downstream Flow or AI processing when off-hours reply is activated.

## Answer
Implemented operational schedule engine and off-hours webhook automation:
1. Created `lib/live-chat/working-hours.ts` featuring `extractIanaTimezone()`, `isWithinWorkingHours()`, and `isOffHoursReplyThrottled()`.
2. Tested timezone normalization and interval boundaries thoroughly in `tests/live-chat/working-hours.test.ts` (all 8 tests passing).
3. Integrated Tier 0 Off-Hours evaluation into `lib/flows/flow-router.ts`:
   - Checks operational schedule against tenant's configured timezone and schedules.
   - If outside working hours and `offHoursEnabled` is true, sends `offHoursMessage` via Meta Cloud API.
   - Throttles reply to 1 time per off-hours session window (12h) to prevent spamming consecutive messages.
   - Halts further downstream Flow or AI processing, respecting business closure.
   - Records outbound message in database and broadcasts real-time socket events to connected agent dashboards.

