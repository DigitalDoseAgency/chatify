# 02: Conversation Read Route 30-Day Guard & Database Status Cascade

**What to build:** An end-to-end hardened `POST /api/conversations/[id]/read` route handler that resets conversation unread counts, cascades `read` delivery status across all inbound messages in that thread in local database storage, enforces a 30-day pre-flight age check to prevent Meta error 131009, and dispatches the mark-as-read receipt to Meta Cloud API asynchronously. When invoked, it broadcasts real-time Socket.IO and Redis Pub/Sub events so all active agents see the cleared badge count and read status immediately.

**Blocked by:** 01: Core Meta Graph API v26.0 Mark-as-Read Dispatcher & Error Contract

**Status:** resolved

- [x] In `app/api/conversations/[id]/read/route.ts`, implement a 30-day pre-flight check on `lastInbound.createdAt`. If older than 30 days, skip the Meta Cloud API call to prevent error 131009 and log an informational note.
- [x] Atomically cascade `status = 'read'` across all inbound messages in the database belonging to that conversation where `status = 'delivered'` and `direction = 'inbound'`.
- [x] Dispatch `markWhatsAppMessageAsRead` non-blockingly using tenant credentials (`phoneNumberId`, `accessToken`).
- [x] Emit real-time `conversation:read` and `conversation:updated` events to all tenant agent sessions.
- [x] Add integration tests in `tests/api/conversations-read.test.ts` covering:
  - Standard conversation mark-as-read (dispatches to Meta, cascades local message status, resets unread count).
  - Conversation with latest message older than 30 days (bypasses Meta call, resets unread count, no error returned).
  - Tenant isolation & unauthorized session rejection.
  - Conversation with no inbound messages (safely resets unread count, skips Meta call).
