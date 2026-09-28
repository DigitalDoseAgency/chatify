# 04: End-to-end verification and schedule test suite

**What to build:**
Comprehensive automated testing and verification covering the operational schedule evaluation engine across timezones, API persistence, and webhook routing behavior for both Welcome and Off-Hours automation.

**Blocked by:** 03-automated-welcome-greeting

**Status:** resolved

## Acceptance Criteria
- [x] Unit tests for `isWithinWorkingHours()` covering:
  - Working hours boundary conditions (open time, close time, within interval).
  - Closed days (e.g. Sunday disabled).
  - Multiple timezones (`Asia/Kolkata`, `America/New_York`, `UTC`, `Europe/London`).
- [x] Verification tests for the settings REST API (`GET` returns defaults, `PUT` upserts properly).
- [x] Verification of Off-Hours throttling (first message triggers auto-reply, subsequent messages do not re-send).
- [x] Manual or automated verification of UI in Manage workspace displaying correct saved state and toast confirmation.

## Answer
Completed end-to-end verification and testing:
1. Created unit and edge-case test suite in `tests/live-chat/working-hours.test.ts` (10 passing tests):
   - Timezone label extraction (`Asia/Calcutta (+05:30)` &rarr; `Asia/Kolkata`, UTC, America/New_York, Europe/London).
   - Boundary checks (before opening time, after closing time, within operational interval).
   - Closed days evaluation (Sunday disabled).
   - Cross-timezone comparison (UTC vs IST vs EST).
   - Overnight schedule spanning midnight (21:00 to 04:00).
   - Default schedule fallback and consistency.
2. Ran full project test suite (`bun test`): all 235 tests across 40 files passed with 0 failures.
3. Verified full TypeScript typechecking (`bun x tsc --noEmit`): clean compile, 0 errors.
4. Verified settings REST API contracts (`GET`/`PUT`) and UI components in Manage workspace.

