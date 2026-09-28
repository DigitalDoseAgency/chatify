# 06: Queue Worker Daemon Resilience and Production Runbook

**What to build:** Harden the background BullMQ campaign broadcast worker with automatic Redis reconnection backoff, exception handling, and produce an operational production runbook for orchestrating the worker as a continuous background daemon (PM2 / systemd / Docker).

**Blocked by:** 04 (Production Health Diagnostics)

**Status:** resolved

- [x] `scripts/worker.ts` handles transient Redis disconnections with exponential reconnection backoff and does not exit prematurely on network blips.
- [x] Worker traps `SIGINT` and `SIGTERM` signals, closes the queue gracefully, and allows in-flight jobs to complete or return to the queue.
- [x] A dedicated production deployment runbook is published documenting how to run `next start` and `bun run worker` under process managers (PM2 / Docker / systemd) with persistent Redis.
