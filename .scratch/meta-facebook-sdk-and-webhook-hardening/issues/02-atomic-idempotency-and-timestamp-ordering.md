# 02: Atomic Idempotent Ingestion & Timestamp-Aware Status Machine

**What to build:** Concurrent duplicate webhook deliveries for the same Meta message ID (`wamid`) are absorbed atomically without throwing PostgreSQL unique constraint violation exceptions. Status delivery receipts (`sent`, `delivered`, `read`, `failed`) record and compare Meta's event epoch timestamp, ensuring that late or out-of-order webhook deliveries never regress a message from a more advanced state to a stale state.

**Blocked by:** 01: Eliminate Cross-Tenant Fallback & Enforce Strict Webhook Isolation

**Status:** resolved

- [x] Message creation queries use atomic insert with conflict avoidance (`onConflictDoNothing` on `meta_message_id`), safely handling concurrent duplicate webhook deliveries without throwing unhandled database exceptions.
- [x] If a duplicate message insert is attempted concurrently, the operation resolves gracefully and does not duplicate conversations or emit duplicate socket events.
- [x] In `updateMessageStatus`, incoming status receipts evaluate the event epoch timestamp (`statusObj.timestamp`) alongside status hierarchy.
- [x] A retried or delayed `sent` or `delivered` receipt with an older epoch timestamp than the currently recorded status cannot overwrite a `read` status.
- [x] Companion device errors and failure updates preserve timestamp integrity while recording detailed error codes and diagnostic descriptions.
- [x] Automated tests verify concurrent message insertion idempotency and out-of-order status receipt progression.
