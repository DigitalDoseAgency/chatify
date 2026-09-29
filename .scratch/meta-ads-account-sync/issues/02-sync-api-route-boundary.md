# 02: Sync API Route Boundary & Auto-Hydration Endpoint

**What to build:** An authenticated API route boundary (`POST /api/whatsapp/ads/sync` and `GET /api/whatsapp/ads?sync=true`) that validates business tenant credentials, coordinates the ingestion service, catches and translates Meta API exceptions, and returns normalized ad lists and sync counters to the client.

**Blocked by:** 01: Ad Ingestion Core Service & Upsert Engine.

**Status:** closed

- [x] Rejects unauthenticated or non-business tenant sessions with HTTP 401/403.
- [x] Validates that an active `adAccountId` and Meta Marketing API access token are present before initiating sync, returning clean HTTP 400 errors with actionable guidance if missing.
- [x] Invokes the ingestion engine to synchronize ads from Meta and updates the local entity store.
- [x] Returns a structured JSON payload with `success: true`, `syncedCount`, `totalFound`, and the updated array of ad objects.
- [x] Enhances `GET /api/whatsapp/ads` with an optional `?sync=true` query flag to allow auto-syncing during initial page hydration.
- [x] Translates Meta Graph API exceptions into user-friendly error diagnostics without crashing or exposing raw stack traces.

