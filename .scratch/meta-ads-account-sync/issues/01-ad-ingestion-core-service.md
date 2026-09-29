# 01: Ad Ingestion Core Service & Upsert Engine

**What to build:** An ingestion service that queries the connected Meta Ad Account (`act_{adAccountId}`) via Meta Graph API v26.0 with nested field expansion and cursor-based pagination, parses parent campaigns, ad sets, creatives, and telemetry metrics, and reconciles them into the local repository using an atomic upsert on the unique Meta Ad ID.

**Blocked by:** None (can start immediately).

**Status:** closed

- [x] Connects to official Meta Marketing API `GET /v26.0/act_{adAccountId}/ads` using the tenant's valid access token.
- [x] Expands nested fields (`campaign`, `adset`, `creative`, and `insights`) in a single query to eliminate waterfall latencies.
- [x] Applies server-side status filtering to exclude permanently deleted or archived ads.
- [x] Traverses cursor-based pagination (`paging.cursors.after`) up to a safety threshold to handle accounts with many campaigns.
- [x] Implements an atomic upsert on the unique Meta Ad ID in PostgreSQL, updating existing records in place and inserting new ones without duplicate key conflicts.
- [x] Correctly parses `cached_insights` (impressions, spend, reach, conversations started) and records the current timestamp as `lastSyncedAt`.
- [x] Handles Meta API error codes (190 expired token, 100 missing permission) returning descriptive typed domain errors.

