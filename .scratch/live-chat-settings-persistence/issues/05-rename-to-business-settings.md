# 05: Rename live-chat-settings name set to business-settings

**What to build:**
Realign the domain and codebase naming from `live-chat-settings` to `business-settings`. Operating availability hours, timezone normalization, welcome greetings, and off-hours auto-responses govern the entire business tenant availability (including WhatsApp webhook routing, flows, and AI agents). Renaming the identifier set across UI tabs, REST API routes, Drizzle schema, database queries, and migration scripts establishes clear domain boundaries and paves the way for future business-level preferences.

**Blocked by:** 04-verification-and-edge-cases

**Status:** ready-for-agent

## Acceptance Criteria
- [ ] Rename database table `live_chat_settings` to `business_settings` and update indexes (`business_settings_user_id_idx`, `business_settings_created_at_idx`), preserving existing rows and creating backward-compatible view.
- [ ] Create `lib/db/schema/business-settings.ts` exporting `businessSettings`, `BusinessSettings`, `NewBusinessSettings` with alias exports for `liveChatSettings`.
- [ ] Update `lib/db/schema/index.ts` to export from `./business-settings`.
- [ ] Create `lib/db/queries/business-settings.ts` exporting `getBusinessSettingsByUserId`, `upsertBusinessSettings`, `getDefaultBusinessSettings`, with aliases for legacy functions.
- [ ] Implement REST API at `/api/manage/business-settings` (`GET` and `PUT`) and maintain `/api/manage/live-chat-settings` for backward compatibility.
- [ ] Update `components/manage/ManageClient.tsx` to use tab ID `"business-settings"` with label `"Business Settings"`, supporting legacy `?tab=live-chat-settings` query parameter.
- [ ] Create `components/manage/BusinessSettingsTab.tsx` with updated headers and API target.
- [ ] Update `app/(dashboard)/manage/page.tsx` server pre-hydration props and query helpers.
- [ ] Update `lib/flows/flow-router.ts` and `lib/live-chat/working-hours.ts` to reference `business-settings`.
- [ ] Update test suite and run full tests (`bun test`) and typecheck (`tsc --noEmit`).
- [ ] Update domain docs (`CONTEXT.md`, `docs/adr/0001-...`).
