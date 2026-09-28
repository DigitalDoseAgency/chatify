# Spec: Business Settings Domain Realignment, Persistence, and Automated Messaging

Status: ready-for-agent

## Problem Statement

Tenants in the WhatsApp portal configure operational availability schedules, timezones, automated welcome greetings, and off-hours notices. Previously, these settings were narrowly branded as "Live Chat Settings" (`live-chat-settings`) across the UI, API routes, database schema, and codebase.

From a business tenant's perspective, this naming causes confusion and architectural misalignment:
1. Operational working hours and timezone configurations do not just affect live chat agents; they govern **all** incoming customer interactions across the platform—including visual Flow Builder automations, AI Chatbot assistants, and human live chat routing.
2. When the business is closed, the entire business is offline. Treating operational availability as merely a "Live Chat" inbox preference obscures the fact that downstream AI and Flow engines are halted to prevent customer confusion during non-business hours.
3. As the platform evolves to include out-of-office holidays, business profile links, SLA thresholds, and holiday announcements, these capabilities naturally belong under a centralized **Business Settings** workspace rather than being shoehorned into live chat.
4. Existing deployments have active database rows, active browser sessions, and bookmarked URLs referencing the old identifiers. A naive rename could cause production regressions, broken API calls, or lost working hours configurations.

---

## Solution

Realign the domain and all associated naming sets from `live-chat-settings` to **`business-settings`** across the database schema, query layer, REST APIs, frontend components, and inbound message routing, while maintaining strict zero-downtime backward compatibility for existing records and callers:

1. **Database & Schema Realignment**:
   - Safely migrate the PostgreSQL table from `live_chat_settings` to `business_settings`, renaming unique constraints and indices while preserving all existing tenant rows.
   - Establish a backward-compatible SQL view `live_chat_settings` pointing to `business_settings` so any legacy query or external script continues functioning without interruption.
   - Define canonical Drizzle ORM schema exports (`businessSettings`, `BusinessSettings`, `NewBusinessSettings`) while re-exporting compatibility aliases (`liveChatSettings`, etc.).

2. **Query & Service Layer Realignment**:
   - Provide clean query functions (`getBusinessSettingsByUserId`, `upsertBusinessSettings`, `getDefaultBusinessSettings`) backed by type-safe Drizzle queries.
   - Preserve legacy function signatures as exported aliases.

3. **REST API Realignment & Dual Route Support**:
   - Deploy canonical endpoints at `/api/manage/business-settings` (`GET` and `PUT`) supporting session authentication and atomic upserts.
   - Retain `/api/manage/live-chat-settings` as a backward-compatible proxy route returning identical response payloads.

4. **Frontend UI & Navigation Realignment**:
   - Update the Manage dashboard tab identifier to `"business-settings"` with user-friendly label **"Business Settings"** and a professional business icon.
   - Support seamless URL query parameter normalization: navigating to `?tab=live-chat-settings` automatically routes to `"business-settings"` without breaking user bookmarks.
   - Refactor the configuration interface to `BusinessSettingsTab` with clear copy highlighting company operating hours, timezone management, and automated messaging.

5. **Inbound Webhook Routing Pipeline Alignment**:
   - Wire the inbound Meta WhatsApp webhook routing engine directly into the `business-settings` layer for Tier 0 operational availability checks.

---

## User Stories

### Domain Navigation & Tenant Experience
1. As a business tenant, I want to see a "Business Settings" tab in the Manage workspace, so that I can easily find and configure my company-wide operational availability in an intuitive location.
2. As a business tenant, I want to access my business settings via the URL `?tab=business-settings`, so that I have a clean and descriptive link to my configuration.
3. As a business tenant with bookmarked links to `?tab=live-chat-settings`, I want the system to automatically direct me to Business Settings, so that my existing workflows and browser bookmarks never break.
4. As a business tenant, I want the Manage page header and tab title to clearly say "Business Settings", so that I understand this configuration applies to my entire WhatsApp business availability.
5. As a business tenant, I want the interface to clearly explain that operating hours govern all customer communications (including Flows and AI bots), so that I understand how off-hours routing affects my customers.

