# 0003. Asynchronous BullMQ Worker for Billing Webhooks

We decided to handle Razorpay subscription webhooks using a two-stage asynchronous pipeline—verifying and idempotently acknowledging the HTTP request within milliseconds before delegating state mutations to a dedicated BullMQ queue worker—rather than processing billing transactions synchronously inside the Next.js API route handler.

## Context
Payment gateways such as Razorpay impose strict HTTP response timeouts (typically 5 seconds) on webhook endpoints. In a multi-tenant application, processing a subscription event (e.g., `subscription.charged` or `subscription.halted`) involves multiple database transactions: verifying signatures, checking idempotency tables, mutating `subscriptions` and `users` records, creating `invoices`, recalculating quota entitlements, and notifying browser clients. Under high database load or connection pool contention, synchronous execution risks exceeding the timeout, causing Razorpay to re-deliver the event and trigger false failures.

## Decision
1. Verify the cryptographic HMAC-SHA256 signature synchronously in the Next.js API route handler (`/api/billing/webhook/razorpay`).
2. Perform an atomic insert of the unique Razorpay event ID into the `processed_webhook_events` table. If a duplicate key violation occurs, return an immediate `200 OK`.
3. Push the validated event payload to a dedicated BullMQ queue (`billing-events`) and return `200 OK` to Razorpay in under 300ms.
4. Process billing state transitions, invoice creation, and plan entitlement updates inside the standalone TypeScript BullMQ worker process ([scripts/worker.ts](file:///g:/CompanyDigitalDose/whatsapp-portal/scripts/worker.ts)).
5. Broadcast real-time subscription status changes to connected tenant sessions via the existing Socket.IO Redis adapter.

## Consequences
- Guarantees near-zero webhook timeout drops from Razorpay.
- Protects database connection pools against burst spikes during batch renewal windows.
- Decouples external billing event ingestion from Next.js serverless execution limits.
- Requires running the BullMQ worker process continuously alongside the web application.
