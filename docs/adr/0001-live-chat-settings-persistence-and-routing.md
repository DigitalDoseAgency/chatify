# 0001: Live Chat Settings Persistence and Inbound Routing

## Context and Decision
The portal's Live Chat settings (Welcome message, Off-Hours message, and Working Hours schedules) were previously stored in browser `localStorage`, preventing server-side inbound webhook automation. We decided to persist these settings in a dedicated `live_chat_settings` PostgreSQL table linked 1-to-1 with each tenant (`users.id`) and evaluate them directly inside the inbound WhatsApp webhook routing pipeline. Off-Hours replies take precedence when outside operational schedules and are dispatched once per off-hours interaction window, halting further AI or Flow automation to avoid redundant customer messaging.

## Considered Options
- **Dedicated `live_chat_settings` table (Accepted)**: Keeps messaging automation preferences modular, decoupled from Meta Cloud API access tokens, and cleanly queryable with a 1:1 user foreign key.
- **Extend `business_credentials` table**: Avoided to keep authentication/API tokens separate from operational messaging preferences.
- **Client-only `localStorage`**: Rejected because incoming WhatsApp webhooks are server-side background events that cannot read browser state.

## Consequences
- The database record is created lazily on the tenant's first explicit save or toggle action.
- The webhook pipeline checks working hours against the tenant's configured timezone and day schedule before initiating automated responses.
- Off-hours auto-replies suppress AI Chat Assistant and Flow triggers, preventing automated conversations when the business is closed.

## Amendment (September 2026): Domain Realignment to `business_settings`
- Renamed the conceptual domain and table from `live_chat_settings` to `business_settings`. Operational availability, timezone evaluation, welcome greetings, and off-hours messaging govern the overall business tenant's operational profile across all incoming messaging channels (Flows, AI chatbots, Live Chat).
- Database table renamed to `business_settings` with a backward-compatible view `live_chat_settings`.
- Drizzle ORM exports `businessSettings` with aliases for `liveChatSettings`.
- REST API expanded to `/api/manage/business-settings` with `/api/manage/live-chat-settings` remaining as a backwards-compatible alias.