### Operational Availability & Timezone Management
6. As a business tenant, I want my weekly operating schedule (Monday through Sunday) stored under Business Settings, so that my company availability is maintained across all devices.
7. As a business tenant, I want to select my local IANA timezone, so that my opening and closing hours are evaluated accurately regardless of where the platform server is hosted.
8. As a business tenant, I want to use the "Copy Monday hours to Mon–Fri" shortcut, so that I can quickly configure standard business hours with a single click.
9. As a business tenant, I want to toggle individual days as closed (such as Sundays), so that off-hours messaging is active for the full 24 hours of those days.
10. As a business tenant, I want standard defaults (Mon–Fri 09:30–18:30, Sat 10:00–16:00, Sun closed, Asia/Kolkata timezone) applied automatically if I have not yet customized my business settings.

### Automated Messaging & Customer Communication
11. As a business tenant, I want to configure an automated Welcome greeting in Business Settings, so that first-time customers are greeted warmly upon reaching out during business hours.
12. As a business tenant, I want to configure an automated Off-Hours auto-reply in Business Settings, so that prospects messaging outside operating hours are immediately notified when we will reopen.
13. As a business tenant, I want to toggle Welcome and Off-Hours messages on or off independently, without losing my customized message copy.
14. As a WhatsApp customer contacting a business outside working hours, I want to receive the Off-Hours auto-reply only once per off-hours session, so that consecutive messages do not flood my chat with repetitive bot responses.
15. As a business tenant, I want off-hours auto-replies to halt downstream AI and Flow engines, so that automated chatbots do not engage customers when my staff is offline.
16. As a live support agent, I want automated Welcome and Off-Hours messages to appear in real-time in the Live Chat conversation thread, so that I have full context when resuming conversations.

### Data Safety, Persistence & Migration
17. As an existing business tenant with working hours already configured in the database, I want my saved schedule and messages preserved without data loss during the rename to Business Settings.
18. As a frontend developer, I want the REST API `/api/manage/business-settings` to provide atomic upsert capability, so that rapid toggles or schedule updates do not produce race conditions.
19. As an external service or legacy integration calling `/api/manage/live-chat-settings`, I want the endpoint to continue responding successfully with the same schema contract, so that third-party integrations remain unbroken.
20. As a platform operator, I want all database indexes and foreign keys properly renamed to match `business_settings`, so that database query performance and query plans remain optimal.

---

## Implementation Decisions

### 1. Database Migration & Backward-Compatible Views
- Execute a transactional PostgreSQL migration that renames table `live_chat_settings` to `business_settings` if the former exists and the latter does not.
- Rename index `live_chat_settings_user_id_idx` to `business_settings_user_id_idx` and `live_chat_settings_created_at_idx` to `business_settings_created_at_idx`.
- Create a PostgreSQL view `CREATE OR REPLACE VIEW live_chat_settings AS SELECT * FROM business_settings;` ensuring any raw SQL queries or external tools querying the legacy table name continue to function.

### 2. Drizzle ORM Schema & Type Aliasing
- Define `businessSettings` in the schema with identical columns:
  - `id`: UUID primary key, default random.
  - `userId`: UUID referencing `users.id` (cascade on delete/update), unique constraint.
  - `welcomeEnabled`: Boolean, default `false`.
  - `welcomeMessage`: Text, default standard greeting.
  - `offHoursEnabled`: Boolean, default `false`.
  - `offHoursMessage`: Text, default standard off-hours copy.
  - `timezone`: Varchar(100), default `"Asia/Calcutta (+05:30)"`.
  - `schedules`: JSONB storing `DaySchedule[]`.
  - `createdAt`, `updatedAt`: Timestamps with time zone.
- Export backward-compatible type and table aliases (`liveChatSettings = businessSettings`, `LiveChatSettings = BusinessSettings`, `NewLiveChatSettings = NewBusinessSettings`).

### 3. Database Query Module
- Implement query helpers in `lib/db/queries/business-settings.ts`:
  - `getBusinessSettingsByUserId(userId: string)`: fetches existing settings or returns `undefined`.
  - `getDefaultBusinessSettings(userId: string)`: returns standard default operational values in memory without premature row insertion.
  - `upsertBusinessSettings(userId: string, data)`: executes atomic `onConflictDoUpdate` on `userId`.
