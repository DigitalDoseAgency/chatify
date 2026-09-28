# Spec: Business Settings Database Persistence, Working Hours Schedules, and Real-Time Inbound Webhook Automation

Status: implemented (realigned to business-settings name set)

## Problem Statement

Businesses managing customer communications on WhatsApp require automated responses when customers reach out. In the portal's Manage workspace, business tenants configure automated Welcome messages, Off-Hours auto-replies, and weekly Working Hours schedules. 

Previously, these operational parameters were stored only in browser `localStorage`, and were narrowly labeled "Live Chat Settings". However, operational availability schedules, timezones, and auto-replies govern the **entire business availability and tenant operations** (including conversational Flows, AI assistants, and Live Chat routing). Furthermore, without server-side persistence:
1. Welcome messages are never dispatched when new customers reach out during business hours.
2. Off-Hours auto-replies are never sent when customers message late at night or on weekends, leaving prospects ignored without notification of business operating hours.
3. If a user switches computers, clears their browser cache, or uses another browser, their carefully configured working hours and template messages disappear.
4. If a customer sends multiple messages in a row during off-hours, sending repetitive auto-replies on every message would spam the customer and hurt brand perception.

---

## Solution

Implement end-to-end database persistence, timezone-aware schedule evaluation, and real-time webhook routing under the unified **`business-settings`** domain:

1. **Database Schema & Persistence**:
   - Establish a dedicated `business_settings` table in PostgreSQL (via Drizzle ORM) linked 1-to-1 with each tenant's user account (`users.id`).
   - Retain backward-compatible table view and Drizzle ORM aliases (`liveChatSettings`, `LiveChatSettings`) during migration.
   - Persist Welcome message toggles and text, Off-Hours toggles and text, configured IANA timezones, and day-by-day weekly operating hours atomically.
   - Retain lazy creation: new accounts seamlessly inherit standard operational defaults in code without requiring empty database rows until their first explicit save or toggle action.

2. **Timezone & Operational Schedule Evaluation**:
   - Standardize timezones using native internationalization (`Intl.DateTimeFormat`) to map formatted labels (such as `"Asia/Calcutta (+05:30)"`) to standard IANA timezone identifiers (`"Asia/Kolkata"`).
   - Evaluate whether an incoming message's UTC timestamp falls within the tenant's active operating hours for the corresponding local weekday.

3. **Inbound Webhook Execution & Prioritization Pipeline**:
   - Wire schedule checks directly into the inbound WhatsApp webhook message router:
     - **Tier 0 (Off-Hours Auto-Reply)**: If `offHoursEnabled` is active and the customer reaches out outside operating hours, immediately dispatch the Off-Hours message via Meta WhatsApp Cloud API. Throttle dispatch to **only once per off-hours interaction window**, and halt downstream AI Chatbot or Flow execution for that interaction to avoid contradictory bot messages while the business is closed.
     - **Tier 1 (Welcome Auto-Reply)**: If `welcomeEnabled` is active and the customer contacts the business during operational hours, dispatch the Welcome greeting if this is the customer's first message in the conversation (or resuming after 24 hours of inactivity). Proceed seamlessly to Flow Builder or AI Assistant handling.
     - **Tiers 2 & 3 (Flows & AI Assistant)**: Continue handling the query during working hours as configured.

4. **Frontend & REST API Synchronization**:
   - Provide a REST API endpoint at `/api/manage/business-settings` (`GET` & `PUT`) for managing settings (maintaining `/api/manage/live-chat-settings` backwards compatibility).
   - Pre-hydrate initial settings on the server during page load in the Manage workspace.
   - Update the Manage tab to **Business Settings** (`tab=business-settings`) with seamless backward-compatible mapping for bookmarked `?tab=live-chat-settings` URLs.
   - Deliver immediate optimistic UI feedback and toast alerts upon toggling or saving.

---

## User Stories

### Database Persistence & Settings Management
1. As a business tenant, I want my Welcome and Off-Hours messages saved in the database, so that my configuration is securely stored across devices and available to background webhook workers.
2. As a business tenant, I want my day-by-day weekly working hours and selected timezone saved to the database, so that my operational availability is accurately evaluated at all times.
3. As a business tenant, I want the system to provide standard business defaults (Mon–Fri 09:30–18:30, Sat 10:00–16:00, Sun closed, Asia/Calcutta timezone) if I have not yet customized my settings.
4. As a business tenant, I want database records to be created lazily when I first save or toggle a setting, so that empty accounts do not clutter the database prematurely.
5. As a business tenant, I want changes made to my Welcome reply toggle or text to take effect immediately in the live WhatsApp messaging pipeline.
6. As a business tenant, I want changes made to my Off-Hours reply toggle or text to take effect immediately in the live WhatsApp messaging pipeline.
7. As a business tenant, I want clicking "Save Working Hours" to persist my entire 7-day schedule atomically in a single request.
8. As a business tenant, I want to use the "Copy Monday hours to Mon–Fri" shortcut to quickly apply standard business hours across all weekdays.
9. As a business tenant, I want clear visual feedback (loading indicators and toast notifications) whenever my settings are saved or updated.
10. As a business tenant, I want the page to load my saved configuration instantly on server render without layout shifts or blank state flickers.

