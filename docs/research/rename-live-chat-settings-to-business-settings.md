# Research: Renaming Live Chat Settings to Business Settings Architecture & Migration Plan

> **Target Project**: WhatsApp Web Portal (`whatsapp-portal`)  
> **Source Class**: Primary Repository Codebase, PostgreSQL Database Schema, Meta Cloud API Inbound Pipeline  
> **Date**: September 2026  
> **Author**: Antigravity Research Agent  
> **Topic**: Refactoring & Domain Realignment: Renaming `live-chat-settings` to `business-settings`  

---

## 1. Executive Summary & Domain Rationale

The tenant configuration in the portal's Manage workspace currently provides settings for:
1. **Operating Hours Schedules**: Day-by-day availability (Monday through Sunday) with start and end times.
2. **Timezone Configuration**: Normalized IANA timezones (e.g. `Asia/Kolkata`, `America/New_York`).
3. **Automated Welcome Greetings**: Immediate greetings sent to first-time or returning inbound WhatsApp contacts.
4. **Automated Off-Hours Auto-Replies**: Instant notices dispatched when customers contact the business outside operational availability, halting downstream AI and Flow automation.

Historically, this subsystem was labeled `live-chat-settings` across the database schema, query helpers, REST endpoints, and UI tabs. However, domain analysis reveals that operational schedules, timezones, and auto-replies govern the **entire business availability and tenant operations**, not merely the live chat agent inbox. When the business is closed, all automated channels (Flows, AI chatbots, and agent routing) respect these operating hours. 

Renaming the name set from `live-chat-settings` to **`business-settings`** aligns the code with the domain reality, provides a clean home for future tenant configuration (e.g., out-of-office holidays, business profile links, SLA thresholds), and creates an intuitive user experience.

---

## 2. Primary Source Audit: Current `live-chat-settings` Inventory

A thorough audit of the repository identified all occurrences of `live-chat-settings`, `liveChatSettings`, and `live_chat_settings`:

