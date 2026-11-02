# WhatsApp SaaS Portal — System Context & Domain Architecture

A production-grade, multi-tenant WhatsApp Business Cloud API and Meta Marketing platform empowering businesses to manage audience contacts, engage in real-time two-way customer messaging, broadcast targeted marketing campaigns, automate conversational flows, launch Click to WhatsApp (CTWA) ads, and track closed-loop server-side conversions.

---

## 1. System Overview & Multi-Tenancy Architecture

### High-Level Mission
The WhatsApp SaaS Portal serves as an all-in-one conversational CRM, marketing automation suite, and advertising hub built directly on Meta's official WhatsApp Business Cloud API (Graph API `v26.0`) and Meta Marketing API. It provides businesses with an end-to-end operational workspace to connect their WhatsApp Business Accounts (WABAs), manage live customer interactions across dedicated agent teams, execute high-volume broadcast campaigns with distributed background queues, create visual chatbot graphs, run targeted Click to WhatsApp advertising campaigns, and feed conversion data back into Meta Datasets via the Conversions API (CAPI).

### Multi-Tenancy & Workspace Isolation
The platform implements a strict row-level multi-tenancy model scoped by tenant identifier:
- **Tenant Workspace Isolation**: All core operational data—including contacts, conversations, messages, campaigns, flows, credentials, and ads—is isolated in PostgreSQL using tenant `user_id` foreign keys with database-level cascading constraints.
- **Three-Tier Role Hierarchy**:
  1. `admin`: Platform operator with system-wide oversight across tenant accounts, credential statuses, user activation toggling, and global telemetry.
  2. `business`: Tenant account holder managing business credentials, Meta WABA connections, ad accounts, broadcast campaigns, contacts, media assets, team agents, and automation flows.
  3. `user` / `agent`: Operational team members assigned to handle customer conversations, live chats, and message dispatch within a business tenant's workspace. Agents authenticate with scoped credentials referencing their parent `tenantUserId`.
- **Session Architecture & Security**:
  - Authentication powered by Supabase Auth and internal cryptographically signed HMAC-SHA256 session cookies (`portal_session`).
  - Strict 30-minute inactivity session expiration policy (`SESSION_INACTIVITY_MAX_AGE = 1800`) in [lib/session.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/session.ts), where idle sessions expire automatically and require re-authentication.
  - Client-readable companion cookie (`session_active`) enables instant client-side presence detection and graceful session teardown upon browser closure.
  - Multi-engine cookie eviction via [clearSessionCookie](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/session.ts) ensuring immediate browser removal with `maxAge: 0`.
  - Dynamic HTTPS detection (`isSecureConnection`) preventing cookie drops across reverse proxies and HTTP/HTTPS hybrid environments.
  - Route guards in [lib/auth.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/auth.ts) verify session validity and query the database on each privileged transition to guarantee account status is `active`.
  - Passwords hashed with `bcryptjs` using salted rounds.
- **Edge Proxy & Request Normalization**:
  - The [proxy.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/proxy.ts) Next.js middleware inspects all inbound traffic.
  - Serves the public marketing landing page at `/` for unauthenticated visitors while routing authenticated sessions.
  - Serves the dedicated public Privacy Policy at `/privacy-policy` with Meta WhatsApp Cloud API compliance standards, data protection roles, and Meta User Data Deletion Instructions.
  - Transparently rewrites `/user` to `/dashboard` and `/user/*` routes to root dashboard paths (`/user/campaigns` &rarr; `/campaigns`).
  - Protects Meta Webhook traffic by rewriting non-canonical webhook requests to `/api/whatsapp/webhook`.
  - Bypasses auth checks for real-time WebSocket `/api/socket` requests to prevent handshake latencies.

---

## 2. Technical Stack & Infrastructure Specifications

