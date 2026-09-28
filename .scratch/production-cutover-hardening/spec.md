# Spec: Production Cutover Hardening and Live Readiness

Status: implemented

## Problem Statement

The WhatsApp SaaS Portal has achieved full functional completion across all core modules—including the Meta WhatsApp Cloud API integration, live chat inbox, Opus voice note transcoding pipeline, BullMQ campaign broadcast engine, visual conversational flow builder, team agent role-based access control, and super admin console. The project compiles with zero TypeScript errors and builds cleanly in production mode.

However, to safely take the platform live (while leaving existing live SMS and Meta Ads modules unchanged), several critical cutover, configuration, and resilience gaps must be resolved:

1. **Cryptographic Session Fallback Risk**: If `SESSION_SECRET` is omitted from the deployment environment, the authentication layer currently defaults to a predictable hardcoded string. In a live production environment, this creates a severe security vulnerability where attackers could forge valid session cookies for tenant and admin accounts.
2. **Transient Tunnel URL Dependencies**: Environment configurations currently reference development ngrok tunnel URLs (`condone-cake-colonial.ngrok-free.dev`) for application root URLs, OAuth redirects, and webhook callbacks. Deploying live with transient URLs would cause webhook delivery failures, broken OAuth connection handshakes, and Meta API verification errors.
3. **Environment Variable Naming Drift**: The Supabase client and middleware require `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, whereas standard documentation and deployment templates provide `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Missing either variable leads to unhandled authentication runtime exceptions during edge routing.
4. **Distributed Queue Worker and Redis Resilience**: Bulk marketing broadcasts depend on BullMQ and Redis. If Redis is temporarily disconnected or if the dedicated worker process is not supervised, campaign dispatches could silently stall or fail without alerting administrators.
5. **Database Schema & ORM Model Alignment**: In PostgreSQL, the `business_credentials.id` column is typed as a sequential integer (`int4`), while the ORM schema model declares it as a UUID. While Drizzle permits queries at runtime, the type mismatch creates developer confusion, prevents strict schema push workflows, and introduces subtle typing defects in downstream relations.
6. **Campaign Audience Mock Safety**: In the campaign builder UI, accounts with zero contacts fall back to rendering sample preview records. In production, this can confuse business operators into believing mock recipients will receive live broadcast messages.

---

## Solution

Implement a comprehensive production cutover hardening suite that validates and guarantees platform security, environment consistency, background process resilience, and schema integrity:

1. **Fail-Fast Cryptographic Session Enforcement**:
   - Enforce mandatory presence of a cryptographically secure `SESSION_SECRET` (minimum 32 bytes) in production environments.
   - Refuse application boot or throw explicit runtime configuration errors if `NODE_ENV === "production"` and the secret matches default/insecure fallback values.
2. **Environment & Supabase Key Normalization**:
   - Normalize Supabase initialization across SSR, client, and middleware to accept either `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` or `NEXT_PUBLIC_SUPABASE_ANON_KEY` interchangeably, eliminating configuration mismatches.
   - Ensure dynamic URL resolution prioritizes canonical production domain environment variables (`NEXT_PUBLIC_APP_URL`, `APP_URL`).
3. **Pre-Flight Production Diagnostic Health Check**:
   - Enhance the platform health probe to report real-time connectivity across three essential operational pillars:
     - PostgreSQL database connectivity and query latency.
     - Redis connection status and BullMQ queue broker responsiveness.
     - Meta WhatsApp Webhook handshake and secret configuration status.
4. **Queue Worker Supervision and Graceful Recovery**:
   - Harden the standalone worker daemon with automatic Redis reconnect backoff, unhandled exception traps, and structured health logging.
   - Provide clear production runbooks for continuous worker orchestration via process managers (PM2 / systemd / Docker).
5. **Database ORM Schema Alignment**:
   - Update the business credentials schema definition to match the live PostgreSQL column type (`serial` / `integer`), restoring 100% type purity across the codebase without requiring breaking database migrations.
6. **Production Audience Safeguards**:
   - Clarify the campaign builder audience preview state so that empty contact databases show a dedicated "No contacts found - import contacts" empty-state rather than displaying sample mockup contacts.

---

## User Stories

### Platform Operator & DevOps User Stories

1. As a platform operator, I want the application to refuse to start in production if `SESSION_SECRET` is unset or insecure, so that tenant accounts can never be compromised by forged cookies.
2. As a platform operator, I want the platform health endpoint to verify database and Redis connectivity in real time, so that our uptime monitoring can immediately alert us to infrastructure degradation.
3. As a platform operator, I want the BullMQ background worker to automatically attempt Redis reconnection with exponential backoff if the Redis server restarts, so that queued campaigns resume without manual intervention.
4. As a platform operator, I want all environment variables to have strict validation and clear fallback aliases, so that configuration discrepancies during deployment are immediately surfaced.
5. As a platform operator, I want the web server and background worker to handle `SIGINT` and `SIGTERM` signals cleanly, so that zero-downtime rolling updates do not abort active WhatsApp message dispatches mid-stream.

### Business Tenant & Marketing User Stories

