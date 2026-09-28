# 01: Persist and manage live-chat settings from database and UI

**What to build:**
A business tenant can view, configure, and persist their Live Chat automation preferences directly in PostgreSQL instead of browser localStorage. Toggling Welcome or Off-Hours replies, updating message copy in configuration modals, changing timezone, and editing day-by-day weekly operational schedules are saved to the database via a REST API with optimistic UI updates and toast notifications. Page reloads hydrate seamlessly from the database.

**Blocked by:** None (can start immediately)

**Status:** resolved

## Acceptance Criteria
- [x] Drizzle ORM schema for `live_chat_settings` table created with columns for `userId` (unique FK), `welcomeEnabled`, `welcomeMessage`, `offHoursEnabled`, `offHoursMessage`, `timezone`, and `schedules` JSONB.
- [x] Schema pushed to active PostgreSQL database via migration script `scripts/migrate-live-chat.ts`.
- [x] Database query helpers `getLiveChatSettingsByUserId` and `upsertLiveChatSettings` implemented and exported.
- [x] REST API route handlers (`GET` and `PUT`) created at `/api/manage/live-chat-settings` with session authentication and payload validation.
- [x] Server component in Manage dashboard fetches initial live chat settings and forwards them through `ManageClient` to prevent layout shifts.
- [x] `LiveChatSettingsTab` component updated to eliminate `localStorage` reliance, using the API to read and persist changes with loading indicators and toast feedback.
- [x] Accounts without prior customizations gracefully receive standard defaults without premature database row creation.

## Answer
Implemented complete vertical persistence slice for Live Chat settings:
1. Created `lib/db/schema/live-chat-settings.ts` and exported in `lib/db/schema/index.ts`.
2. Migrated database successfully (`live_chat_settings` table and unique index on `user_id`).
3. Implemented query helpers `getLiveChatSettingsByUserId`, `getDefaultLiveChatSettings`, and `upsertLiveChatSettings` in `lib/db/queries/live-chat-settings.ts`.
4. Created REST API route handler at `app/api/manage/live-chat-settings/route.ts` supporting `GET` (defaults on unconfigured) and `PUT` (idempotent upsert).
5. Preloaded settings on server in `app/(dashboard)/manage/page.tsx` and forwarded through `ManageClient.tsx`.
6. Updated `components/manage/LiveChatSettingsTab.tsx` to persist toggles, messages, timezones, and day schedules to the database with optimistic UI updates, saving spinners, and toasts.