### Off-Hours Automated Messaging
11. As a WhatsApp customer contacting a business late at night or on a closed day, I want to receive an immediate Off-Hours response informing me when the business will reopen.
12. As a WhatsApp customer, if I send multiple consecutive messages outside business hours, I want to receive the Off-Hours notification only once, so that my chat is not flooded with duplicate automated replies.
13. As a business tenant, I want the Off-Hours message to take precedence outside operational hours, so that my AI chatbot does not engage in customer conversations when human agents are unavailable to fulfill requests.
14. As a business tenant, I want my configured timezone (e.g. Asia/Kolkata, America/New_York, Europe/London, Asia/Dubai) to be strictly respected when determining if an incoming message is outside business hours.
15. As a business tenant, I want days marked as "Closed" (such as Sundays) to trigger the Off-Hours auto-reply for all 24 hours of that day.
16. As a business tenant, I want to disable the Off-Hours auto-reply at any time via a toggle without losing my customized message text.

### Welcome Automated Messaging
17. As a new customer messaging a business for the first time during business hours, I want to receive an instant Welcome reply acknowledging my inquiry.
18. As a returning customer messaging after a previous conversation concluded or was inactive for over 24 hours, I want to receive a Welcome reply welcoming me back.
19. As a customer actively chatting back-and-forth with an agent or bot, I do not want to receive Welcome messages on every follow-up message I send.
20. As a business tenant, I want the Welcome message to send alongside active automated Flows or AI chatbots, so that the customer is greeted warmly while their request is being processed.
21. As a business tenant, I want to disable the Welcome auto-reply at any time via a toggle without losing my customized message text.

### WhatsApp Real-Time Dashboard Synchronization
22. As a live support agent viewing the portal's Live Chat inbox, I want outbound Welcome and Off-Hours automated replies to appear in the conversation thread in real time via WebSockets.
23. As a live support agent, I want conversations that received an automated reply to update their snippet and timestamp in the conversation sidebar immediately.
24. As a business tenant, I want outbound automated replies to be recorded in the `messages` table with accurate Meta message IDs and delivery status.

---

## Implementation Decisions

### 1. Database Schema (`business_settings`)
- In accordance with ADR 0001 (amended), create or rename to dedicated `business_settings` table linked to the tenant's user identifier with a unique constraint and cascading delete/update.
- Schema shape:
  - `id`: UUID primary key, generated randomly by default.
  - `userId`: UUID referencing `users.id` with `onDelete: "cascade"` and `onUpdate: "cascade"`.
  - `welcomeEnabled`: Boolean, default `false`.
  - `welcomeMessage`: Text, default *"Hi! Thanks for connecting. Someone from our team will get in touch soon."*.
  - `offHoursEnabled`: Boolean, default `false`.
  - `offHoursMessage`: Text, default *"Hi! Thanks for connecting. Our team is unavailable right now. We'll be back at 9am tomorrow."*.
  - `timezone`: Varchar(100), default `"Asia/Calcutta (+05:30)"`.
  - `schedules`: JSONB column storing the 7-day schedule array typed as `DaySchedule[]`.
  - `createdAt`, `updatedAt`: Timestamps with time zone.
- Indexing: Unique index on `userId` (`business_settings_user_id_idx`).
- Backward Compatibility: Keep Drizzle export aliases `liveChatSettings`, `LiveChatSettings`, `NewLiveChatSettings` pointing to `businessSettings`.

### 2. Schedule Normalization & Timezone Engine
- Implement a dedicated operational schedule module evaluating working hours against standard IANA timezones.
- Timezone normalization:
  - Strip human-readable UTC offset annotations (e.g., extract `"Asia/Calcutta"` from `"Asia/Calcutta (+05:30)"`).
  - Normalize legacy aliases (`"Asia/Calcutta"` &rarr; `"Asia/Kolkata"`).
  - Use ECMAScript `Intl.DateTimeFormat` with target timezones to extract the tenant's local weekday name, hour, and minute from any incoming UTC timestamp.
- Evaluation rule:
  - Business is OPEN if and only if the current local weekday is marked `enabled: true` AND current local time in minutes falls within `[startTimeMinutes, endTimeMinutes)`.
  - Business is CLOSED in all other circumstances (day disabled, before opening time, or after closing time).

