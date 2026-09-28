# 02: Business Settings query module and REST API endpoints

**What to build:**
Authenticated business tenants can query and mutate their operational hours, timezones, and auto-replies via a new REST API endpoint at `/api/manage/business-settings`. Saving or toggling preferences executes atomic upserts with session authentication and payload validation. Existing client calls or external integrations targeting `/api/manage/live-chat-settings` continue to function identically with zero disruption.

**Blocked by:** 01: Database migration and schema expand phase

**Status:** resolved

- [x] Query layer provides functions to fetch, upsert, and provide code-level defaults for business settings.
- [x] Legacy query function names remain available as aliases to prevent breaking active callers.
- [x] Endpoint `GET /api/manage/business-settings` retrieves the authenticated user's configuration, or returns structured operational defaults for unconfigured accounts.
- [x] Endpoint `PUT /api/manage/business-settings` validates and idempotently persists changes to toggles, messages, timezones, and weekly schedules.
- [x] Endpoint `/api/manage/live-chat-settings` remains operational and delegates to the business settings handler, matching the exact JSON response contract.

## Answer
Implemented Business Settings queries and dual REST API endpoints:
1. Created `lib/db/queries/business-settings.ts` exporting canonical query functions `getBusinessSettingsByUserId`, `upsertBusinessSettings`, and `getDefaultBusinessSettings`, plus backward-compatible aliases `getLiveChatSettingsByUserId`, `upsertLiveChatSettings`, `getDefaultLiveChatSettings`.
2. Updated `lib/db/queries/index.ts` to export from `./business-settings`.
3. Updated `lib/db/queries/live-chat-settings.ts` to re-export for complete backward compatibility.
4. Created canonical route handler `app/api/manage/business-settings/route.ts` supporting `GET` (returns defaults on unconfigured) and `PUT` (validates body and executes idempotent upsert).
5. Updated `app/api/manage/live-chat-settings/route.ts` to proxy directly to `business-settings/route.ts`.
6. Verified with automated test suite in `tests/business-settings/api.test.ts` (8 passing tests).