- Re-export `getLiveChatSettingsByUserId`, `upsertLiveChatSettings`, and `getDefaultLiveChatSettings` as aliases pointing to the new functions.

### 4. REST API Endpoint Hierarchy
- Primary endpoint: `app/api/manage/business-settings/route.ts` implementing `GET` and `PUT`.
  - `GET`: Authenticates session user, queries settings, returns `{ success: true, settings: ..., isCustomized: boolean }`.
  - `PUT`: Authenticates session user, validates payload (boolean flags, trimmed text, structured schedules), executes upsert, returns `{ success: true, settings: ... }`.
- Legacy endpoint: `app/api/manage/live-chat-settings/route.ts` imports and delegates directly to the primary handlers, preserving complete API compatibility.

### 5. Frontend Manage Dashboard Architecture
- In `app/(dashboard)/manage/page.tsx`:
  - Fetch `initialBusinessSettings` via `getBusinessSettingsByUserId(user.id)` on the server during RSC rendering.
  - Forward `initialBusinessSettings` to `ManageClient`.
- In `components/manage/ManageClient.tsx`:
  - Register `ManageTabId = "business-settings" | ...`.
  - Map incoming search parameter `tab === "live-chat-settings"` to `"business-settings"`.
  - Define sidebar navigation item with `id: "business-settings"`, `label: "Business Settings"`, and a store/building SVG icon.
  - Mount `<BusinessSettingsTab initialSettings={initialBusinessSettings} ... />`.
- In `components/manage/BusinessSettingsTab.tsx`:
  - Display header "Business Settings" with subtitle "Configure business availability hours, automated instant responses, and timezone preferences".
  - Make `PUT` requests to `/api/manage/business-settings`.

### 6. Inbound Webhook Execution Pipeline
- In `lib/flows/flow-router.ts`:
  - Import `getBusinessSettingsByUserId` from `@/lib/db/queries/business-settings`.
  - Evaluate operational availability and off-hours throttling against the business settings configuration.

---

## Testing Decisions

### What Makes a Good Test
- Tests must verify external observable behavior from stable seams (API HTTP response codes and JSON bodies, schedule computation results given timestamps and timezone inputs, routing decision objects) rather than private internal implementation details.
- Tests should prove backward compatibility: ensuring existing functions, aliases, and endpoints return identical data contracts before and after the rename.

### Testing Seams
1. **API Seam (Integration)**:
   - `GET /api/manage/business-settings`: verifies authenticated user receives settings.
   - `PUT /api/manage/business-settings`: verifies saving schedule and toggle mutations.
   - `GET /api/manage/live-chat-settings`: verifies legacy endpoint compatibility.
2. **Operational Availability Seam (Unit)**:
   - `isWithinWorkingHours()` and `extractIanaTimezone()` tested across boundary minutes, disabled days, and international timezones using types and defaults from the `business-settings` schema.
3. **Inbound Webhook Routing Seam (Integration)**:
   - `routeInboundCustomerMessage()` with simulated closed-hours messages to verify off-hours dispatch and flow suppression.

### Prior Art
- Existing unit tests in `tests/live-chat/working-hours.test.ts` (10 passing tests).
- Webhook orchestration tests in `tests/webhook/webhook-orchestration-e2e.test.ts`.

---

## Out of Scope

- Multi-tenant enterprise holiday calendar exceptions (custom statutory holiday date picker beyond weekly schedules).
- Interactive WhatsApp Flows or List menus for off-hours messages (remains free-form text within customer care window).
- Relocating agent user management into Business Settings (Agents module remains a separate dedicated tab in Manage).

---

## Further Notes

- In compliance with amended ADR 0001 (`docs/adr/0001-live-chat-settings-persistence-and-routing.md`), `business_settings` remains cleanly isolated from `business_credentials` to maintain clear boundaries between operational preferences and sensitive Meta API access tokens.
- Migration will be applied using a standalone TypeScript migration runner and pushed through Drizzle ORM.
