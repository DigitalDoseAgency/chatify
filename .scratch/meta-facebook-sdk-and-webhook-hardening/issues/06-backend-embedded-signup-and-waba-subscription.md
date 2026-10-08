# 06: Backend Embedded Signup Token Exchange & Automated WABA Subscription

**What to build:** An authenticated API endpoint (`POST /api/whatsapp/embedded-signup`) receives the authorization code, WABA ID, and Phone Number ID from the frontend popup flow. It exchanges the authorization code for a 60-day long-lived access token, automatically executes `POST /{wabaId}/subscribed_apps` with `subscribed_fields: ["messages"]` to ensure live webhook delivery, fetches verified phone metadata, and persists the business credentials to PostgreSQL.

**Blocked by:** 05: In-Page WhatsApp Embedded Signup Flow with sessionInfoListener

**Status:** resolved

- [x] Create route handler `POST /api/whatsapp/embedded-signup` requiring authenticated tenant session via `requireAuth()`.
- [x] Validate request body containing `code`, and optional `wabaId` and `phoneNumberId`.
- [x] Exchange short-lived authorization code for a long-lived access token (~60 days validity) via Meta Graph API v26.0.
- [x] Automatically execute `POST /{wabaId}/subscribed_apps` with `subscribed_fields: ["messages"]`, logging success or detailed error diagnostics.
- [x] Fetch verified phone number details (verified name, display phone number, quality rating, messaging limit tier) using the resolved access token.
- [x] Upsert the resolved credentials into `business_credentials` for the authenticated user, linking the WABA and Phone Number ID.
- [x] Return `{ success: true }` on completion or structured error messages on token exchange failure.
- [x] Automated tests verify token exchange, WABA subscription dispatch, and database persistence.
