# 01: Core Meta Graph API v26.0 Mark-as-Read Dispatcher & Error Contract

**What to build:** An enhanced, strongly-typed dispatcher for marking WhatsApp messages as read via Meta Cloud API Graph API v26.0 (`markWhatsAppMessageAsRead`). The dispatcher constructs the exact Meta payload (`messaging_product: "whatsapp"`, `status: "read"`, `message_id`), targeting `https://graph.facebook.com/v26.0/{phoneNumberId}/messages`. On success, it returns a structured result `{ success: true }`. On failure, it parses Meta's error payload into structured diagnostics (`errorCode`, `errorMessage`) rather than throwing exceptions or losing error codes, enabling callers to handle expired IDs (131009), invalid credentials (190), and rate limits (130429).

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Update `markWhatsAppMessageAsRead` in `lib/meta/whatsapp-messaging.ts` to return `Promise<MarkMessageReadResult>` containing `{ success: boolean; errorCode?: number; errorMessage?: string }`.
- [x] Ensure the request payload strictly complies with Meta specifications: `{"messaging_product": "whatsapp", "status": "read", "message_id": messageId}` targeting `v26.0`.
- [x] Parse error objects from Meta API responses and capture `error.code` and `error.message`.
- [x] Maintain backwards compatibility for existing callers where a truthy check on the returned result is used.
- [x] Add unit tests in `tests/meta/mark-as-read.test.ts` verifying HTTP 200 OK success, error response parsing (131009, 190, 130429), and payload formatting.