### Core Web Framework & Runtime
- **Runtime Environment**: [Bun](https://bun.sh) (v1.3.5) and Node.js (v20+) runtime.
- **Web Framework**: Next.js 16.3.3 (App Router with React Server Components, Server Actions, and Route Handlers, paired with a hybrid Pages API route for Socket.IO HTTP server attachment).
- **Frontend Library**: React 19.2.8 and React DOM with strict client/server boundary separation.
- **Language**: TypeScript 5 with strict compiler options and modern ES module imports.
- **Styling & Design System**: Tailwind CSS v4 (`@tailwindcss/postcss`) with CSS custom properties, responsive breakpoints, and dark-mode compatible dashboard primitives.
- **UI Components & Icons**: Lucide React icon suite, `emoji-picker-react` (v4.20.2) for chat composer emoji selection.

### Database, ORM & Connection Pooler
- **Database Engine**: PostgreSQL 15+ hosted on Supabase.
- **Object-Relational Mapping (ORM)**: Drizzle ORM (`drizzle-orm` v1.0.0-rc.4) with strongly typed schemas, relational queries, and composite indexing.
- **Schema Migrations**: Drizzle Kit (`drizzle-kit` v1.0.0-rc.4) with SQL snapshot tracking located in `./drizzle/` and CLI scripts (`bun run db:generate`, `bun run db:migrate`, `bun run db:push`).
- **Database Client Driver**: `postgres` (v3.4.9) connection driver.
- **Connection Strategy**:
  - **Direct Connection (Port 5432)**: Used exclusively for Drizzle Kit CLI migrations, pushes, and schema generations.
  - **Transaction Pooler (Port 6543)**: Connects via Supabase Supavisor pooler for Next.js serverless route handlers, server actions, and background queue workers to prevent connection starvation.

### Distributed Queues & Asynchronous Dispatch
- **Message Broker & Cache**: Redis (v7+) connected via `ioredis` (v5.5.0), supporting standard URIs (`REDIS_URL`) and cluster/TLS parameters (`REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`, `REDIS_TLS`).
- **Queue Engine**: BullMQ (`bullmq` v5.41.6) managing asynchronous campaign dispatch and rate-limited batch delivery.
- **Queue Architecture**:
  - Singleton campaign queue instance configured in [bullmq/queue.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/bullmq/queue.ts).
  - Dedicated standalone TypeScript worker process in [scripts/worker.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/scripts/worker.ts) (executed via `tsx` or `bun run worker`), running decoupled from the HTTP server.
  - Configurable worker concurrency (`BULLMQ_CONCURRENCY=5`).
  - Rate limiting (e.g., max 10–50 messages per 1,000ms via `BULLMQ_RATE_LIMIT_MAX` and `BULLMQ_RATE_LIMIT_DURATION_MS`) to comply with Meta Cloud API throughput constraints.
  - Exponential backoff retries (`BULLMQ_MAX_RETRIES=3`, `BULLMQ_BACKOFF_DELAY_MS=2000`).
  - Queue event listeners in [bullmq/events.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/bullmq/events.ts) monitoring job completions, progress, and failures.

### Real-Time Layer (Live Chat & Delivery Receipts)
- **WebSocket Engine**: Socket.IO (`socket.io` & `socket.io-client` v4.8.3).
- **Hybrid Mount Strategy**: Attached to the underlying Node.js HTTP server via a Next.js Pages API route at [pages/api/socket/io.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/pages/api/socket/io.ts) to support Engine.IO polling and upgrade handshakes natively.
- **Multi-Instance Pub/Sub**: Redis Pub/Sub adapter in [lib/socket/redis-pubsub.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/socket/redis-pubsub.ts) synchronizing events across clustered worker and web instances.
- **Room Taxonomy**:
  - `user:{userId}`: Tenant-wide room for workspace broadcasts, contact mutations, and conversation counters.
  - `conversation:{conversationId}`: Thread-scoped room for new chat messages, delivery ticks, typing indicators, message reactions, mark-as-read receipts, and thread deletions.
- **Client Real-Time Hook**: [hooks/useSocket.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/hooks/useSocket.ts) providing automatic reconnects and dispatching typed handlers (`new_message`, `message_status`, `message_reaction`, `conversation_updated`, `conversation_read`, `conversation_deleted`, `agent_typing`, `order_received`, `contact_created`, `contact_updated`, `contact_deleted`).
- **Live Ephemeral Typing & Receipt Events**: Ephemeral agent typing broadcast (`emitAgentTyping`) and live mark-as-read updates (`emitConversationRead`) dispatched without database write locks.

### Audio & Media Processing Pipeline
- **Audio Transcoding Tools**: `ffmpeg-static` (v5.3.0) and `fluent-ffmpeg` (v2.1.3).
- **Voice Note Transcoder**: Implemented in [lib/audio/voice-converter.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/audio/voice-converter.ts). Automatically transcodes browser-recorded audio (WebM, WAV, MP3) into WhatsApp-compliant Opus voice notes:
  - Codec: `libopus`, Container: `ogg`, Channels: 1 (mono), Sample Rate: 48,000 Hz, Bitrate: 16 kbps, Application: `voip`.
  - Filter: `-af asetpts=N/SR/TB` (presentation timestamp reset to 0.000000), `-map_metadata -1` (strips foreign container metadata).
  - Enables native Push-To-Talk (PTT) waveform playback inside WhatsApp mobile and desktop apps.
- **Two-Step Inbound Media Retrieval**: Fetches temporary media download URLs from Meta Graph API via Bearer token, then streams binaries into persistent storage.
- **Multi-Tier Media Storage Architecture**: Implemented in [lib/media-storage.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/media-storage.ts) with prioritized directory fallback:
  1. `MEDIA_STORAGE_PATH` (environment override).
  2. `/etc/whatsapp-portal/assets` (standard system directory).
  3. `~/.whatsapp-portal/assets` (user home directory, persistent across deployments).
  4. `<cwd>/media-storage/assets` (workspace local storage).
  5. `<cwd>/public/uploads` (public asset fallback).

### Conversational Flow Builder & Automation Engine
- **Visual Canvas Engine**: `@xyflow/react` (v12.11.6, React Flow) supporting interactive drag-and-drop node graph editing.
- **Node Type Catalog**:
  - `start`: Flow entry node with up to 4 keyword triggers.
  - `ad_referral`: Trigger node filtering incoming CTWA ad referrals (`triggerMode: "all" | "specific"`, `adIdFilter`, `campaignNameFilter`).
  - `text_message`: Message node with dynamic variable placeholders (`{{contact_name}}`, `{{ad_headline}}`).
  - `image`, `video`, `document`: Media nodes referencing URLs or Meta media IDs with optional captions.
  - `carousel`: Interactive WhatsApp product or media carousel cards.
  - `buttons`: Quick-reply buttons (up to 3 interactive reply buttons).
  - `selection_list`: Structured interactive list menu (up to 10 choices grouped into sections).
- **Execution Engine**: [lib/flows/flow-engine.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/flows/flow-engine.ts) executing graph state machines, traversing directed edges, and maintaining state across customer interactions.
- **State Machine Sessions**: `flow_sessions` table tracking `current_node_id`, status (`active`, `completed`, `timed_out`, `terminated`), and variable memory (`session_data`).

### Business Operational Availability & Inbound Message Routing
- **Operational Availability**: Configured in `business_settings` table (timezones, working hours schedule, welcome and off-hours auto-responses, with backward-compatible alias `live_chat_settings`).
- **Timezone & Schedule Engine**: [lib/live-chat/working-hours.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/live-chat/working-hours.ts) evaluates customer message timestamps against the tenant's weekly schedule.
- **Inbound Message Router**: Implemented in [lib/flows/flow-router.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/flows/flow-router.ts):
  0. *Operational Availability*: Checks working hours; if outside business hours and enabled, dispatches off-hours reply (throttled to 24h per contact) and halts downstream automation. Also dispatches one-time welcome greeting on first customer contact.
  1. *Active Flow Session Continuation*: If the customer is in an active flow session, advances the node graph or terminates on exit keywords.
  2. *Start Node / Referral Trigger Matching*: If the inbound text or ad referral matches an active flow trigger, initiates a new flow session.
  3. *Human Agent Inbox Fallback*: If no flow is triggered, message is queued directly into the Live Chat Inbox for human agent response.

### WhatsApp Commerce & Product Catalog Architecture (ADR-0001)
- **Direct Meta Graph API Proxy**: In accordance with [ADR-0001](file:///g:/Company%20DigitalDose/whatsapp-portal/docs/adr/0001-direct-graph-api-proxy-for-catalogs.md), the platform operates as a direct Graph API proxy with Redis TTL caching rather than maintaining mirrored database tables.
- **Cache Strategy & Invalidation**: Product listings cached in Redis (`CACHE_TTL_SECONDS = 300`) with instant write-through invalidation upon tenant mutations, catalog attachments, or manual refresh triggers.
- **Commerce Settings Engine**: Managed via [lib/meta/catalog.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/catalog.ts) and configured per phone number (`is_catalog_visible`, `is_cart_enabled`) on `/{phone-number-id}/whatsapp_commerce_settings` with prerequisite active catalog validation.
- **Interactive Commerce Simulator**: [components/catalog/CommerceSettingsCard.tsx](file:///g:/Company%20DigitalDose/whatsapp-portal/components/catalog/CommerceSettingsCard.tsx) provides a real-time mobile preview simulator comparing WhatsApp chat headers vs business profile storefront views.

### Meta Marketing API & Click to WhatsApp (CTWA) Engine
- **Meta Graph API Version**: `v26.0` (configurable via `META_API_VERSION`).
- **Marketing API Orchestration**: Multi-step ad creation and lifecycle pipeline in [lib/meta/ads-orchestrator.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/ads-orchestrator.ts):
  1. *ODAX Campaign Creation*: Creates marketing campaigns with objectives (`OUTCOME_ENGAGEMENT`, `OUTCOME_LEADS`, `OUTCOME_SALES`) and `is_adset_budget_sharing_enabled: false`.
  2. *CTWA Ad Set Creation*: Creates ad sets with `destination_type: "WHATSAPP"` and `bid_strategy: "LOWEST_COST_WITHOUT_CAP"`.
  3. *Ad Creative Creation*: Generates Single Image, Video, or Multi-Image Carousel creatives (`object_story_spec.link_data.child_attachments`) linking Facebook Pages, Instagram accounts, and WABAs with structured `page_welcome_message` JSON payloads (autofill messages and interactive icebreaker prompts).
  4. *Ad Creation & Status Control*: Links Ad Sets to Ad Creatives with delivery state controls (`ACTIVE`, `PAUSED`, `ARCHIVED`).
- **Carousel Multi-Image Creatives**: Supports 2 to 10 scrollable card attachments (`CarouselCardItem`) with individual headline, description, link, and staged image hashes. Batch uploads images directly to Meta's `/adimages` endpoint.
- **Ad Editing & Deletion Lifecycle**: Dedicated CRUD operations in [lib/db/queries/meta-ads.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/db/queries/meta-ads.ts) supporting full ad updates (name, daily budget, headlines, copy, carousel cards, welcome messages) and permanent deletion from Meta Ads Manager with database cascade.
- **Currency & Budget Localization Engine**: Implemented in [lib/meta/ads-currency.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/ads-currency.ts). Automatically formats ad account currency (INR ₹, USD $, EUR €, GBP £, etc.) and seamlessly converts between major currency display units and Meta's integer smallest units (e.g. 50000 paise &harr; ₹500, 2000 cents &harr; $20, zero-decimal JPY).
- **On-the-Fly Ad Reconciliation**: Automatically synchronizes remote ad statuses, spend, impressions, and performance telemetry against Meta Ads Manager via `GET /api/whatsapp/ads?sync=true` and `/api/whatsapp/ads/sync`.
- **Meta Conversions API (CAPI)**: Server-side event tracking in [lib/meta/conversions.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/conversions.ts) dispatching conversion events (`Lead`, `Purchase`, `Contact`) to Meta Datasets (Pixels) with SHA-256 hashed phone numbers and `ctwa_clid` attribution.

### Link Preview Scraper & SSRF Defense
- **Open Graph Scraper**: Implemented in [lib/utils/link-preview.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/utils/link-preview.ts). Automatically extracts Open Graph title, description, and thumbnail image for URLs detected in chat messages.
- **SSRF Hardened Security**: Strictly verifies hostnames against internal, loopback (`localhost`, `127.0.0.1`, `::1`), RFC 1918 private subnets (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), and cloud instance metadata addresses (`169.254.169.254`, `metadata.google.internal`) to prevent server-side request forgery.
- **Redis Link Cache**: Caches scraped metadata in Redis to prevent repeated scraping of popular links.

### Rate Limiting & Validation
- **Sliding Window Rate Limiter**: In-memory sliding window limiter in [lib/rate-limit.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/rate-limit.ts) with automatic 10-minute cleanup protecting authentication, registration, and Meta dispatch routes.
- **Input Validation**: Zod (`zod` v4.5.4) validating API request bodies, contact phone numbers (E.164 normalization), webhook payloads, and WhatsApp Business Profile schemas.
- **Client State Management**: Zustand (`zustand` v5.0.15) managing live conversation selection, composer state, audio recording flags, and admin state.

---

## 3. Core Database Schema & Entity Relationships

### Relational Entity Graph

```
                                 ┌─────────────┐
                                 │    plans    │
                                 └──────┬──────┘
                                        │ N:1 (plan_id)
┌───────────────────────────────────────▼────────────────────────────────────────────────────────────────────────┐
│                                                     users                                                      │
│     (id, username, email, phone_number, password, role, status, plan_id, opt_out_keywords, opt_out_message)    │
└───┬──────────────┬──────────────┬──────────────┬──────────────┬──────────────┬──────────────┬──────────┬───────┘
    │ 1:1          │ 1:1          │ 1:N          │ 1:N          │ 1:N          │ 1:N          │ 1:N      │ 1:N
    ▼              ▼              ▼              ▼              ▼              ▼              ▼          ▼
┌──────────────┐┌──────────────┐┌───────────┐ ┌─────────────┐ ┌─────────────┐┌─────────────┐┌─────────┐┌─────────┐
│  business_   ││  business_   ││ contacts  │ │  campaigns  │ │    flows    ││  meta_ads   ││ tickets ││whatsapp_│
│ credentials  ││   settings   │└─────┬─────┘ └──────┬──────┘ └──────┬──────┘└─────────────┘└────┬────┘│ orders  │
└──────────────┘└──────────────┘      │              │ 1:N           │ 1:N                       │ 1:N └────▲────┘
                                      │              ▼               ├──────────────┐            ▼          │
                       ┌──────────────┤       ┌─────────────┐        ▼              ▼     ┌───────────┐     │
                       │              │       │  campaign_  │ ┌────────────┐ ┌────────────┤  ticket_  │     │
                       │ 1:N          │       │  messages   │ │ flow_nodes │ │ flow_edges ││ messages │     │
                       ▼              │       └─────────────┘ └────────────┘ └────────────┴───────────┘     │
                ┌──────────────┐      │              ▲               │                                      │
                │    agents    │      │              │               │ 1:N                                  │
                └──────────────┘      │              │ M:N (Junction)▼                                      │
                                      │              ├───────►┌──────────────┐                              │
                                      │              │        │flow_sessions │                              │
                                      │ 1:N          │        └──────┬───────┘                              │
                                      ▼              │               │ 1:N                                  │
                             ┌─────────────────┐     │               │                                      │
                             │  conversations  │     │               │                                      │
                             └────────┬────────┘     │               │                                      │
                                      │ 1:N          │               │                                      │
                                      ├──────────────┼───────────────┼──────────────────────────────────────┘
                                      ▼              │               │ (1:N Orders)
                             ┌─────────────────┐     │               │
                             │    messages     │─────┴───────────────┘
                             └─────────────────┘
```

### Table Specifications

#### 1. `users`
Core tenant authentication identities and administrative accounts.
- `id` (`uuid`, PK, `defaultRandom()`): Unique tenant identifier.
- `username` (`varchar(255)`, NOT NULL): Unique tenant username.
- `email` (`varchar(255)`, NOT NULL, UNIQUE): Tenant email address.
- `phoneNumber` (`varchar(50)`): Contact phone number.
- `password` (`varchar(255)`, NOT NULL): Salted bcrypt password hash.
- `role` (`userRoleEnum`, default `'user'`): Role classification (`'admin'`, `'business'`, `'user'`).
- `status` (`userStatusEnum`, default `'active'`): Account operational status (`'active'`, `'inactive'`).
- `planId` (`uuid`, FK &rarr; `plans.id`, SET NULL): Subscription plan tier reference.
- `optOutKeywords` (`jsonb`, default `["STOP", "UNSUBSCRIBE", "CANCEL", "OPT OUT", "QUIT"]`): Configured case-insensitive opt-out trigger keywords.
- `optOutMessage` (`text`, default warm confirmation message): Automated outbound WhatsApp confirmation message dispatched upon opt-out.
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 2. `business_credentials`
Meta WhatsApp Cloud API and Meta Marketing credentials per business tenant.
- `id` (`serial`, PK): Auto-incrementing integer credential record identifier.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Business tenant reference.
- `wabaId` (`varchar(255)`): WhatsApp Business Account ID.
- `phoneNumberId` (`varchar(255)`): WhatsApp Phone Number ID.
- `accessToken` (`text`): System User permanent access token for WhatsApp Cloud API.
- `isCartEnabled` (`boolean`, default `false`): Enables WhatsApp in-chat ordering cart.
- `isCatalogVisible` (`boolean`, default `false`): Toggles product catalog visibility.
- `selectedCatalogId` (`varchar(255)`): Currently attached active Meta Product Catalog ID linked to tenant WABA.
- `messageLimitByMeta` (`varchar(50)`): Meta messaging tier (`'TIER_1K'`, `'TIER_10K'`, `'TIER_100K'`, `'TIER_UNLIMITED'`).
- `adAccountId` (`varchar(255)`): Meta Ad Account ID (`act_...`).
- `facebookPageId` (`varchar(255)`): Connected Facebook Page ID for CTWA ads.
- `metaDatasetId` (`varchar(255)`): Meta Dataset ID (Pixel) for Conversions API (CAPI).
- `metaAdsAccessToken` (`text`): Permanent access token with ads and pages management scopes.
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 3. `agents`
Live support team members delegated to handle customer conversations within a tenant workspace.
- `id` (`uuid`, PK, `defaultRandom()`): Unique agent identifier.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Parent business tenant reference.
- `name` (`varchar(255)`, NOT NULL): Full name of the agent.
- `email` (`varchar(255)`, NOT NULL, UNIQUE): Agent login email.
- `password` (`varchar(255)`, NOT NULL): Salted bcrypt password hash.
- `phoneNumber` (`varchar(50)`): Agent telephone number.
- `permissions` (`jsonb`, default `[]`): JSON array of granted permission strings (e.g. `["chats", "campaigns", "contacts", "flows", "templates"]`).
- `status` (`varchar(50)`, default `'active'`): Agent status (`'active'`, `'inactive'`).
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 4. `contacts`
Customer address book records scoped per business tenant.
- `id` (`uuid`, PK, `defaultRandom()`): Unique contact identifier.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Business tenant reference.
- `name` (`varchar(255)`): Customer full name.
- `phoneNumber` (`varchar(30)`, NOT NULL): Normalized E.164 phone number.
- `category` (`varchar(255)`): Classification category or tag for segmentation.
- `age` (`integer`): Contact age.
- `gender` (`genderEnum`): Contact gender (`'male'`, `'female'`, `'other'`).
- `location` (`varchar(255)`): City, state, or regional location.
- `company` (`varchar(255)`): Associated company name.
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 5. `conversations`
Continuous two-way chat threads mapped to customer phone numbers with CTWA attribution.
- `id` (`bigserial`, PK, mode `number`): 64-bit numeric thread identifier.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Business tenant reference.
- `customerPhoneNumber` (`varchar(20)`, NOT NULL): Customer E.164 phone number.
- `message` (`text`, NOT NULL): Latest message snippet.
- `status` (`conversationStatusEnum`, default `'open'`): Thread state (`'open'`, `'closed'`).
- `whatsappMessageId` (`varchar(128)`): Latest Meta message ID (`wamid...`).
- `whatsappMessageType` (`varchar(30)`, default `'text'`): Latest message type (`'text'`, `'image'`, `'audio'`, etc.).
- `replyToMessageId` (`varchar(128)`): Parent message ID for contextual replies.
- `mediaUrl` (`text`): URL of latest media attachment.
- `metadata` (`jsonb`): Arbitrary thread context and properties.
- `sentBy` (`conversationSentByEnum`, default `'campaign'`): Originator (`'user'`, `'customer'`, `'bot'`, `'campaign'`).
- `unreadCount` (`integer`, default `0`): Unread customer messages count.
- `lastMessageAt` (`timestamptz`, default `now()`): Timestamp of latest message activity.
- `sentAt` (`timestamptz`, default `now()`): Timestamp of message transmission.
- `readAt` (`timestamptz`): Timestamp when read by recipient.
- `referralSourceId` (`varchar(255)`): CTWA ad or post ID that originated the conversation.
- `referralSourceType` (`varchar(50)`): Source classification (`'ad'`, `'post'`).
- `referralSourceUrl` (`text`): Destination URL or Facebook ad permalink.
- `referralHeadline` (`text`): Headline text of the originating ad.
- `referralBody` (`text`): Primary text of the originating ad.
- `referralMediaType` (`varchar(50)`): Media asset format of the ad (`'image'`, `'video'`).
- `referralImageUrl`, `referralVideoUrl` (`text`): Media URLs of the originating ad.
- `ctwaClid` (`text`): Meta Click to WhatsApp Click Identifier used for CAPI attribution.
- `isFreeWindowActive` (`boolean`, default `false`): Indicates whether the Meta 72-hour zero-charge conversation window is active.
- `freeWindowExpiresAt` (`timestamptz`): Exact expiration timestamp of the 72-hour free window.
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 6. `messages`
Individual inbound and outbound chat messages within a conversation thread.
- `id` (`uuid`, PK, `defaultRandom()`): Unique message identifier.
- `conversationId` (`bigint`, FK &rarr; `conversations.id`, CASCADE): Conversation thread reference.
- `contactId` (`uuid`, FK &rarr; `contacts.id`, SET NULL): Associated contact reference.
- `businessId` (`uuid`, FK &rarr; `users.id`, CASCADE): Business tenant reference.
- `direction` (`varchar(20)`, NOT NULL): Direction of transit (`'inbound'`, `'outbound'`).
- `messageType` (`varchar(30)`, default `'text'`): Payload format (`'text'`, `'image'`, `'video'`, `'audio'`, `'document'`, `'template'`, `'interactive'`).
- `content` (`text`): Message text or template body text.
- `mediaUrl` (`text`): Stored media attachment URL.
- `mediaMimeType` (`varchar(100)`): Media MIME type (`'audio/ogg'`, `'image/jpeg'`, etc.).
- `metaMediaId` (`varchar(255)`): Direct Meta Media ID for re-sending without re-upload.
- `duration` (`integer`): Audio or voice note duration in seconds.
- `flowSessionId` (`uuid`, FK &rarr; `flow_sessions.id`, SET NULL): Generating flow session reference.
- `whatsappMessageId` (`varchar(255)`): Meta Cloud API Message ID (`wamid...`).
- `metaMessageId` (`varchar(255)`, UNIQUE): Meta Message ID alias used for deduplication.
- `status` (`varchar(30)`, default `'pending'`): Delivery state (`'pending'`, `'sent'`, `'delivered'`, `'read'`, `'failed'`).
- `errorCode` (`varchar(100)`): Meta Cloud API error code (e.g. `131047`, `131026`).
- `errorMessage` (`text`): Human-readable error diagnostic.
- `metadata` (`jsonb`): JSON payload for interactive buttons, list replies, or template parameters.
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 7. `campaigns`
Broadcast WhatsApp marketing campaigns and audience segmentation configurations.
- `id` (`uuid`, PK, `defaultRandom()`): Unique campaign identifier.
- `name` (`varchar(255)`, NOT NULL): Campaign campaign name.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Business tenant reference.
- `status` (`campaignStatusEnum`, default `'pending'`): Lifecycle status (`'pending'`, `'active'`, `'inactive'`, `'failed'`, `'completed'`).
- `category` (`jsonb`): Audience category filters (array of category strings).
- `ageRange` (`varchar(15)`): Target age filter (e.g. `"18-25"`).
- `gender` (`campaignGenderEnum`, default `'all'`): Target gender filter (`'male'`, `'female'`, `'other'`, `'all'`).
- `dailyLimit` (`integer`, default `250`): Maximum messages dispatched per day.
- `scheduledAt` (`timestamptz`): Scheduled dispatch timestamp.
- `optOutKeywords` (`jsonb`): Array of opt-out triggers (e.g. `["STOP", "UNSUBSCRIBE"]`).
- `whatsappTemplateData` (`jsonb`): Approved Meta template configuration.
- `whatsappTemplateVariables` (`jsonb`): Dynamic variable mapping for template components.
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 8. `campaign_flows`
Junction table linking broadcast marketing campaigns to interactive automation chatbot flows.
- `id` (`uuid`, PK, `defaultRandom()`): Unique junction record identifier.
- `campaignId` (`uuid`, FK &rarr; `campaigns.id`, CASCADE): Campaign reference.
- `flowId` (`uuid`, NOT NULL): Associated chatbot flow identifier.
- `createdAt` (`timestamptz`): Audit timestamp.

#### 9. `campaign_messages`
Per-recipient dispatch records tracking delivery lifecycle and error diagnostics for broadcast campaigns.
- `id` (`uuid`, PK, `defaultRandom()`): Unique delivery tracking record identifier.
- `campaignId` (`uuid`, FK &rarr; `campaigns.id`, CASCADE): Campaign reference.
- `customerPhoneNumber` (`varchar(20)`, NOT NULL): Recipient E.164 phone number.
- `status` (`campaignMessageStatusEnum`, default `'pending'`): State (`'pending'`, `'processing'`, `'retrying'`, `'sent'`, `'delivered'`, `'read'`, `'opted_out'`, `'failed'`).
- `demographics` (`jsonb`): Demographic snapshot of contact captured at transmission.
- `sentAt`, `deliveredAt`, `readAt`, `optedOutAt`, `failedAt` (`timestamptz`): Delivery timestamps.
- `metaMessageId` (`varchar(255)`): Meta Cloud API Message ID.
- `retryCount` (`integer`, default `0`): Retry attempts counter.
- `errorMessage` (`text`): Diagnostic error text returned from worker or Meta API.
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 10. `flows`
Conversational workflow graph definitions for automated chatbots.
- `id` (`uuid`, PK, `defaultRandom()`): Unique flow identifier.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Business tenant reference.
- `name` (`varchar(255)`, NOT NULL): Flow name.
- `description` (`varchar(255)`): Flow description.
- `status` (`flowStatusEnum`, default `'active'`): Operational status (`'active'`, `'inactive'`).
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 11. `flow_nodes`
Visual canvas nodes representing discrete actions within an automation flow.
- `id` (`varchar(64)`, PK): Canvas node identifier string.
- `flowId` (`uuid`, FK &rarr; `flows.id`, CASCADE): Parent flow reference.
- `nodeType` (`varchar(50)`, NOT NULL): Node classification (`'start'`, `'ad_referral'`, `'text_message'`, `'image'`, `'video'`, `'document'`, `'carousel'`, `'buttons'`, `'selection_list'`).
- `posX`, `posY` (`real`, default `0`): Visual coordinates on canvas.
- `content` (`jsonb`, NOT NULL): Configured node payload and data bindings.
- `createdAt` (`timestamptz`): Audit timestamp.

#### 12. `flow_edges`
Directed graph links defining transitions between nodes.
- `id` (`varchar(128)`, PK): Canvas edge identifier string.
- `flowId` (`uuid`, FK &rarr; `flows.id`, CASCADE): Parent flow reference.
- `sourceNodeId` (`varchar(64)`, NOT NULL): Originating node ID.
- `targetNodeId` (`varchar(64)`, NOT NULL): Destination node ID.
- `sourceHandle` (`varchar(64)`, NOT NULL): Connector handle identifier.
- `conditionType` (`varchar(64)`, default `'default'`): Condition matcher type (`'default'`, `'button_reply'`, `'keyword_match'`, `'exact'`).
- `conditionValue` (`varchar(64)`, default `""`): Expected value matching condition.
- `createdAt` (`timestamptz`): Audit timestamp.

#### 13. `flow_sessions`
Active customer execution states within an automation flow.
- `id` (`uuid`, PK, `defaultRandom()`): Unique session identifier.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Business tenant reference.
- `customerPhoneNumber` (`varchar(20)`, NOT NULL): Customer E.164 phone number.
- `flowId` (`uuid`, FK &rarr; `flows.id`, CASCADE): Active flow reference.
- `currentNodeId` (`varchar(64)`, NOT NULL): Current position in node graph.
- `status` (`flowSessionStatusEnum`, default `'active'`): State (`'active'`, `'completed'`, `'timed_out'`, `'terminated'`).
- `sessionData` (`jsonb`): Key-value memory of customer inputs and context variables.
- `lastInteractionAt`, `createdAt` (`timestamptz`): Audit timestamps.

#### 14. `meta_ads`
Click to WhatsApp (CTWA) advertising campaigns created via the Meta Marketing API.
- `id` (`uuid`, PK, `defaultRandom()`): Unique internal ad record identifier.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Business tenant reference.
- `metaCampaignId` (`varchar(255)`, NOT NULL): Meta ODAX Campaign ID.
- `metaAdSetId` (`varchar(255)`, NOT NULL): Meta Ad Set ID.
- `metaCreativeId` (`varchar(255)`, NOT NULL): Meta Ad Creative ID.
- `metaAdId` (`varchar(255)`, NOT NULL): Meta Ad ID.
- `name` (`varchar(255)`, NOT NULL): Ad name.
- `objective` (`varchar(50)`, NOT NULL): Marketing objective (`'OUTCOME_ENGAGEMENT'`, `'OUTCOME_LEADS'`).
- `status` (`varchar(50)`, default `'PAUSED'`): Ad delivery state (`'ACTIVE'`, `'PAUSED'`, `'ARCHIVED'`).
- `dailyBudget` (`integer`): Daily budget in account currency smallest unit (e.g. cents, paise).
- `currency` (`varchar(10)`, default `'USD'`): Three-letter currency code.
- `headline`, `primaryText` (`text`): Creative copy.
- `mediaUrl` (`text`): Staged media URL.
- `mediaType` (`varchar(20)`, default `'image'`): Media format (`'image'`, `'video'`, `'carousel'`).
- `imageHash` (`varchar(255)`): Meta Ad Image SHA-256 hash handle for creative reuse.
- `welcomeMessageType` (`varchar(50)`, default `'autofill'`): WhatsApp greeting format (`'autofill'`, `'ice_breakers'`).
- `welcomeMessageData` (`jsonb`): Welcome message configuration (greeting text, autofill copy, icebreaker items).
- `cachedInsights` (`jsonb`): Telemetry metrics and creative snapshots cached from Meta Insights API (`impressions`, `reach`, `spend`, `cpc`, `cpm`, `ctr`, `conversationsStarted`, `costPerConversation`, `carouselCards`, `lastSyncedAt`).
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 15. `medias`
Uploaded digital assets catalogue associated with users.
- `id` (`uuid`, PK, `defaultRandom()`): Unique media record identifier.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Business tenant reference.
- `filename` (`varchar(255)`, NOT NULL): Stored or original filename.
- `mimeType` (`varchar(50)`, NOT NULL): MIME type (`'image/jpeg'`, `'application/pdf'`, `'audio/ogg'`, etc.).
- `sizeInBytes` (`bigint`, mode `number`, NOT NULL): Byte size.
- `createdAt` (`timestamptz`): Audit timestamp.

#### 16. `business_settings`
Per-tenant operational availability schedules, automated welcome greetings, and off-hours messaging configurations (with backward-compatible alias `live_chat_settings`).
- `id` (`uuid`, PK, `defaultRandom()`): Unique settings record identifier.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE, UNIQUE): Business tenant reference.
- `welcomeEnabled` (`boolean`, default `false`): Enables welcome auto-reply on first inbound inquiry.
- `welcomeMessage` (`text`): Custom welcome greeting copy.
- `offHoursEnabled` (`boolean`, default `false`): Enables automated response outside working hours.
- `offHoursMessage` (`text`): Custom away message copy.
- `timezone` (`varchar(100)`, default `'Asia/Calcutta (+05:30)'`): Configured business timezone for schedule evaluation.
- `schedules` (`jsonb`): Weekly schedule array of `DaySchedule` objects (`day`, `enabled`, `startTime`, `endTime`).
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 17. `plans`
SaaS subscription tiers, messaging limits, quotas, and capability entitlements.
- `id` (`uuid`, PK, `defaultRandom()`): Unique plan identifier.
- `name` (`varchar(100)`, NOT NULL): Display name of the plan tier.
- `slug` (`varchar(100)`, NOT NULL, UNIQUE): URL-friendly slug identifier.
- `description` (`text`): Detailed plan tier description.
- `price` (`numeric(10, 2)`, default `0`): Pricing value.
- `currency` (`varchar(10)`, default `'INR'`): Three-letter currency code.
- `billingCycle` (`varchar(20)`, default `'monthly'`): Billing periodicity (`'monthly'`, `'yearly'`, `'one_time'`).
- `trialDays` (`integer`, default `0`): Duration of trial period in days.
- `maxWhatsappNumbers` (`integer`, default `1`): Maximum connected WhatsApp sender phone numbers.
- `maxTeamMembers` (`integer`, default `1`): Maximum delegated agent team seats.
- `maxContacts` (`integer`, default `1000`): Maximum customer contacts stored in audience address book.
- `maxCampaigns` (`integer`, default `10`): Maximum broadcast marketing campaigns allowed.
- `maxMessages` (`integer`): Optional hard ceiling on monthly messages dispatched.
- `features` (`jsonb`): Extended capabilities and feature flags map.
- `isActive` (`boolean`, default `true`): Availability flag for tenant assignment.
- `isPublic` (`boolean`, default `true`): Visibility flag on public pricing cards.
- `sortOrder` (`integer`, default `0`): Display order ranking.
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 18. `tickets`
Support tickets logged by tenants or agents for technical, billing, Meta API, or campaign issues.
- `id` (`uuid`, PK, `defaultRandom()`): Unique support ticket identifier.
- `ticketNumber` (`varchar(50)`, NOT NULL, UNIQUE): Human-readable reference code (e.g. `TCK-2026-AB12`).
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Submitting tenant or agent identity.
- `subject` (`varchar(255)`, NOT NULL): Ticket summary or issue title.
- `description` (`text`, NOT NULL): Detailed problem explanation.
- `category` (`ticketCategoryEnum`, default `'general'`): Classification category (`'general'`, `'technical'`, `'billing'`, `'account'`, `'whatsapp_api'`, `'campaign'`, `'feature_request'`, `'other'`).
- `priority` (`ticketPriorityEnum`, default `'medium'`): Severity ranking (`'low'`, `'medium'`, `'high'`, `'urgent'`).
- `status` (`ticketStatusEnum`, default `'open'`): Lifecycle progression (`'open'`, `'in_progress'`, `'resolved'`, `'closed'`).
- `assignedTo` (`uuid`, FK &rarr; `users.id`, SET NULL): Assigned platform admin or support specialist.
- `attachments` (`jsonb`, default `[]`): Array of uploaded file or screenshot URLs.
- `metadata` (`jsonb`): Environmental telemetry and context payload.
- `resolutionNotes` (`text`): Staff closing notes upon issue resolution.
- `resolvedAt`, `closedAt` (`timestamptz`): Lifecycle milestone timestamps.
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 19. `ticket_messages`
Threaded discussion replies, staff responses, and internal notes attached to a support ticket.
- `id` (`uuid`, PK, `defaultRandom()`): Unique message identifier.
- `ticketId` (`uuid`, FK &rarr; `tickets.id`, CASCADE): Parent ticket reference.
- `senderId` (`uuid`, FK &rarr; `users.id`, CASCADE): Sender identity reference.
- `senderRole` (`varchar(50)`, default `'user'`): Role of sender (`'user'`, `'admin'`, `'agent'`).
- `message` (`text`, NOT NULL): Message body text.
- `attachments` (`jsonb`, default `[]`): Array of attachment file URLs.
- `isInternalNote` (`boolean`, default `false`): Flag restricting visibility to platform administrative staff only.
- `createdAt`, `updatedAt` (`timestamptz`): Audit timestamps.

#### 20. `whatsapp_orders`
Inbound shopping cart orders submitted by customers directly from WhatsApp catalog interactions.
- `id` (`serial`, PK): Unique sequential order identifier.
- `userId` (`uuid`, FK &rarr; `users.id`, CASCADE): Business tenant reference.
- `conversationId` (`integer`, FK &rarr; `conversations.id`, SET NULL): Associated conversation thread reference.
- `contactId` (`uuid`, FK &rarr; `contacts.id`, SET NULL): Associated customer contact record.
- `wamid` (`varchar(255)`, NOT NULL, UNIQUE): Inbound Meta message ID for deduplication.
- `customerPhone` (`varchar(50)`, NOT NULL): Customer E.164 phone number.
- `customerName` (`text`): Customer name from WhatsApp profile or contact book.
- `catalogId` (`varchar(255)`, NOT NULL): Originating Meta Product Catalog ID.
- `items` (`jsonb`, NOT NULL): Array of `OrderItem` objects (`product_retailer_id`, `quantity`, `item_price`, `currency`, `name`, `image_url`).
- `itemCount` (`integer`, default `1`): Aggregate quantity of items in the order.
- `customerNote` (`text`): Optional customer instructions or delivery notes.
- `totalAmount` (`numeric(12, 2)`, NOT NULL): Computed order gross monetary amount.
- `currency` (`varchar(10)`, default `'USD'`): Three-letter currency code.
- `status` (`varchar(50)`, default `'pending'`): Fulfillment state (`'pending'`, `'confirmed'`, `'fulfilled'`, `'cancelled'`).
- `createdAt`, `updatedAt` (`timestamp`): Audit timestamps.

### Database Enumeration Types
The database defines 13 PostgreSQL enums in [lib/db/schema/enums.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/db/schema/enums.ts):
1. `user_role`: `'admin'`, `'business'`, `'user'`.
2. `user_status`: `'active'`, `'inactive'`.
3. `gender`: `'male'`, `'female'`, `'other'`.
4. `campaign_status`: `'pending'`, `'active'`, `'inactive'`, `'failed'`, `'completed'`.
5. `campaign_gender`: `'male'`, `'female'`, `'other'`, `'all'`.
6. `campaign_message_status`: `'pending'`, `'processing'`, `'retrying'`, `'sent'`, `'delivered'`, `'read'`, `'opted_out'`, `'failed'`.
7. `flow_status`: `'active'`, `'inactive'`.
8. `flow_session_status`: `'active'`, `'completed'`, `'timed_out'`, `'terminated'`.
9. `conversation_status`: `'open'`, `'closed'`.
10. `conversation_sent_by`: `'user'`, `'customer'`, `'bot'`, `'campaign'`.
11. `ticket_status`: `'open'`, `'in_progress'`, `'resolved'`, `'closed'`.
12. `ticket_priority`: `'low'`, `'medium'`, `'high'`, `'urgent'`.
13. `ticket_category`: `'general'`, `'technical'`, `'billing'`, `'account'`, `'whatsapp_api'`, `'campaign'`, `'feature_request'`, `'other'`.

---

## 4. Meta WhatsApp Cloud & Marketing API Integration

### Endpoint Hierarchy & Base URLs
- **Meta Graph API Version**: `v26.0` (configurable via `META_API_VERSION`, defaults to `v26.0` or `v22.0`).
- **Graph API Base URL**: `https://graph.facebook.com/{version}/`
- **User Managed Facebook Pages**: `GET /me/accounts?fields=id,name,category,tasks&limit=100`
- **Facebook Page Verification**: `GET /{PAGE_ID}?fields=id,name,has_whatsapp_number,has_whatsapp_business_number`
- **User Ad Accounts**: `GET /me/adaccounts?fields=id,name,account_id,account_status,currency,amount_spent`
- **Outbound WhatsApp Messages**: `POST /{PHONE_NUMBER_ID}/messages`
- **WhatsApp Media Upload**: `POST /{PHONE_NUMBER_ID}/media`
- **WhatsApp Media Download Info**: `GET /{MEDIA_ID}`
- **WABA App Subscription**: `POST /{WABA_ID}/subscribed_apps`
- **Template Management**: `GET/POST/DELETE /{WABA_ID}/message_templates`
- **WhatsApp Business Profile**: `GET/POST /{PHONE_NUMBER_ID}/whatsapp_business_profile`
- **Two-Step Verification Registration**: `POST /{PHONE_NUMBER_ID}/register`
- **Phone Number Commerce Settings**: `GET/POST /{PHONE_NUMBER_ID}/whatsapp_commerce_settings`
- **WABA Attached Product Catalogs**: `GET/POST/DELETE /{WABA_ID}/product_catalogs`
- **Catalog Product Inventory**: `GET/POST /{CATALOG_ID}/products`
- **Catalog Batch Items Processing**: `POST /{CATALOG_ID}/items_batch`
- **Catalog Single Product Item**: `GET/POST/DELETE /{CATALOG_ID}/products/{PRODUCT_ITEM_ID}`
- **Ad Campaigns**: `POST/PATCH/DELETE /act_{AD_ACCOUNT_ID}/campaigns`
- **Ad Sets**: `POST/PATCH /act_{AD_ACCOUNT_ID}/adsets`
- **Ad Creatives**: `POST /act_{AD_ACCOUNT_ID}/adcreatives`
- **Ad Images**: `POST /act_{AD_ACCOUNT_ID}/adimages`
- **Ad Delivery Status & Deletion**: `POST/DELETE /{AD_ID}`
- **Ad Insights**: `GET /{AD_ID}/insights`
- **Targeting Search**: `GET /search?type=adgeolocation`
- **Conversions API (CAPI)**: `POST /{DATASET_ID}/events`

### Webhook Ingestion Engine (`/api/whatsapp/webhook`)
Implemented in [app/api/whatsapp/webhook/route.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/webhook/route.ts) with strict compliance:
1. **GET Handshake Verification**:
   - Inspects `hub.mode === 'subscribe'` and verifies `hub.verify_token` against `META_WEBHOOK_VERIFY_TOKEN`.
   - Returns raw HTTP 200 with the exact `hub.challenge` string as `text/plain` body.
2. **POST Authentication & Security**:
   - Validates `X-Hub-Signature-256` HMAC-SHA256 signature against `META_APP_SECRET`.
   - Rejects forged payloads in production with HTTP 401.
3. **Non-Blocking Execution**:
   - Immediately returns HTTP 200 within &lt;100ms to prevent Meta's 20-second webhook retry timeout.
4. **Idempotency & Deduplication**:
   - Checks `meta_message_id` (`wamid`) against the database to ignore duplicate network retries.
5. **Inbound Event Routing**:
   - **Messages**: Ingests text, images, video, audio/voice notes, documents, interactive button/list replies, reactions, locations, and contacts.
   - **Statuses**: Captures delivery progression (`sent`, `delivered`, `read`, `failed` with Meta error codes like `131047` re-engagement required or `131026` message undeliverable).
   - **Ad Referrals**: Ingests `referral` metadata (`source_id`, `source_type`, `headline`, `body`, `image_url`, `ctwa_clid`) and sets the conversation's 72-hour zero-fee pricing window.
   - **Opt-Out Triggers**: Checks inbound customer text against configured opt-out keywords (`isOptOutKeyword`), sends automated warm confirmation copy, deletes the contact record from PostgreSQL, terminates active flow sessions, and sets queued broadcast messages to `opted_out`.
   - **Account Lifecycle**: Handles `phone_number_quality_update` and `message_template_status_update`.
   - **Unmapped Credential Alerts**: Emits real-time warning over Redis Pub/Sub if incoming traffic targets an unregistered WABA or Phone Number ID.

### Messaging Windows & Pricing Exemptions
- **24-Hour Customer Care Window**:
  - Initiated whenever a customer sends an inbound message.
  - Calculated dynamically in [lib/meta/whatsapp-messaging.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/whatsapp-messaging.ts) (`isCustomerServiceWindowActive`).
  - Allows free-form text, media attachments, audio voice notes, and interactive components.
  - Outside this window, Meta strictly blocks free-form messages; only approved Message Templates can be dispatched.
- **72-Hour Free Conversation Window**:
  - When a customer initiates a conversation by clicking a Click to WhatsApp (CTWA) ad or Facebook Page call-to-action button, Meta waives all messaging conversation charges for 72 consecutive hours.
  - Tracked via `isFreeWindowActive` and `freeWindowExpiresAt` on `conversations`.

### WhatsApp Business Profile & Registration
Managed in [lib/meta/profile.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/profile.ts) and [app/(dashboard)/whatsapp/profile/page.tsx](file:///g:/Company%20DigitalDose/whatsapp-portal/app/(dashboard)/whatsapp/profile/page.tsx):
- **Profile Synchronization**: Synchronizes business `about`, `description`, `address`, `email`, `websites`, and industry `vertical` with Meta Graph API.
- **Profile Picture**: Uploads binary images to Meta and refreshes the public avatar handle.
- **Display Name Verification**: Checks `verifiedName`, `codeVerificationStatus`, `qualityRating`, and `messagingLimitTier`.
- **Two-Step Verification**: Registers a 6-digit PIN with Meta servers via `/{PHONE_NUMBER_ID}/register` to activate sender numbers.

### Meta OAuth Scopes & Permissions Hierarchy
The platform requests scoped permissions during Meta OAuth authorization to power messaging, commerce, and advertising automation:
- `pages_show_list`: Enables the portal to query `GET /me/accounts` to retrieve the list of Facebook Pages managed by the authenticated user, along with assigned administrative tasks and categories. This permission allows business tenants to select and verify the brand Page associated with their WhatsApp Business Account for Click to WhatsApp (CTWA) ads without manually copying numeric IDs.
- `ads_management`: Grants authority to create, update, and delete marketing campaigns, ad sets, ad creatives (`object_story_spec`), ad images, and ad delivery statuses on behalf of the business tenant.
- `ads_read`: Ingests campaign delivery telemetry, active statuses, targeting parameters, and ad-level performance insights.
- `whatsapp_business_messaging`: Enables end-to-end WhatsApp Business Cloud API communication, template synchronization, customer care messaging, and inbound ad referral routing.
- `whatsapp_business_management`: Grants authority to read and update WhatsApp phone number commerce settings (`is_catalog_visible`, `is_cart_enabled`) and attach catalogs to WABAs.
- `catalog_management`: Authorizes direct querying and inventory mutations across product catalogs linked to the Meta Business Portfolio.

### WhatsApp Business Catalog & Commerce Settings (`whatsapp_commerce_settings`)
Implemented in [lib/meta/catalog.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/catalog.ts) and [components/catalog/CommerceSettingsCard.tsx](file:///g:/Company%20DigitalDose/whatsapp-portal/components/catalog/CommerceSettingsCard.tsx):
- **Per-Phone-Number Granularity**: While product catalogs are attached at the WABA level (`/{waba-id}/product_catalogs`), customer-facing storefront and cart interactions are configured strictly per phone number (`/{phone-number-id}/whatsapp_commerce_settings`).
- **Storefront Visibility (`is_catalog_visible`)**: Governs whether the shopping bag storefront icon appears in chat headers and on the business profile, and whether direct `wa.me/c/<phone_number>` links work.
- **Shopping Cart & Ordering (`is_cart_enabled`)**: Controls whether customers see the cart icon, can add multiple items to a cart, and can dispatch native WhatsApp `order` messages.
- **Prerequisite Active Catalog Guard**: Enabling `is_catalog_visible=true` strictly requires an active, approved catalog linked to the parent WABA. The UI blocks toggling visibility without a catalog, offering modal guidance to connect one first.
- **Direct Graph API Proxy (ADR-0001)**: Inventory is queried directly from Meta Graph API with Redis caching (`CACHE_TTL_SECONDS = 300`) to guarantee zero synchronization drift with Meta Commerce Manager.

### Meta Ads Carousel Creatives & Full Lifecycle Management
Managed via [lib/meta/ads-orchestrator.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/ads-orchestrator.ts) and [lib/db/queries/meta-ads.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/db/queries/meta-ads.ts):
- **Multi-Image Carousel Format**: Creates and manages multi-card ad creatives (`object_story_spec.link_data.child_attachments`) containing 2 to 10 cards with individual image hashes, headlines, descriptions, and call-to-action buttons.
- **Batch Image Uploading**: Uploads multiple images concurrently to Meta's `/adimages` endpoint, deduplicating via SHA-256 hashes to prevent redundant network transfers.
- **Ad Editing**: `PATCH /api/whatsapp/ads/[id]` updates campaign name, daily budget, creative media/carousel cards, copy, and WhatsApp greeting experiences both on Meta and in the local database.
- **Permanent Ad Deletion**: `DELETE /api/whatsapp/ads/[id]` deletes ads or whole campaigns permanently from Meta Ads Manager (`DELETE /{ad-id}`) and cascades local database record removal.
- **Live Reconciliation (`?sync=true`)**: The ads dashboard performs automatic background reconciliation against Meta Ads Manager, refreshing delivery statuses, impressions, spend, and remote IDs.

### Facebook Page Integration & Click to WhatsApp (CTWA) Binding
Managed via [lib/meta/ad-accounts.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/meta/ad-accounts.ts), [app/api/ads/accounts/route.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/ads/accounts/route.ts), and [components/ads/SelectAdAccountAndPageModal.tsx](file:///g:/Company%20DigitalDose/whatsapp-portal/components/ads/SelectAdAccountAndPageModal.tsx):
- **Mandatory Brand Identity Anchor**: Meta Marketing API strictly requires a valid `page_id` in both the Ad Set (`promoted_object: { page_id }`) and Ad Creative (`object_story_spec: { page_id, link_data: ... }`) for all Click to WhatsApp ads (`destination_type: "WHATSAPP"`).
- **Administrative Task Verification**: The portal ensures that the authenticated user possesses administrative tasks on the selected Page before persisting it to `business_credentials.facebookPageId`.
- **WhatsApp Link Validation**: Verifies via `GET /{PAGE_ID}?fields=id,name,has_whatsapp_number,has_whatsapp_business_number` in [app/api/whatsapp/ads/verify/route.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/app/api/whatsapp/ads/verify/route.ts) that the Facebook Page is linked to an active WhatsApp Business number.

---

## 5. Conversational Automation & 3-Tier Message Routing Engine

### Visual Node Canvas & Routing Architecture
Automation workflows are authored on a visual node-edge canvas ([app/(dashboard)/flows/[id]/page.tsx](file:///g:/Company%20DigitalDose/whatsapp-portal/app/(dashboard)/flows/[id]/page.tsx)) and executed via [lib/flows/flow-router.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/flows/flow-router.ts).

```
                        Inbound Customer Message
                                   │
                                   ▼
                   ┌───────────────────────────────┐
                   │ Tier 1: Active Flow Session?  │
                   └───────┬───────────────┬───────┘
                      YES  │               │ NO
                           ▼               ▼
           ┌───────────────────────┐ ┌───────────────────────────────┐
           │ Advance Current Node  │ │ Tier 2: Trigger / Referral?   │
           │ Or Terminate on Exit  │ └───────┬───────────────┬───────┘
           └───────────────────────┘    YES  │               │ NO
                                             ▼               ▼
                             ┌───────────────────────┐ ┌───────────────────────────────┐
                             │ Start Flow Session &  │ │ Live Chat Agent Inbox         │
                             │ Execute First Node    │ │ Ready for Human Agent Reply   │
                             └───────────────────────┘ └───────────────────────────────┘
```

### Inbound Routing Lifecycle
-1. **Opt-Out Interception (`lib/opt-out/opt-out-service.ts`)**:
   - Evaluates inbound customer message against the tenant's configured `optOutKeywords` (`isOptOutKeyword`).
   - If matched, transmits an automated warm, non-robotic confirmation message via WhatsApp Cloud API.
   - Deletes the contact record from PostgreSQL to prevent future manual or automated outreach.
   - Terminates active flow sessions, sets pending campaign messages to `opted_out`, and halts downstream routing completely.
0. **Tier 0 — Operational Availability (Working Hours & Greetings)**:
   - Evaluates tenant's working hours schedule and timezone from `business_settings` (with `live_chat_settings` backward-compatible alias).
   - Sends off-hours auto-responder when closed (throttling to once per 24 hours per customer) and halts downstream automation.
   - Sends welcome greeting on customer's first inbound message during active working hours.
1. **Tier 1 — Active Session Continuation**:
   - Checks if customer has an `active` record in `flow_sessions`.
   - If user sends an exit phrase (`exit`, `stop`, `menu`), session is set to `terminated`.
   - Otherwise, evaluates outgoing edges from `currentNodeId` matching button payload or text, advances `currentNodeId`, and executes the next node.
2. **Tier 2 — Trigger Node & Ad Referral Matching**:
   - Matches inbound text against Start Nodes configured in active flows ([lib/flows/trigger-matcher.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/flows/trigger-matcher.ts)).
   - Evaluates incoming CTWA ad referral parameters against Ad Referral trigger nodes ([lib/flows/referral-matcher.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/lib/flows/referral-matcher.ts)).
   - Creates a new `flow_sessions` row and executes the entry node.
3. **Tier 3 — Live Chat Inbox**:
   - Messages that do not match active flows remain in the Live Chat inbox for manual handling by human agents.

---

## 6. Background Workers & Distributed Queuing Pipeline

### Campaign Queue Architecture
Broadcast campaigns are dispatched via BullMQ in [bullmq/queue.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/bullmq/queue.ts) and processed by [bullmq/worker.ts](file:///g:/Company%20DigitalDose/whatsapp-portal/bullmq/worker.ts):

1. **Job Enqueuing & Contact Filtering**:
   - Tenant selects audience category, age range, and gender.
   - System queries matching contacts and bulk-inserts `campaign_messages` in `pending` status.
   - Enqueues job payload containing `campaignId`, `userId`, template configurations, and contact batch.
2. **Rate-Controlled Job Processing**:
   - Worker picks jobs according to `BULLMQ_CONCURRENCY` and rate limiter settings (default 10 jobs per 1,000ms).
   - Formats Meta template payload with recipient parameters.
   - Dispatches message to Meta Cloud API via `sendWhatsAppTemplateMessage`.
3. **Receipt & Opt-Out Handling**:
   - On HTTP 200 from Meta, updates message status to `sent` and records `meta_message_id`.
   - If recipient sends an opt-out keyword (`STOP`, `UNSUBSCRIBE`), updates campaign message to `opted_out` and ceases future broadcasts.
   - Temporary network failures retry up to 3 times with exponential backoff (2s, 4s, 8s).

---

## 7. Application Routing & Module Architecture

### Public Pages (`app/*`)
- `/`: Public marketing Landing Page ("Chatify - Enterprise WhatsApp Business Cloud API Portal") featuring hero showcase, feature grid, comparison metrics, pricing calculator, FAQ accordion, and dynamic header session detection.
- `/onboarding`: Official WhatsApp Cloud API Onboarding Guide detailing phone number activation, direct Meta payment method configuration, Facebook Business Manager verification, high-resolution brand profile setup, interactive video walkthrough, and onboarding troubleshooting FAQ.
- `/privacy-policy`: Public Privacy Policy and Meta Data Protection compliance page detailing WhatsApp Cloud API data practices, platform roles, and Meta User Data Deletion Instructions.

### Main Business Dashboard (`app/(dashboard)/*`)
- `/dashboard`: Comprehensive business tenant overview featuring real-time WABA connection status, Meta daily tier limits, four primary KPI cards (Total Campaigns, Lifetime Messages Sent, Delivery Rate %, Read Rate %), a 7-day visual broadcast engagement trend (Recharts AreaChart with SSR hydration protection), lifetime performance analytics & quota utilization, recent broadcast campaign outcomes with direct analytics links, quick action shortcuts, and a multi-state WhatsApp Business Account connection card with resilient plan status evaluation.
- `/live-chats`: Real-time live messaging inbox, 24-hour care window timer, 72-hour CTWA free window indicator, audio voice note recording, quick replies, templates, link previews, and emoji picker.
- `/contacts`: Customer directory, CSV bulk import/export, demographic tags, search and segmentation.
- `/campaigns`, `/campaigns/new`, `/campaigns/[id]/edit`: Broadcast marketing campaigns, audience targeting filters, template selection, scheduling, and attached automation flows.
- `/flows`, `/flows/[id]`: Visual drag-and-drop conversational automation canvas with live test simulations.
- `/ads`: Meta Click to WhatsApp Ads builder, campaign creation wizard, carousel creatives, real-time insights sync, edit/delete actions, and status toggles.
- `/templates`: WhatsApp Message Templates management, Meta synchronization, template creation, and approval tracking.
- `/catalog`: Meta Product Catalog management, connected storefront catalog switching, product item inventory browser, single/batch additions, moderation review tracking, and phone-number-level Commerce Settings with live mobile simulator preview.
- `/orders`: WhatsApp cart orders received from customers inside conversations, with line items, total value, and fulfillment tracking.
- `/agents`: Agent staff management, permission configuration, and conversation delegation.
- `/manage`: Dedicated Business Settings & Operational Management console (working hours schedules, timezone, welcome greeting & off-hours auto-responses, profile verification, staff overview, plan quotas).
- `/plans`: Subscription Tiers & Plans page displaying active subscription, usage vs resource capacities (contacts, campaigns, team members, WhatsApp numbers, messages), and public plan options.
- `/tickets`: Customer Support Ticket Management portal where tenants/agents can submit and track support issues across categories (technical, billing, whatsapp_api, campaigns, etc.) with priority levels, threaded conversations, and attachments.
- `/profile`: Business tenant profile settings.
- `/whatsapp/profile`: WhatsApp Business Profile sync, display name verification, profile picture upload, and two-step verification registration.

### Dedicated Agent Portal (`app/agent/*`)
Restricted portal interface for operational staff authenticated with the `agent` role:
- `/agent`: Agent dashboard overview.
- `/agent/chats`: Scoped live chat interface for handling assigned customer conversations.
- `/agent/campaigns`: Campaign viewing and execution within granted permissions.
- `/agent/contacts`: Audience directory access.
- `/agent/flows`: Flow inspection and testing.
- `/agent/templates`: Approved message template browser.

### Administration Portal (`app/admin/*`)
Centralized oversight portal restricted strictly to the `admin` role:
- `/admin`: Tenant accounts overview, active/inactive status toggling, role assignment, and WABA credentials inspection.
- `/api/admin/users`: Administrative API for managing tenant records.

### Authentication (`app/(auth)/*`)
- `/login`: Secure tenant and agent authentication with sliding window rate limiting.
- `/register`: Business tenant onboarding and initial workspace setup.

### REST API Endpoints (`app/api/*`)
- `/api/whatsapp/webhook`: Meta Webhook handshake (GET) and event ingestion (POST).
- `/api/whatsapp/connect`: Initiates Meta OAuth authorization flow.
- `/api/whatsapp/callback`: OAuth callback exchange for permanent access tokens.
- `/api/whatsapp/disconnect`: Disconnects WABA credentials.
- `/api/whatsapp/status`: Returns current WABA connection and token health.
- `/api/whatsapp/subscribe`: Subscribes WABA to portal's webhook app.
- `/api/whatsapp/profile/*`: Profile sync, display name, picture, and 2-step verification registration.
- `/api/ads/accounts`: Fetches accessible Meta Ad Accounts and Facebook Pages via `pages_show_list` (GET), and saves tenant account and Facebook Page selections (POST).
- `/api/ads/disconnect`: Disconnects Meta Ads credentials, resetting ad account and Facebook Page bindings.
- `/api/whatsapp/ads`: CTWA campaign listing, creation, and on-the-fly reconciliation (`?sync=true`).
- `/api/whatsapp/ads/[id]`: Single ad fetching (GET), detail and creative editing (PATCH), and permanent deletion from Meta and database (DELETE).
- `/api/whatsapp/ads/sync`: Batch reconciliation of ads and telemetry insights against Meta Ads Manager.
- `/api/whatsapp/ads/locations`: Search targeting locations via Meta geolocation API.
- `/api/whatsapp/ads/upload-media`: Staging ad creatives and images to Meta `/adimages`.
- `/api/whatsapp/conversions` & `/api/conversions`: Conversions API (CAPI) server-to-server event dispatch.
- `/api/catalogs`: Lists Meta product catalogs owned by or linked to the tenant's Business Portfolio.
- `/api/catalogs/commerce-settings`: Gets and updates phone-number-level `is_catalog_visible` and `is_cart_enabled` directly against Graph API `/{phone-number-id}/whatsapp_commerce_settings` with database sync.
- `/api/catalogs/switch`: Switches the active storefront catalog linked to the WABA container.
- `/api/catalogs/[catalogId]`: Fetches catalog metadata and status.
- `/api/catalogs/[catalogId]/products`: Fetches products from Meta with Redis caching and creates new product items.
- `/api/catalogs/[catalogId]/products/[productId]`: Fetches, updates, or deletes individual product items from Meta.
- `/api/catalogs/[catalogId]/refresh`: Invalidates Redis cache and fetches fresh products from Meta Commerce Manager.
- `/api/orders`: WhatsApp cart order ingestion and tracking.
- `/api/manage/business-settings`: Tenant business operational settings CRUD (schedules, timezone, auto-replies; backward-compatible alias `/api/manage/live-chat-settings`).
- `/api/tickets`, `/api/tickets/[id]`, `/api/tickets/[id]/messages`: Support ticket lifecycle, threaded conversations, and staff internal notes.
- `/api/messages/send`: Outbound message dispatch endpoint (text, media, template).
- `/api/conversations`: Conversation list and thread queries.
- `/api/conversations/[id]`: Deletes conversation and cascades messages, emitting `conversation_deleted` (DELETE).
- `/api/conversations/[id]/read`: Marks inbound messages as read, resets unread count, and emits `conversation_read` (POST).
- `/api/conversations/[id]/typing`: Broadcasts ephemeral agent typing status to customer/agents without database writes (POST).
- `/api/contacts/*`: Contact mutations, CSV bulk upload, export.
- `/api/flows/*`: Flow CRUD, canvas graph persistence, session initialization.
- `/api/medias/*`: Media upload and local streaming.
- `/api/utils/link-preview`: Server-side Open Graph scraper with SSRF defense (blocking private IPv4, loopback, and cloud metadata) and Redis caching.

### Real-Time Socket Endpoint (`pages/api/socket/io.ts`)
- Mounted on the underlying HTTP server to provide Engine.IO polling and WebSocket upgrade bridges.

---

## 8. Environment Configuration Reference

| Variable Name | Required | Default Value | Description |
| :--- | :---: | :--- | :--- |
| `DATABASE_URL` | Yes | — | Supabase PostgreSQL connection string (Transaction pooler port 6543 for runtime, port 5432 for migrations). |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | — | Supabase project API URL. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Yes | — | Supabase anonymous / public API key. |
| `SUPABASE_SERVICE_ROLE_KEY` | No | — | Supabase service role key for privileged backend operations. |
| `SESSION_SECRET` | Yes | — | 32-byte secret used for HMAC-SHA256 session cookie signing. |
| `NEXT_PUBLIC_APP_URL` | Yes | `http://localhost:3000` | Fully qualified base application URL (without trailing slash). |
| `META_APP_ID` | Yes | — | Meta App ID from Meta App Dashboard. |
| `META_APP_SECRET` | Yes | — | Meta App Secret used for OAuth and HMAC webhook validation. |
| `META_API_VERSION` | No | `v26.0` | Meta Graph API version used across all requests. |
| `META_WEBHOOK_VERIFY_TOKEN` | Yes | — | Verification token matching Meta Webhook handshake configuration. |
| `META_CONFIG_ID` | No | — | Optional Meta Embedded Signup configuration ID. |
| `META_REDIRECT_URI` | No | `${APP_URL}/api/whatsapp/callback` | OAuth redirect URI override. |
| `REDIS_URL` | Yes | `redis://127.0.0.1:6379` | Redis connection URL for BullMQ and Socket.IO Pub/Sub. |
| `BULLMQ_CONCURRENCY` | No | `5` | Number of concurrent campaign jobs processed by worker. |
| `BULLMQ_RATE_LIMIT_MAX` | No | `10` | Maximum campaign messages dispatched per duration window. |
| `BULLMQ_RATE_LIMIT_DURATION_MS`| No | `1000` | Rate limiting sliding window duration in milliseconds. |
| `BULLMQ_MAX_RETRIES` | No | `3` | Maximum automatic retries on temporary dispatch failures. |
| `BULLMQ_BACKOFF_DELAY_MS` | No | `2000` | Base exponential backoff delay for retries in milliseconds. |
| `MEDIA_STORAGE_PATH` | No | — | Optional filesystem directory override for persistent media storage. |

---

## 9. Domain Language & Ubiquitous Glossary

### Identity, Roles & Multi-Tenancy

**Business Tenant**:
An authenticated business organization operating an isolated workspace on the portal.
_Avoid_: Customer, client, organization, company

**Administrator**:
A privileged operator with system-wide oversight who manages tenant accounts, activation statuses, and credentials.
_Avoid_: Superuser, root user, master account, manager

**Agent**:
A credentialed team member delegated to handle live customer conversations and messages within a business tenant workspace.
_Avoid_: Support rep, operator, live agent, representative

**Agent Permission**:
A granular feature flag assigned to an agent governing access to specific dashboard modules.
_Avoid_: Role capability, privilege, feature toggle

**User Account**:
A credentialed identity record with an assigned role and activation status that authenticates into the portal.
_Avoid_: Login, profile, member

**Session Inactivity Window**:
A continuous 30-minute idle duration after which an authenticated user session token automatically expires, requiring re-authentication.
_Avoid_: Idle timeout, session duration, login TTL, expiration timer

### Meta WhatsApp Cloud API Integration

**WhatsApp Business Account (WABA)**:
The official Meta business container that owns phone numbers, message templates, credit lines, and messaging permissions.
_Avoid_: Meta account, WhatsApp profile, business manager

**Phone Number ID**:
The Meta-assigned unique cloud identifier corresponding to a registered, verified WhatsApp sender phone number.
_Avoid_: Phone ID, sender ID, caller ID

**System User**:
A programmatic Meta Business Manager credential with permanent token authority used for server-side API dispatch.
_Avoid_: Bot user, API user, service account

**Embedded Signup**:
Meta's co-branded onboarding flow enabling a business tenant to connect their Meta account, WABA, and phone numbers directly to the portal.
_Avoid_: Onboarding wizard, Meta connect, OAuth flow

**App Subscription**:
The explicit Meta registration linking a WABA to the portal's Meta App to route real-time inbound webhook traffic.
_Avoid_: Webhook bind, event registration, app hook

**Messaging Tier**:
The Meta-enforced maximum volume of business-initiated conversations a tenant can open within a rolling 24-hour window.
_Avoid_: Rate limit, quota, plan limit

**Quality Rating**:
Meta's rolling health score (Green, Yellow, Red) assigned to a sender phone number based on customer feedback and spam reporting.
_Avoid_: Phone health, sender score, reputation

**Customer Care Window**:
A rolling 24-hour time period initiated by a customer's incoming message during which the business may send free-form messages without template restrictions.
_Avoid_: 24-hour rule, session window, service window, conversation window

### Meta Ads & Marketing Automation

**Click to WhatsApp Ad**:
An ad served across Meta feeds and stories featuring a WhatsApp call-to-action button that opens a conversation with the business tenant.
_Avoid_: Facebook ad, WhatsApp ad, click-to-chat ad, sponsored message

**Ad Creative**:
The combination of visual media, headline, primary copy, and call-to-action destination delivered to users in Meta feeds.
_Avoid_: Banner, ad graphic, creative asset

**Welcome Message**:
An automated interactive greeting presented in the WhatsApp conversation window immediately when a user enters from a Click to WhatsApp ad.
_Avoid_: Ad greeting, chat intro, greeting flow

**Autofill Message**:
A pre-composed customer text automatically populated in the WhatsApp message composer when a user taps a Click to WhatsApp ad.
_Avoid_: Prefill message, default reply, pre-populated text

**Icebreaker**:
A clickable starter prompt shown to a prospective customer entering a conversation from a Click to WhatsApp ad.
_Avoid_: FAQ button, quick option, suggestion chip

**Ad Referral**:
The incoming contextual metadata accompanying a customer's first message indicating the specific ad campaign that prompted the conversation.
_Avoid_: Inbound tag, ad source, referral payload

**CTWA Click ID**:
The unique tracking identifier (`ctwa_clid`) passed by Meta inside an ad referral used for closed-loop Conversions API attribution.
_Avoid_: Click token, ad tracking id, referral ref

**72-Hour Free Conversation Window**:
A Meta pricing exemption granting 72 consecutive hours of zero conversation charges when a customer initiates contact through a Click to WhatsApp ad.
_Avoid_: Free trial, promo window, zero-cost period

**Meta Dataset**:
A Meta advertising container used by the Conversions API to track customer conversion events for ad attribution and optimization.
_Avoid_: Pixel, tracking code, analytics container

**Ad Account**:
A Meta Business Manager account containing billing profiles, advertising campaigns, and delivery permissions.
_Avoid_: Ads profile, billing account, marketing account

**Ad Media Hash**:
A unique checksum returned by Meta upon uploading an image asset to an Ad Account's media library, enabling image reuse across creatives.
_Avoid_: Image token, media handle, image ID

**Facebook Page**:
The official Facebook Page managed by a business tenant and linked to their WhatsApp Business Account, serving as the required brand sponsor identity (`page_id`) in Click to WhatsApp ad sets (`promoted_object`) and creatives (`object_story_spec`).
_Avoid_: FB account, brand page, social profile, fan page

**pages_show_list Permission**:
The Meta OAuth permission enabling the portal to retrieve the list of Facebook Pages a business user manages (`GET /me/accounts`) to verify administrative tasks and allow seamless Page selection for CTWA ad setup without manual ID entry.
_Avoid_: Page access token, Facebook login scope, fan page right

**Managed Page Selection**:
The operational step within the portal where a business tenant chooses which of their retrieved Facebook Pages to associate with their WhatsApp ad campaigns and automated routing flows.
_Avoid_: Page linking, account binding, fan page setup

**Meta Permission Scope**:
An explicit authorization privilege granted via Meta OAuth (such as `pages_show_list`, `ads_management`, `ads_read`, `whatsapp_business_messaging`, `whatsapp_business_management`, or `catalog_management`) enabling the portal to interact with corresponding Meta Graph API endpoints.
_Avoid_: Role flag, access right, token capability

**Carousel Ad Creative**:
A multi-card Click to WhatsApp ad creative featuring 2 to 10 scrollable image cards with individual headlines, descriptions, and call-to-action buttons.
_Avoid_: Multi-image ad, card slider, carousel banner, multi-photo ad

**Currency Smallest Unit**:
The integer monetary amount (e.g. cents, paise) required by the Meta Marketing API for ad budgets to prevent decimal floating-point rounding errors.
_Avoid_: Minor unit, micro-budget, raw currency, subunit

**Ad Reconciliation**:
The synchronization process that queries Meta Ads Manager to align local ad records, delivery statuses, spend metrics, and remote identifiers with Meta's authoritative state.
_Avoid_: Ad refresh, ads sync, campaign poll, status fetch

### Message Templates & Content Approval

**Message Template**:
A pre-approved WhatsApp message format containing fixed text and dynamic parameters required for business-initiated outreach outside the customer care window.
_Avoid_: HSM, canned response, boilerplate, notification template

**Template Category**:
The Meta-assigned classification determining a template's functional scope and billing rate (Marketing, Utility, Authentication).
_Avoid_: Template type, message kind, intent

**Template Component**:
A structural block within a message template, comprising headers, body text, footers, or interactive buttons.
_Avoid_: Template part, section, element

**Template Variable**:
A dynamic positional placeholder (`{{1}}`) within a template replaced with customer-specific text or media at transmission.
_Avoid_: Parameter, merge tag, macro, placeholder

**Template Quality Score**:
Meta's operational rating (Green, Yellow, Red, Unknown) evaluating an approved template's engagement and customer block frequency.
_Avoid_: Template rating, performance score, template health

### Audience & Contacts

**Contact**:
An individual customer or prospective recipient identified by an E.164-compliant phone number and associated profile attributes owned by a business tenant.
_Avoid_: Lead, subscriber, user, customer, audience member

**Contact Category**:
A business-defined classification or grouping tag applied to contacts for segmentation and broadcast targeting.
_Avoid_: Tag, label, segment, folder

**Target Audience**:
A filtered subset of contacts matching specific criteria such as category, gender, or age range selected to receive a campaign.
_Avoid_: Contact list, recipient group, distribution list

**Demographic Snapshot**:
The immutable profile attributes (age, gender, category, location) of a contact captured at the exact moment of campaign dispatch.
_Avoid_: Contact state, demographic log, recipient info

### Live Chat & Customer Care

**Conversation**:
A continuous, two-way communication thread between a business tenant and a single customer phone number.
_Avoid_: Chat, thread, ticket, room, session

**Message**:
A discrete communication payload exchanged within a conversation, including text, media, interactive components, or templates.
_Avoid_: Chat item, entry, post, text

**Direction**:
The transmission orientation of a message, classified as inbound (received from customer) or outbound (sent by business).
_Avoid_: Type, sender role, flow

**Delivery Status**:
The lifecycle progression of an outbound message as acknowledged by Meta and the customer device (pending, sent, delivered, read, failed).
_Avoid_: State, status flag, receipt

**Conversation Status**:
The operational state of a conversation thread, classified as open (active customer inquiry) or closed (resolved inquiry).
_Avoid_: Ticket status, conversation state, thread condition

**Quoted Message**:
A contextual reference to an earlier message attached to a reply to maintain thread continuity.
_Avoid_: Context reply, parent message, replied message, quote

**Unread Counter**:
The count of unacknowledged inbound customer messages in an open conversation awaiting agent response.
_Avoid_: Badge count, new messages, unread total

**Reaction**:
An emoji response linked directly to a specific message within a conversation.
_Avoid_: Emoji tapback, tapback, emote

**Voice Note**:
An audio recording packaged in WhatsApp-compatible Opus format and playable natively inside the conversation interface.
_Avoid_: Audio clip, voice message, sound recording

**Typing Indicator**:
A transient real-time socket event notifying participants in a conversation thread that an agent is composing a message without persisting to the database.
_Avoid_: Chat bubble, typing status, composing event, presence ping

**Link Preview**:
A rich snippet card displaying Open Graph title, description, and thumbnail extracted from a detected URL within a message with SSRF defense.
_Avoid_: URL unfurl, web card, link snapshot, site preview

### Interactive Messaging

**Quick Reply Button**:
An interactive button offering predetermined response options that the recipient can tap to send an immediate reply.
_Avoid_: Action button, reply chip, quick button

**List Message**:
An interactive message presenting a structured menu of up to 10 categorized options for recipient selection.
_Avoid_: Menu, picker, dropdown, choice list

**Call-to-Action Button**:
A static button on a message or template that triggers an external URL or initiates a phone call.
_Avoid_: Link button, dialer button, external button

### Broadcast Campaigns

**Campaign**:
A scheduled or immediate broadcast initiative sending approved template messages to a designated target audience.
_Avoid_: Blast, mass message, newsletter, broadcast

**Campaign Message**:
An individual delivery attempt and tracking record for one recipient within a campaign.
_Avoid_: Delivery task, campaign item, recipient log

**Daily Dispatch Limit**:
The maximum quantity of campaign messages a business tenant is permitted to transmit per calendar day.
_Avoid_: Sending quota, rate cap, daily threshold

**Opt-Out**:
A customer's explicit signal requesting cessation of automated or campaign communications.
_Avoid_: Unsubscribe, blacklist, block

**Opt-Out Trigger**:
A designated keyword (such as STOP or UNSUBSCRIBE) received from a customer that automatically terminates campaign broadcasts to that phone number.
_Avoid_: Blacklist word, unsubscribe phrase, cancellation keyword

### Conversational Automation & Flows

**Flow**:
A visual, node-based conversational graph defining automated replies, question sequences, condition branching, and interactive interactions.
_Avoid_: Chatbot, bot, tree, workflow, script

**Flow Node**:
A single functional block within a flow, such as sending a message, asking a question, evaluating a condition, or calling an API.
_Avoid_: Step, block, element, state

**Flow Edge**:
A directed connection linking two flow nodes representing a valid transition path based on customer responses or evaluations.
_Avoid_: Link, arrow, branch, connection

**Flow Session**:
An active, stateful execution of a flow for a specific customer conversation tracking their current progress and collected responses.
_Avoid_: Bot instance, execution, run, state

**Trigger Node**:
The entry node of a flow activated when an inbound message satisfies configured keyword or ad referral criteria.
_Avoid_: Start node, root node, entry point

**Session Variable**:
A dynamic key-value pair stored during a flow session and accessible across subsequent flow nodes.
_Avoid_: Context variable, flow memory, state value

**Session Timeout**:
The automatic expiration and termination of an inactive flow session after a period without customer response.
_Avoid_: Session expiry, flow drop, idle exit

### WhatsApp Commerce & Catalogs

**Product Catalog**:
A business tenant's collection of goods and services synchronized from Meta Commerce Manager and shareable via WhatsApp messages.
_Avoid_: Store, inventory, product list, shop

**Active Storefront Catalog**:
The single Meta product catalog currently linked to a tenant's WhatsApp Business Account powering the storefront bag icon and interactive message dispatch.
_Avoid_: Default catalog, primary inventory, connected store

**Product Item**:
A single product or service within a Meta product catalog identified by a merchant retailer ID (SKU) and subjected to WhatsApp commerce moderation.
_Avoid_: Catalog entry, inventory item, goods

**Catalog Switch**:
The atomic unlinking of a previously connected catalog and linking of a new catalog on a WhatsApp Business Account.
_Avoid_: Store migration, inventory flip, catalog replace

**Cart**:
An interactive WhatsApp ordering container enabling customers to add multiple catalog products and submit an order directly within the conversation.
_Avoid_: Shopping basket, order bag, checkout cart

**Commerce Settings**:
A per-phone-number configuration (`is_catalog_visible`, `is_cart_enabled`) governing WhatsApp customer storefront bag icon and shopping cart visibility.
_Avoid_: Store settings, shop preferences, catalog config, commerce controls

**Single Product Message (SPM)**:
An interactive WhatsApp message showcasing a single product item from the connected catalog with item details and a direct order or view prompt.
_Avoid_: Product card, single item message, product ping, item spotlight

**Multi-Product Message (MPM)**:
An interactive WhatsApp message presenting up to 30 product items organized into sections from the connected catalog for browsing and ordering.
_Avoid_: Collection message, catalog list, product menu, multi-item message

**WhatsApp Order**:
A customer-submitted shopping cart message containing ordered catalog items, quantities, prices, currency, and notes received within a conversation.
_Avoid_: WhatsApp purchase, chat checkout, cart submission, conversation order

### Media Assets & Storage

**Media Asset**:
A digital file such as an image, video, document, or audio clip uploaded to the portal and registered with Meta for WhatsApp messaging.
_Avoid_: Attachment, upload, file, payload

**Meta Media Handle**:
A unique identifier assigned by Meta upon binary file upload used to reference and transmit media without repeated uploads.
_Avoid_: Media ID, upload token, asset pointer

**Multi-Tier Storage Directory**:
The prioritized filesystem hierarchy ensuring persistent storage of uploaded and downloaded media assets across cloud deployments.
_Avoid_: Temp folder, media bucket, file cache

### Administration

**Admin Portal**:
A centralized oversight workspace restricted to administrators for inspecting user accounts, monitoring tenant credential status, and viewing platform telemetry.
_Avoid_: Master panel, superadmin console, backend

**Sliding Rate Limiter**:
An in-memory sliding window governor restricting the velocity of incoming requests across authentication and dispatch endpoints.
_Avoid_: Throttler, traffic cop, IP blocker

### Business Operations & Operational Availability

**Business Settings**:
Per-tenant automated messaging rules, instant greeting configurations, and business availability schedules (with backward-compatible alias Live Chat Settings).
_Avoid_: Chat preferences, bot configs, portal settings, live chat settings

**Welcome Auto-Reply**:
An automated greeting dispatched to a customer on their initial inbound query or after 24 hours of conversation inactivity during working hours.
_Avoid_: Welcome message, hello bot, greeting text

**Off-Hours Auto-Reply**:
An automated notice dispatched once to a customer who messages outside operational business hours, informing them of business unavailability.
_Avoid_: Away message, night reply, out of office text

**Working Hours Schedule**:
Day-by-day operational time windows and timezone configurations governing when the business is active versus off-hours.
_Avoid_: Business hours, office schedule, opening hours

### Subscriptions & Quotas

**Subscription Plan**:
A structured SaaS tier defining resource capacities, messaging quotas, and capability entitlements for a business tenant workspace.
_Avoid_: Package, tier, bundle, membership

**Resource Quota**:
The maximum allowable capacity of phone numbers, team agents, contacts, or campaigns defined by a tenant's subscription plan.
_Avoid_: Capacity limit, account cap, ceiling, threshold

**Subscription Lifecycle**:
The deterministic finite state machine (trialing, active, past_due, unpaid, canceled) governing tenant workspace access, recurring billing cycles, and automated recovery actions.
_Avoid_: Billing status, account state, membership cycle

**Grace Period**:
A 7-day operational window immediately following a recurring renewal payment failure where workspace functionality remains intact while automated retries and customer card update notices run.
_Avoid_: Courtesy window, retry period, leniency time

**Soft Suspension**:
A restricted operational state entered upon grace period expiration where live customer chats and conversation history remain readable, but outbound marketing broadcasts, campaign creation, and bulk contact imports are halted.
_Avoid_: Account lockout, hard block, suspension, deactivation

**Direct Meta Billing**:
The decoupling model wherein Meta WhatsApp conversation and template fees are charged directly to the tenant's credit card attached in Meta Business Manager, distinct from the software platform subscription.
_Avoid_: Telecom pass-through, carrier billing, raw messaging fees

**Recurring Mandate**:
An authorized standing instruction established via UPI Autopay or card tokenization conforming to RBI e-mandate regulations to execute automated periodic subscription renewals.
_Avoid_: Auto-debit setup, standing order, card authorization

**Free Trial Window**:
A 7-day evaluation period available for any subscription plan granting full tier entitlements initiated via upfront recurring mandate registration with automated billing conversion on Day 7.
_Avoid_: Trial time, test phase, promo period

**Upfront Mandate Authorization**:
The registration of an automated recurring payment instruction (via a refundable token charge) at the start of a free trial, enabling uninterrupted billing rollover upon trial expiry unless canceled.
_Avoid_: Pre-auth charge, card hold, upfront deposit

**Scheduled Downgrade**:
A subscription tier modification staged to take effect automatically at the conclusion of the current billing cycle, preventing immediate loss of pre-paid capacities.
_Avoid_: Delayed downgrade, future plan change, end-of-term swap

**Over-Quota Freeze**:
A protective constraint applied when actual workspace resource volume exceeds a plan's quota (such as after a downgrade), preserving existing data in read-only status while blocking new creations or bulk imports.
_Avoid_: Account freeze, data lock, overage block

**Asynchronous Webhook Ingestion**:
A two-stage event pipeline that cryptographically validates and idempotently acknowledges payment gateway webhooks within milliseconds while delegating database state transitions to a background queue worker.
_Avoid_: Delayed webhook, background ping, queued event

### Customer Support

**Support Ticket**:
A formal inquiry or problem report submitted by a business tenant or agent categorized under technical, billing, WhatsApp API, or campaigns with assigned priority and status tracking.
_Avoid_: Help request, bug report, problem ticket, case

**Support Ticket Message**:
A threaded conversation reply, status update, or attachment exchanged within a support ticket.
_Avoid_: Ticket comment, reply post, discussion item

**Internal Note**:
A staff-only remark appended to a support ticket thread hidden from non-admin tenant views.
_Avoid_: Private comment, admin memo, hidden note

### Compliance & Audience Opt-Out

**Inbound Opt-Out Interception**:
The immediate server-side detection of customer opt-out keywords (such as STOP or UNSUBSCRIBE) that triggers automated confirmation, permanently removes the contact, terminates active flows, and cancels pending broadcast deliveries.
_Avoid_: Blacklist handler, unsubscribe routine, block action

**Inbound Opt-Out Confirmation**:
A professional, warm WhatsApp message automatically dispatched to a customer upon receiving an opt-out trigger confirming cessation of communications prior to contact removal.
_Avoid_: Unsubscribe receipt, goodbye message, exit ping

### Email & Notifications

**System Mailer**:
The centralized Nodemailer SMTP transport service configured with Gmail App Password authentication that formats and dispatches outbound transactional and administrative emails.
_Avoid_: Email sender, mail bot, notification engine, message relay

**Plan Expiry Monitor**:
A recurring daily background job that scans tenant subscriptions for approaching expiration or trial milestones (e.g. T-3 days, T-1 day, T-0 expired) and triggers automated warning notices.
_Avoid_: Renewal checker, subscription watcher, billing scanner

**Admin Email Alert**:
An on-demand administrative action initiated directly from admin management surfaces (User, Subscription, or Ticket details) to dispatch targeted notifications or custom advisories to a tenant.
_Avoid_: Manual email blast, admin ping, one-off notification

**Email Dispatch Audit**:
An immutable log recording every outbound email attempt, including recipient, category, subject, send status (sent or failed), error diagnostics, and timestamps.
_Avoid_: Outbox log, email history, delivery tracker

**Email Logs Explorer**:
A dedicated administrative dashboard route (`app/admin/email-logs`) providing operators with searchable, filterable visibility into all historical outbound email dispatches, delivery statuses, error traces, and recipient metadata.
_Avoid_: Email admin screen, mail browser, sent items viewer

### Onboarding & Verification

**Onboarding Guide**:
The official self-service documentation route (`/onboarding`) guiding business tenants sequentially through phone number connection, direct Meta billing setup, Facebook Business Manager verification, and brand profile configuration.
_Avoid_: Setup wizard, tutorial page, help guide, walkthrough tab, onboarding tabs

**Video Walkthrough**:
An embedded walkthrough overview within the onboarding guide detailing Meta Embedded Signup, payment card attachment, GST submission, and initial campaign dispatch.
_Avoid_: Promo video, demo clip, onboarding video, feature reel




