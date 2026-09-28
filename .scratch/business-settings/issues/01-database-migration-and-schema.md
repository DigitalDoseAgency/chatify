# 01: Database migration and schema expand phase

**What to build:**
A business tenant's operational availability, timezone, and automated messages are persisted in a newly dedicated `business_settings` PostgreSQL table without data loss or downtime during the rename. The database structure preserves all existing records, renames unique indices for performance, and introduces a backward-compatible view and schema aliases so existing database queries continue running without failure.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] PostgreSQL table `live_chat_settings` is renamed to `business_settings`, preserving all active tenant records.
- [x] Unique user constraint and audit timestamp indexes are updated to match the new table name.
- [x] Backward-compatible database view `live_chat_settings` is established pointing to `business_settings`.
- [x] Canonical Drizzle ORM schema is established for `business_settings` with full TypeScript typing.
- [x] Backward-compatible schema and type exports (`liveChatSettings`, `LiveChatSettings`, `NewLiveChatSettings`) are maintained.

## Answer
Executed database migration and established schema expand phase:
1. Created and executed `scripts/migrate-business-settings.ts` in live database. Renamed table `live_chat_settings` to `business_settings`, updated indexes `business_settings_user_id_idx` and `business_settings_created_at_idx`, preserved active row count (1), and created backward-compatible view `live_chat_settings`.
2. Created canonical schema in `lib/db/schema/business-settings.ts` exporting `businessSettings`, `BusinessSettings`, `NewBusinessSettings`, and re-exporting aliases `liveChatSettings`, `LiveChatSettings`, `NewLiveChatSettings`.
3. Updated `lib/db/schema/index.ts` to export from `./business-settings`.
4. Converted `lib/db/schema/live-chat-settings.ts` into a backward-compatibility re-export module.
5. All 10 tests passed and TypeScript compile succeeded with zero errors.