| Layer | Primary Source File | Existing Identifier / Path | Target Replacement Identifier / Path |
| :--- | :--- | :--- | :--- |
| **Database Table** | PostgreSQL Supabase DB | `live_chat_settings` table (currently containing active tenant records) | `business_settings` (via `ALTER TABLE` migration with view/alias safety) |
| **Database Schema** | [lib/db/schema/live-chat-settings.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/db/schema/live-chat-settings.ts) | File name, `liveChatSettings` table, `LiveChatSettings`, `NewLiveChatSettings` | [lib/db/schema/business-settings.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/db/schema/business-settings.ts), `businessSettings`, `BusinessSettings`, `NewBusinessSettings` (with backward-compatible type & schema aliases) |
| **Schema Index** | [lib/db/schema/index.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/db/schema/index.ts#L19) | `export * from "./live-chat-settings";` | `export * from "./business-settings";` (with backwards alias) |
| **Database Queries** | [lib/db/queries/live-chat-settings.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/db/queries/live-chat-settings.ts) | `getLiveChatSettingsByUserId`, `upsertLiveChatSettings`, `getDefaultLiveChatSettings` | [lib/db/queries/business-settings.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/db/queries/business-settings.ts), `getBusinessSettingsByUserId`, `upsertBusinessSettings`, `getDefaultBusinessSettings` (exporting alias functions) |
| **Queries Index** | [lib/db/queries/index.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/db/queries/index.ts#L16) | `export * from "./live-chat-settings";` | `export * from "./business-settings";` |
| **REST API Route** | [app/api/manage/live-chat-settings/route.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/app/api/manage/live-chat-settings/route.ts) | `/api/manage/live-chat-settings` (`GET`, `PUT`) | `/api/manage/business-settings` (with legacy route preserved or aliased) |
| **Manage Dashboard Page** | [app/(dashboard)/manage/page.tsx](file:///g:/CompanyDigitalDose/whatsapp-portal/app/%28dashboard%29/manage/page.tsx#L10-L132) | `getLiveChatSettingsByUserId`, `dbLiveChatSettings`, `initialLiveChatSettings`, Subtitle `"Live Chat Automation & Business Settings"` | `getBusinessSettingsByUserId`, `dbBusinessSettings`, `initialBusinessSettings`, Subtitle `"Business Settings & Operational Availability"` |
| **Manage Client Component** | [components/manage/ManageClient.tsx](file:///g:/CompanyDigitalDose/whatsapp-portal/components/manage/ManageClient.tsx#L37-L115) | `ManageTabId = "live-chat-settings"`, `label: "Live Chat Settings"`, `initialLiveChatSettings`, `<LiveChatSettingsTab />` | `ManageTabId = "business-settings"`, `label: "Business Settings"`, `initialBusinessSettings`, `<BusinessSettingsTab />` (with fallback support for `?tab=live-chat-settings`) |
| **Settings Tab Component** | [components/manage/LiveChatSettingsTab.tsx](file:///g:/CompanyDigitalDose/whatsapp-portal/components/manage/LiveChatSettingsTab.tsx) | `LiveChatSettingsTab.tsx`, `export default function LiveChatSettingsTab`, Header `"Live Chat Settings"` | `components/manage/BusinessSettingsTab.tsx`, `export default function BusinessSettingsTab`, Header `"Business Settings"` |
| **Flow Router / Webhook** | [lib/flows/flow-router.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/flows/flow-router.ts#L70-L90) | Import from `@/lib/db/queries/live-chat-settings`, variable `liveSettings` | Import from `@/lib/db/queries/business-settings`, variable `businessSettings` |
| **Working Hours Engine** | [lib/live-chat/working-hours.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/live-chat/working-hours.ts) | Imports types from `@/lib/db/schema/live-chat-settings` | Imports types from `@/lib/db/schema/business-settings` |
| **Migration Scripts** | [scripts/migrate-live-chat.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/scripts/migrate-live-chat.ts) | Script creating `live_chat_settings` | `scripts/migrate-business-settings.ts` table rename & index rename script |
| **Automated Tests** | [tests/live-chat/working-hours.test.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/tests/live-chat/working-hours.test.ts) | Imports schema constants from `@/lib/db/schema/live-chat-settings` | Imports schema constants from `@/lib/db/schema/business-settings` |
| **Issue Tracker & Specs** | `.scratch/live-chat-settings-persistence/` | `spec.md`, issues 01–04 | Updated `spec.md`, new issue `05-rename-to-business-settings.md` |
| **System Context Docs** | [CONTEXT.md](file:///g:/CompanyDigitalDose/whatsapp-portal/CONTEXT.md#L97-L105) | Mentions `live_chat_settings` table | Updated to `business_settings` |
| **Architecture Decision Records** | [docs/adr/0001-live-chat-settings-persistence-and-routing.md](file:///g:/CompanyDigitalDose/whatsapp-portal/docs/adr/0001-live-chat-settings-persistence-and-routing.md) | ADR 0001 title & decision content | Appended decision amendment documenting the rename |

---

## 3. Database Migration & Data Preservation Strategy

A direct query against the live PostgreSQL database confirmed that the `live_chat_settings` table currently contains **1 active row**:
```sql
SELECT count(*) as count FROM live_chat_settings; -- Returns 1
```

### Zero-Downtime Migration SQL:
To safely rename the table without dropping data or breaking existing queries during deployment:

```sql
-- 1. Rename table if old name exists and new name does not
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'live_chat_settings' AND table_schema = 'public') 
     AND NOT EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'business_settings' AND table_schema = 'public') THEN
    ALTER TABLE "live_chat_settings" RENAME TO "business_settings";
  END IF;
END $$;

-- 2. Rename constraints and indexes to match new table name
ALTER INDEX IF EXISTS "live_chat_settings_user_id_idx" RENAME TO "business_settings_user_id_idx";
ALTER INDEX IF EXISTS "live_chat_settings_created_at_idx" RENAME TO "business_settings_created_at_idx";

-- 3. Create backward-compatible VIEW for any legacy raw SQL or external services
CREATE OR REPLACE VIEW "live_chat_settings" AS SELECT * FROM "business_settings";
```

### Drizzle ORM Backward Compatibility:
In [lib/db/schema/business-settings.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/db/schema/business-settings.ts):
```typescript
export const businessSettings = pgTable("business_settings", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade", onUpdate: "cascade" }),
  welcomeEnabled: boolean("welcome_enabled").default(false).notNull(),
  welcomeMessage: text("welcome_message").default(DEFAULT_WELCOME_MESSAGE).notNull(),
  offHoursEnabled: boolean("off_hours_enabled").default(false).notNull(),
  offHoursMessage: text("off_hours_message").default(DEFAULT_OFF_HOURS_MESSAGE).notNull(),
  timezone: varchar("timezone", { length: 100 }).default(DEFAULT_TIMEZONE).notNull(),
  schedules: jsonb("schedules").$type<DaySchedule[]>().default(DEFAULT_DAYS).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().$onUpdate(() => new Date()),
}, (table) => [
  uniqueIndex("business_settings_user_id_idx").on(table.userId),
  index("business_settings_created_at_idx").on(table.createdAt),
]);

export type BusinessSettings = typeof businessSettings.$inferSelect;
export type NewBusinessSettings = typeof businessSettings.$inferInsert;

// Backward-compatible aliases
export const liveChatSettings = businessSettings;
export type LiveChatSettings = BusinessSettings;
export type NewLiveChatSettings = NewBusinessSettings;
```

---

## 4. API & UI Backwards Compatibility

### 4.1 URL Query Parameter Handling
In [components/manage/ManageClient.tsx](file:///g:/CompanyDigitalDose/whatsapp-portal/components/manage/ManageClient.tsx):
- Old URLs bookmarked as `?tab=live-chat-settings` should seamlessly map to `"business-settings"`.
- Tab ID list includes `"business-settings"` as the canonical tab.
- When `rawTab === "live-chat-settings"`, normalize to `"business-settings"`.

### 4.2 REST API Dual Endpoint Support
- New canonical endpoint: `/api/manage/business-settings` (`GET`, `PUT`).
- Legacy endpoint: `/api/manage/live-chat-settings` proxies directly to the new handler or executes the same underlying query functions, returning HTTP 200 with identical JSON format `{ success: true, settings: ... }`.

### 4.3 UI Visual Enhancements
In the new `BusinessSettingsTab.tsx`:
- Header Title: **"Business Settings"**
- Subtitle: *"Configure business availability hours, automated instant responses, and timezone preferences"*
- Sidebar Navigation:
  - Label: **"Business Settings"**
  - Icon: Store / Building / Briefcase icon replacing the generic speech bubble icon.

---

## 5. Refactoring Plan & Step-by-Step Execution Sequence

1. **Step 1: Database Migration**:
   - Execute migration script `scripts/migrate-business-settings.ts` to rename table `live_chat_settings` to `business_settings` and update indexes.
   - Retain backward compatibility view.
2. **Step 2: Schema Realignment**:
   - Create `lib/db/schema/business-settings.ts` defining `businessSettings`, `BusinessSettings`, and compatibility aliases.
   - Update `lib/db/schema/index.ts` to export from `./business-settings`.
   - Keep `lib/db/schema/live-chat-settings.ts` re-exporting from `./business-settings` to avoid breaking any un-updated imports.
3. **Step 3: Query Helpers**:
   - Create `lib/db/queries/business-settings.ts` providing `getBusinessSettingsByUserId`, `upsertBusinessSettings`, `getDefaultBusinessSettings`.
   - Re-export in `lib/db/queries/index.ts`.
   - Maintain `lib/db/queries/live-chat-settings.ts` re-exporting for backwards compatibility.
4. **Step 4: API Route Handlers**:
   - Implement `/api/manage/business-settings/route.ts`.
   - Update `/api/manage/live-chat-settings/route.ts` to delegate to the new implementation.
5. **Step 5: Frontend UI**:
   - Create `components/manage/BusinessSettingsTab.tsx` with updated headers and API target (`/api/manage/business-settings`).
   - Update `components/manage/ManageClient.tsx` tab ID, label, icon, and query parameter handling.
   - Update `app/(dashboard)/manage/page.tsx` server pre-hydration props.
6. **Step 6: Inbound Message Routing**:
   - Update `lib/flows/flow-router.ts` and `lib/live-chat/working-hours.ts` imports.
7. **Step 7: Tests & Verification**:
   - Update tests in `tests/live-chat/working-hours.test.ts`.
   - Run `bun test` across the full test suite.
   - Run `bun x tsc --noEmit` to ensure zero type errors.
8. **Step 8: Specification & Issue Tracker**:
   - Update `.scratch/live-chat-settings-persistence/spec.md`.
   - Create issue `.scratch/live-chat-settings-persistence/issues/05-rename-to-business-settings.md`.
   - Update `CONTEXT.md` and ADR 0001.