6. As a business owner, I want my WhatsApp Business Account credentials and webhook subscription to remain permanently connected, so that our team never misses inbound customer messages.
7. As a marketing manager, I want the campaign creation wizard to clearly show that zero contacts match when my contact list is empty, so that I am never confused by mock preview records.
8. As a marketing manager, I want bulk broadcast campaigns to respect configured daily limits and rate limits, so that our WhatsApp phone number quality rating remains in the High (Green) tier.
9. As a marketing manager, I want immediate feedback if a campaign cannot be queued due to missing WhatsApp credentials or queue unavailability, so that I can rectify the issue before scheduled dispatch.
10. As a business owner, I want customer opt-out keywords (e.g. STOP) to immediately halt any active or scheduled broadcasts to that recipient, so that our business complies with Meta anti-spam policies.

### Customer & Live Chat Support User Stories

11. As a customer service agent, I want inbound WhatsApp messages and media attachments to appear in my inbox within milliseconds, so that I can provide prompt support to customers.
12. As a customer service agent, I want browser-recorded voice notes to play smoothly with native WhatsApp waveforms on the customer's device, so that voice communications are clear and professional.
13. As a customer service agent, I want the system to warn me if the 24-hour customer service window has elapsed and guide me to select an approved Message Template, so that our team complies with Meta messaging policies.
14. As a customer messaging a business, I want automated welcome greetings during business hours and off-hours notices outside scheduled hours, so that I always know when to expect an agent response.
15. As a customer who clicks a Facebook or Instagram Click to WhatsApp ad, I want the business conversation to recognize my ad referral context, so that the business understands the product I am interested in.

---

## Implementation Decisions

### 1. Cryptographic Security Guard
- In the session management module, inspect `NODE_ENV`. If running in production and `SESSION_SECRET` is undefined, empty, or equals the static development fallback, throw an explicit, fatal configuration error during startup.
- In non-production environments, maintain the development fallback with a logged security warning to preserve smooth local development workflows.

### 2. Supabase Environment Variable Resolution Seam
- Create a unified resolution helper for Supabase anonymous/publishable keys that tests `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` first, falls back to `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and falls back to `SUPABASE_ANON_KEY`.
- Apply this helper across the browser client, server component client, and middleware session refresher.

### 3. Business Credentials Schema Alignment
- Update the primary key declaration in the business credentials schema from `uuid("id")` to `serial("id")` (or `integer("id")`), matching the live PostgreSQL `int4` column type.
- Ensure all query helper return types reflect `number` for `BusinessCredential.id` while preserving `userId` as `string` (UUID).

### 4. Production Health Diagnostics Endpoint
- Enhance `/api/admin/health` to perform three checks:
  - Database ping via `SELECT 1`.
  - Redis ping via `redis.ping()` with latency recording.
  - Verification that `META_WEBHOOK_VERIFY_TOKEN` and `META_APP_SECRET` are non-empty.
- Return structured JSON with HTTP 200 when healthy, or HTTP 503 if any core dependency is unreachable.

### 5. Campaign Form Audience Zero-State Guard
- In the campaign creator component, decouple the preview contact calculation from hardcoded mock records.
- When `matchedContactsCount === 0`, render an informative empty state informing the user that no contacts currently match their selected demographic filters.

---

## Testing Decisions

### What Makes a Good Test
- **External Behavior Over Implementation Details**: Tests must interact through public module APIs, HTTP route handlers, and database queries rather than spying on private functions or internal state variables.
- **Hermetic & Independent**: Tests must not rely on execution order or leave dirty state in shared databases.

### Modules to Test
1. **Session Cryptographic Validation**:
   - Verify that session cookie creation and verification succeeds with a 32-byte secret.
   - Verify that session verification fails and rejects tampered or expired tokens.
   - Verify that production mode throws when `SESSION_SECRET` is missing.
2. **Supabase Key Fallback**:
   - Verify that the Supabase client initializes correctly when only `NEXT_PUBLIC_SUPABASE_ANON_KEY` is provided.
   - Verify that it initializes correctly when only `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is provided.
3. **Health Check Endpoint**:
   - Verify that `GET /api/admin/health` returns status `healthy` with database latency metrics when connections succeed.
   - Verify appropriate error status reporting when dependencies are mocked as offline.
4. **Schema Query Integrity**:
   - Verify that `getBusinessCredentialsByUserId` and `saveBusinessCredentialsForUser` correctly select and update records without type conversion errors.

### Prior Art in Codebase
- Existing test suites under `tests/auth/`, `tests/webhook/`, and `tests/admin/` provide standard patterns for mocking request headers, cookies, and database interactions.

---

## Out of Scope

- **SMS Prototype / Variant Modules**: As requested by the user, the SMS prototype modules remain in their current state with no modifications.
- **Meta Ads Campaign Wizard**: The Meta Ads creation wizard and OAuth flow are active and will not be altered in this cutover specification.
- **Dedicated E-Commerce ERP**: The `/orders` dashboard will continue to display conversation-level WhatsApp order notices; a full multi-stage order fulfillment and inventory tracking suite is out of scope.

---

## Further Notes

- Once this hardening spec is executed, production deployment requires:
  1. Setting `SESSION_SECRET` and live domain URLs in production host environment variables.
  2. Starting the background worker (`bun run worker`) under PM2 or container supervisor.
  3. Updating the Meta Developer Console Webhook Callback URL to point to the live domain.
