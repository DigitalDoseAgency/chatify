# Research: Live Chat Settings Database Persistence & Real-Time Automation Architecture

> **Target Project**: WhatsApp Web Portal (`whatsapp-portal`)  
> **Source Class**: Primary Documentation ([Meta WhatsApp Cloud API Reference](https://developers.facebook.com/docs/whatsapp/cloud-api), [ECMA-402 Intl Specification](https://tc39.es/ecma402/), Drizzle ORM Schema & PostgreSQL Documentation, Internal Project Architecture)  
> **Date**: September 2026  
> **Author**: Antigravity Research Agent  
> **Topic**: Live Chat Settings Database Schema, Working Hours Timezone Algorithm, and Inbound Webhook Automation Engine  

---

## Table of Contents
1. [Executive Summary](#1-executive-summary)
2. [Meta WhatsApp Cloud API Session Constraints](#2-meta-whatsapp-cloud-api-session-constraints)
   - [2.1 The 24-Hour Customer Care Window](#21-the-24-hour-customer-care-window)
   - [2.2 Free-Form Outbound Text Messages](#22-free-form-outbound-text-messages)
   - [2.3 Cost & Tier Implications of Automated Replies](#23-cost--tier-implications-of-automated-replies)
3. [Database Architecture & Drizzle ORM Model](#3-database-architecture--drizzle-orm-model)
   - [3.1 Relational Design & Tenant Isolation](#31-relational-design--tenant-isolation)
   - [3.2 JSONB Schedule Representation vs Normalized Tables](#32-jsonb-schedule-representation-vs-normalized-tables)
   - [3.3 Idempotent Upsert Queries with Drizzle](#33-idempotent-upsert-queries-with-drizzle)
4. [Timezone & Operational Schedule Evaluation Engine](#4-timezone--operational-schedule-evaluation-engine)
   - [4.1 Timezone Normalization with ECMA-402 `Intl.DateTimeFormat`](#41-timezone-normalization-with-ecma-402-intldatetimeformat)
   - [4.2 Day & Operational Interval Comparison Algorithm](#42-day--operational-interval-comparison-algorithm)
   - [4.3 Edge Cases: Midnight Boundaries & Closed Days](#43-edge-cases-midnight-boundaries--closed-days)
5. [Inbound Webhook Pipeline & Automation Hierarchy](#5-inbound-webhook-pipeline--automation-hierarchy)
   - [5.1 Current Webhook Ingestion Pipeline](#51-current-webhook-ingestion-pipeline)
   - [5.2 Trigger Criteria: Welcome Auto-Reply](#52-trigger-criteria-welcome-auto-reply)
   - [5.3 Trigger Criteria & Throttling: Off-Hours Auto-Reply](#53-trigger-criteria--throttling-off-hours-auto-reply)
   - [5.4 Execution Precedence (Off-Hours vs Flow vs AI)](#54-execution-precedence-off-hours-vs-flow-vs-ai)
6. [Frontend State Synchronization & REST API Design](#6-frontend-state-synchronization--rest-api-design)
   - [6.1 Server Component Hydration](#61-server-component-hydration)
   - [6.2 Optimistic Updates & Error Rollback](#62-optimistic-updates--error-rollback)
7. [Primary Source Citations & References](#7-primary-source-citations--references)

---

## 1. Executive Summary

In customer support and conversational commerce on WhatsApp, instant responsiveness directly affects lead conversion rates and customer satisfaction. The `whatsapp-portal` currently provides a user interface in [components/manage/LiveChatSettingsTab.tsx](file:///g:/CompanyDigitalDose/whatsapp-portal/components/manage/LiveChatSettingsTab.tsx) that allows business tenants to configure:
1. **Welcome Auto-Reply**: An automated greeting triggered when a customer initiates contact during operating hours.
2. **Off-Hours Auto-Reply**: An automated notice triggered when a customer contacts the business outside operational availability.
3. **Working Hours Schedules**: Day-by-day opening and closing times paired with an official IANA timezone.

However, these settings were historically stored in client-side browser `localStorage`. Because incoming WhatsApp customer messages are delivered to Meta's serverless HTTP webhook endpoint ([app/api/whatsapp/webhook/route.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts)) entirely in the background without active browser sessions, client-side storage renders automated replies impossible.

This investigation establishes the technical architecture required to:
- Persist live chat operational settings in PostgreSQL using Drizzle ORM.
- Safely evaluate operational schedules in Node.js/Bun without introducing heavy third-party timezone dependencies.
- Wire Welcome and Off-Hours dispatch into the inbound webhook routing pipeline with session debouncing, avoiding customer spam and respecting Meta Cloud API guidelines.

---

## 2. Meta WhatsApp Cloud API Session Constraints

### 2.1 The 24-Hour Customer Care Window
According to official Meta Cloud API specifications ([Meta Webhook Components Reference](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components)):
- When a WhatsApp customer sends any inbound message (text, media, location, or interactive response), Meta initiates a **24-hour Customer Care Window** (also known as a customer service window).
- During this active 24-hour window, the business is permitted to send **free-form text and media messages** directly to the customer via the Graph API endpoint:
  ```http
  POST https://graph.facebook.com/v26.0/{PHONE_NUMBER_ID}/messages
  Authorization: Bearer {ACCESS_TOKEN}
  Content-Type: application/json

  {
    "messaging_product": "whatsapp",
    "recipient_type": "individual",
    "to": "{CUSTOMER_PHONE_NUMBER}",
    "type": "text",
    "text": { "body": "Thank you for contacting us! Someone will assist you shortly." }
  }
  ```
- **Crucial Architectural Guarantee**: Because both the Welcome Auto-Reply and the Off-Hours Auto-Reply are triggered strictly in response to an *incoming* customer message received at the webhook, the 24-hour customer care window is **guaranteed to be active**. Therefore, free-form text messages can be transmitted immediately without needing approved Meta Message Templates.

### 2.2 Free-Form Outbound Text Messages
Unlike broadcast campaigns (which require pre-approved Meta Utility or Marketing templates), live chat auto-replies use free-form text:
- Character limit: Maximum 4,096 characters per message.
- URL previews: Can be disabled (`preview_url: false`) to minimize payload overhead.
- Inbound context linkage: The outbound reply can optionally reference the triggering message via `context.message_id`, rendering the message as an in-reply-to quote in WhatsApp.

### 2.3 Cost & Tier Implications of Automated Replies
- Under Meta's conversation-based pricing model:
  - When a customer initiates contact, a **Service Conversation** is created.
  - As of 2024–2026 Meta pricing rules, businesses receive 1,000 free service conversations per month across their WABA.
  - Sending an immediate auto-reply (Welcome or Off-Hours) falls under this already-opened Service Conversation and does not trigger additional template fees or open a separate marketing conversation.

---

## 3. Database Architecture & Drizzle ORM Model

### 3.1 Relational Design & Tenant Isolation
The portal follows a strict tenant isolation pattern where data is keyed to `users.id` (UUID). 

```
               ┌───────────────────────┐
               │         users         │
               │───────────────────────│
               │ id: uuid (PK)         │
               │ email, role, etc.     │
               └───────────┬───────────┘
                           │ 1
                           │
                           │ 1 (CASCADE)
               ┌───────────▼───────────┐
               │  live_chat_settings   │
               │───────────────────────│
               │ id: uuid (PK)         │
               │ user_id: uuid (FK)    │  <-- UNIQUE index
               │ welcome_enabled       │
               │ welcome_message       │
               │ off_hours_enabled     │
               │ off_hours_message     │
               │ timezone: varchar     │
               │ schedules: jsonb      │
               │ created_at, updated_at│
               └───────────────────────┘
```

#### Why a Dedicated Table is Optimal:
1. **Decoupling from Credentials**: [lib/db/schema/business-credentials.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/db/schema/business-credentials.ts) holds Meta API secrets, access tokens, WABA IDs, and CAPI dataset IDs. Coupling conversational auto-replies into the credentials table violates single-responsibility principles and complicates credential rotation.
2. **Lazy Initialization**: If a user never customizes their live chat settings, no row is created. The backend queries return structured defaults in code.
3. **Independent Caching & Query Invalidation**: Changes to live chat schedules do not require re-fetching or re-encrypting API tokens.

### 3.2 JSONB Schedule Representation vs Normalized Tables
There are two ways to store day-of-week operating schedules:
- **Approach A (Normalized)**: A child table `live_chat_schedules` with 7 rows per user (`id`, `settings_id`, `day_of_week`, `is_enabled`, `start_time`, `end_time`).
- **Approach B (JSONB Column)**: A single `schedules` JSONB column storing an array of 7 day objects:
  ```json
  [
    { "day": "Monday", "enabled": true, "startTime": "09:30", "endTime": "18:30" },
    { "day": "Tuesday", "enabled": true, "startTime": "09:30", "endTime": "18:30" },
    { "day": "Wednesday", "enabled": true, "startTime": "09:30", "endTime": "18:30" },
    { "day": "Thursday", "enabled": true, "startTime": "09:30", "endTime": "18:30" },
    { "day": "Friday", "enabled": true, "startTime": "09:30", "endTime": "18:30" },
    { "day": "Saturday", "enabled": true, "startTime": "10:00", "endTime": "16:00" },
    { "day": "Sunday", "enabled": false, "startTime": "10:00", "endTime": "14:00" }
  ]
  ```

#### Decision Rationale:
JSONB is strongly recommended and accepted for this domain:
- The schedule is always read and updated as a complete 7-day atomic document. There is never a query that says "find all businesses open on Tuesday at 3 PM".
- In PostgreSQL, JSONB provides binary decomposition with negligible overhead for small payloads (< 1 KB).
- Drizzle ORM provides typed JSONB columns via `jsonb("schedules").$type<DaySchedule[]>()`, giving full TypeScript type-safety across compile-time and runtime.

### 3.3 Idempotent Upsert Queries with Drizzle
When the tenant clicks "Save" or toggles a switch, the mutation must be idempotent. Using PostgreSQL's `ON CONFLICT (user_id) DO UPDATE`:

```typescript
export async function upsertLiveChatSettings(
  userId: string,
  data: Partial<NewLiveChatSettings>
): Promise<LiveChatSettings> {
  const [result] = await db
    .insert(liveChatSettings)
    .values({
      userId,
      ...data,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: liveChatSettings.userId,
      set: {
        ...data,
        updatedAt: new Date(),
      },
    })
    .returning();

  return result;
}
```

---

## 4. Timezone & Operational Schedule Evaluation Engine

### 4.1 Timezone Normalization with ECMA-402 `Intl.DateTimeFormat`
When a customer sends a message at UTC timestamp $T$, the server must evaluate whether that moment falls within the tenant's operating hours.

A critical challenge: The UI dropdown in [LiveChatSettingsTab.tsx](file:///g:/CompanyDigitalDose/whatsapp-portal/components/manage/LiveChatSettingsTab.tsx) contains user-friendly labels with UTC offsets:
- `"Asia/Calcutta (+05:30)"`
- `"UTC (00:00)"`
- `"America/New_York (-05:00)"`
- `"Europe/London (+00:00)"`
- `"Asia/Dubai (+04:00)"`
- `"Asia/Singapore (+08:00)"`

#### Timezone Parsing Strategy:
Standard JavaScript runtime `Intl.DateTimeFormat` requires standard IANA time zone identifiers (e.g. `"Asia/Calcutta"`, `"America/New_York"`). Passing `"Asia/Calcutta (+05:30)"` directly to `Intl.DateTimeFormat` will throw a `RangeError: Invalid time zone specified`.

Therefore, the evaluation engine must normalize the timezone string:
```typescript
export function extractIanaTimezone(rawTimezone: string): string {
  if (!rawTimezone) return "Asia/Kolkata";
  
  // Extract identifier before the first space or parenthesis
  const parts = rawTimezone.trim().split(/[\s(]/);
  const candidate = parts[0];

  // Map legacy / alternative names if necessary
  if (candidate === "Asia/Calcutta") return "Asia/Kolkata";

  try {
    // Validate with Intl
    Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return "Asia/Kolkata"; // Fallback to Indian Standard Time (portal default)
  }
}
```

### 4.2 Day & Operational Interval Comparison Algorithm
To determine if current time is within hours:

```typescript
export function isWithinWorkingHours(
  timezoneStr: string,
  schedules: DaySchedule[],
  targetDate: Date = new Date()
): boolean {
  if (!schedules || schedules.length === 0) return true;

  const ianaZone = extractIanaTimezone(timezoneStr);

  // Format current target date into the tenant's local time components
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: ianaZone,
    weekday: "long",   // e.g. "Monday"
    hour: "2-digit",   // e.g. "09" or "21"
    minute: "2-digit", // e.g. "30"
    hour12: false,     // 24-hour format "00" through "23"
  });

  const parts = formatter.formatToParts(targetDate);
  const weekday = parts.find((p) => p.type === "weekday")?.value || "";
  const hour = parts.find((p) => p.type === "hour")?.value || "00";
  const minute = parts.find((p) => p.type === "minute")?.value || "00";

  const currentLocalMinutes = parseInt(hour, 10) * 60 + parseInt(minute, 10);

  // Find the schedule configuration for this specific day
  const daySchedule = schedules.find(
    (s) => s.day.toLowerCase() === weekday.toLowerCase()
  );

  // If the day is not enabled or not found, business is CLOSED
  if (!daySchedule || !daySchedule.enabled) {
    return false;
  }

  // Parse startTime and endTime ("HH:MM")
  const [startH, startM] = daySchedule.startTime.split(":").map(Number);
  const [endH, endM] = daySchedule.endTime.split(":").map(Number);

  const startMinutes = (startH || 0) * 60 + (startM || 0);
  const endMinutes = (endH || 0) * 60 + (endM || 0);

  // Check if current minutes fall within [startTime, endTime)
  return currentLocalMinutes >= startMinutes && currentLocalMinutes < endMinutes;
}
```

### 4.3 Edge Cases: Midnight Boundaries & Closed Days
1. **Disabled Day (e.g. Sunday)**: If `enabled === false`, `isWithinWorkingHours` returns `false` all 24 hours of that day.
2. **Day Boundary / Midnight Overlap**: Schedules in the portal are specified per calendar day (e.g., 09:30 to 18:30). If a business operates past midnight (e.g. 20:00 to 02:00), it can be represented as two distinct intervals or handled where `endMinutes < startMinutes` (overnight spanning). For standard daytime portals, standard interval bounds `[startTime, endTime)` prevent boundary leaks.

---

## 5. Inbound Webhook Pipeline & Automation Hierarchy

### 5.1 Current Webhook Ingestion Pipeline
In [app/api/whatsapp/webhook/route.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts):
1. Meta sends HTTP POST with inbound `messages` array.
2. The endpoint verifies HMAC signature, identifies tenant `businessCredentials` via `phone_number_id`, and matches/creates `contacts` and `conversations`.
3. The message is inserted into `messages` table with status `"delivered"`.
4. Real-time Socket.IO and Redis Pub/Sub events are emitted.
5. In line 716, `routeInboundCustomerMessage()` in [lib/flows/flow-router.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/flows/flow-router.ts) is called non-blockingly.

### 5.2 Trigger Criteria: Welcome Auto-Reply
- **Objective**: Welcome new customers or greet returning customers who start a fresh conversation inquiry during working hours.
- **Rule**:
  1. `welcomeEnabled === true`.
  2. `isWithinWorkingHours(...) === true`.
  3. Conversation condition:
     - The conversation was just created for this inbound query (`conversation.createdAt` within the last 60 seconds), OR
     - The previous conversation message was over 24 hours ago (conversation window reopened).
  4. Human agent guard: If the conversation is currently assigned to a human agent and has an outbound message sent within the last hour, do not interrupt.

### 5.3 Trigger Criteria & Throttling: Off-Hours Auto-Reply
- **Objective**: Inform customers that the business is closed, giving expected reopening times.
- **Rule**:
  1. `offHoursEnabled === true`.
  2. `isWithinWorkingHours(...) === false`.
  3. **Strict Throttling (1 time per off-hours session)**:
     - Check whether an outbound message with `metadata.autoReplyType === "off_hours"` was already dispatched to this customer within the past 12–24 hours (or since the business closed for the day).
     - If already dispatched, do NOT send another off-hours message. This prevents spamming customers who send multiple messages in rapid succession late at night.

### 5.4 Execution Precedence (Off-Hours vs Flow vs AI)
As agreed during architectural grilling:
1. **Tier 0: Off-Hours Evaluation**:
   - If outside working hours and `offHoursEnabled` is true:
     - Send Off-Hours message (if not throttled).
     - **Return immediately**: Do not execute Start Node Flow triggers or AI Chatbot completions. When the business is closed, automated chatbots should not engage in lengthy conversations that simulate an open office unless explicitly configured.
2. **Tier 1: Welcome Message Evaluation**:
   - If inside working hours and `welcomeEnabled` is true:
     - Send Welcome message if it is a new/reopened conversation.
     - **Proceed to Tier 2/3**: Let Flow Builder or AI Assistant handle the customer's specific question.
3. **Tier 2: Flow Builder Session Progression & Trigger Match**:
   - Continues active multi-step flow or matches trigger keywords.
4. **Tier 3: AI Assistant Fallback**:
   - If no flow matches, OpenRouter/OpenAI generates an intelligent text reply.

---

## 6. Frontend State Synchronization & REST API Design

### 6.1 Server Component Hydration
To eliminate UI layout shift and spinners:
- In [app/(dashboard)/manage/page.tsx](file:///g:/CompanyDigitalDose/whatsapp-portal/app/%28dashboard%29/manage/page.tsx), add:
  ```typescript
  const [credential, initialAgents, fullUser, userPlan, initialLiveChatSettings] = 
    await Promise.all([
      getBusinessCredentialsByUserId(user.id).catch(() => null),
      getAgentsByUserId(user.id).catch(() => []),
      getUserById(user.id).catch(() => null),
      getUserPlanWithUsage(user.id).catch(() => null),
      getLiveChatSettingsByUserId(user.id).catch(() => null),
    ]);
  ```
- Pass `initialLiveChatSettings` as a prop through `ManageClient` to `LiveChatSettingsTab`.

### 6.2 Optimistic Updates & Error Rollback
In [LiveChatSettingsTab.tsx](file:///g:/CompanyDigitalDose/whatsapp-portal/components/manage/LiveChatSettingsTab.tsx):
- Toggling Welcome or Off-Hours triggers an immediate state toggle (`setWelcomeEnabled(!welcomeEnabled)`) and makes a background `PUT /api/manage/live-chat-settings`.
- If the network fails, revert the state toggle and display an error toast notification.
- "Save Working Hours" triggers a discrete button loading state (`isSavingHours`), sending the full schedule payload to the API.

---

## 7. Primary Source Citations & References

1. **Meta WhatsApp Cloud API Messages Reference**:
   - URL: `https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages`
   - Governs outbound message payloads, recipient types, and free-form text constraints within the 24-hour service window.
2. **Meta Webhooks Guide for WhatsApp**:
   - URL: `https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components`
   - Defines inbound message structure, `from` phone numbers, and webhook timestamps.
3. **ECMA-402 Internationalization API Specification**:
   - URL: `https://tc39.es/ecma402/#sec-intl.datetimeformat`
   - Standard governing timezone-aware parsing via `Intl.DateTimeFormat` across all modern ECMAScript engines (V8, JavaScriptCore, Bun).
4. **Drizzle ORM PostgreSQL Guide**:
   - URL: `https://orm.drizzle.team/docs/column-types/pg`
   - References `pgTable`, `uuid`, `varchar`, `jsonb`, and `onConflictDoUpdate` semantics.
5. **Project Architecture Codebases**:
   - Webhook Ingestion: [app/api/whatsapp/webhook/route.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts)
   - Flow Routing: [lib/flows/flow-router.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/flows/flow-router.ts)
   - Meta Dispatch: [lib/meta/whatsapp-messaging.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts)
   - UI Component: [components/manage/LiveChatSettingsTab.tsx](file:///g:/CompanyDigitalDose/whatsapp-portal/components/manage/LiveChatSettingsTab.tsx)