### 3. Inbound Routing Pipeline & Execution Hierarchy
- Integrate schedule evaluation into the inbound customer message router called by the Meta webhook.
- Execution steps:
  1. Retrieve the tenant's `business_settings`. If no record exists, fall back to default settings with both automated replies disabled.
  2. Evaluate `isWithinWorkingHours(timezone, schedules, messageTimestamp)`.
  3. **Off-Hours Branch**:
     - Condition: `!isWithinWorkingHours` AND `offHoursEnabled === true`.
     - Throttling Check: Query recent outbound messages in the conversation to check if an auto-reply was dispatched in the last 12 hours or during the current off-hours window.
     - If not throttled: Dispatch `offHoursMessage` via Meta Cloud API text endpoint, save outbound message in database with status and metadata (`autoReplyType: "off_hours"`), update conversation snippet, and emit real-time WebSocket events.
     - **Precedence Halt**: Return `{ action: "off_hours_replied" }`. Stop further Flow or AI execution for this inbound event.
  4. **Welcome Reply Branch**:
     - Condition: `isWithinWorkingHours` AND `welcomeEnabled === true`.
     - Condition: Customer's first message in conversation (conversation created within last 60 seconds) OR previous message was over 24 hours ago.
     - Action: Dispatch `welcomeMessage` via Meta Cloud API text endpoint, save outbound message in database, update snippet, emit WebSocket events.
     - Continuation: Allow the message to continue to Flow triggering and AI assistant fallback.

### 4. REST API Endpoint (`/api/manage/business-settings`)
- `GET`: Authenticates session user, fetches their settings, and returns them (or defaults if record is not yet in DB).
- `PUT`: Authenticates session user, validates payload, and executes an idempotent upsert (`onConflictDoUpdate` on `userId`). Returns the updated settings.
- Legacy endpoint `/api/manage/live-chat-settings` remains active as a backward-compatible proxy.

### 5. Frontend Integration
- Pre-fetch settings on the server in the Manage dashboard page as `initialBusinessSettings` and pass through to the client component.
- In `ManageClient`:
  - Manage tab ID registered as `"business-settings"` with label `"Business Settings"`.
  - Handle legacy `?tab=live-chat-settings` parameter gracefully.
- In `BusinessSettingsTab`:
  - Header: "Business Settings" with availability and automated responses description.
  - Implement optimistic toggling with error rollback and toast feedback.
  - Explicit "Save Working Hours" button state.

---

## Testing Decisions

### What Makes a Good Test
- Tests must verify observable system behavior from external interfaces (API endpoints, routing outcomes, schedule computations) rather than internal implementation details.
- Avoid coupling tests to internal variable names. Test whether given inputs (timezones, schedules, timestamps, conversation histories) produce correct outputs (is within hours, message sent, flow halted/continued).

### Testing Seams
1. **Operational Schedule Seam (Unit Level)**:
   - Test timezone normalization across standard and legacy timezones.
   - Test schedule checks:
     - Message at 11:00 AM on Monday when open 09:30–18:30 &rarr; `true`.
     - Message at 08:00 AM on Monday when open 09:30–18:30 &rarr; `false`.
     - Message at 20:00 PM on Monday when open 09:30–18:30 &rarr; `false`.
     - Message at any time on Sunday when Sunday is disabled &rarr; `false`.
     - Message in different timezones (e.g., UTC vs Asia/Kolkata vs America/New_York) to verify correct cross-zone day and hour resolution.
2. **API Endpoint Seam (Integration Level)**:
   - `GET /api/manage/live-chat-settings`: Verify returns default settings for unconfigured user.
   - `PUT /api/manage/live-chat-settings`: Verify saves settings and updates existing record idempotently.
3. **Inbound Routing Seam (Integration Level)**:
   - Simulate inbound webhook message during off-hours with off-hours enabled &rarr; verifies off-hours reply is sent and Flow/AI is halted.
   - Simulate second consecutive message during off-hours &rarr; verifies off-hours reply is throttled (sent only once).
   - Simulate inbound webhook message during working hours with welcome enabled &rarr; verifies welcome reply is sent and Flow/AI continues.

### Prior Art
- Flow Engine testing in `tests/flows/` and AI assistant fallback routing in `lib/flows/flow-router.ts`.
- Profile API tests and Webhook diagnostic endpoints in `app/api/whatsapp/`.

---

## Out of Scope

- Multi-agent live chat assignment algorithms (handled separately in the Agents module).
- Custom holiday / vacation calendar exceptions (future enhancement beyond standard weekly schedules).
- Interactive button or list template auto-replies (Welcome and Off-Hours messages use free-form text within the customer care window).

---

## Further Notes

- In compliance with ADR 0001 (`docs/adr/0001-live-chat-settings-persistence-and-routing.md`), the `live_chat_settings` table is isolated from `business_credentials` to maintain clear boundaries between operational preferences and security credentials.
- Schema migration will be applied directly using `drizzle-kit push` (`bun run db:push`).
