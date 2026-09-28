# 04: Pre-Flight Production Health and Infrastructure Diagnostics

**What to build:** An enhanced health probe endpoint (`/api/admin/health`) that checks real-time database query latency, Redis queue broker responsiveness, and Meta Webhook token configuration to empower automated uptime monitoring and pre-flight cutover verification.

**Blocked by:** 01 (Cryptographic Session Secret Guard), 02 (Supabase Key Normalization), 03 (Database Schema Alignment)

**Status:** resolved

- [x] `GET /api/admin/health` executes a database ping (`SELECT 1`), recording round-trip latency in milliseconds.
- [x] `GET /api/admin/health` tests Redis connectivity via `redis.ping()` and verifies BullMQ broker responsiveness.
- [x] The endpoint inspects the presence of essential Meta Cloud API configuration variables (`META_WEBHOOK_VERIFY_TOKEN`, `META_APP_SECRET`).
- [x] Returns HTTP 200 with structured JSON telemetry when all services are healthy, or HTTP 503 if a critical dependency is down.
