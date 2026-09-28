# Digital Dose — WhatsApp SaaS & CRM Portal

> **Enterprise Multi-Tenant WhatsApp Cloud API Platform** featuring high-throughput broadcast campaigns, real-time live chat agent desk, visual flow builder, and Meta WABA integration.

---

## 📋 Overview

The **Digital Dose WhatsApp Portal** is a production-grade SaaS and CRM platform built with **Next.js 16 (App Router)**, **React 19**, **Drizzle ORM**, **Supabase PostgreSQL**, **BullMQ**, and **Redis**. It provides businesses with an end-to-end communication suite powered directly by Meta's WhatsApp Cloud API (`v26.0`).

### Core Features

- **⚡ WhatsApp Cloud API Integration**: Direct Meta Graph API (`v26.0`) connectivity for template messages, dynamic variables, two-way conversational messaging, and rich media (images, audio, video, documents).
- **🔒 Webhook Security & Ingestion**: Automated webhook handshake verification (`hub.challenge`) and strict HMAC-SHA256 signature verification (`x-hub-signature-256`) for all incoming message notifications.
- **💬 Real-Time Live Chat Desk**: Omnichannel agent inbox powered by **Socket.IO** and **Redis Pub/Sub** for instant multi-instance message synchronization, typing indicators, read receipts, and conversation assignment.
- **🚀 High-Throughput Campaign Engine**: Asynchronous broadcast engine utilizing **BullMQ** worker queues and Redis. Handles audience segmentation, template parameter interpolation, messaging tier pacing (Tier 1 to Unlimited), and failure retries.
- **🎨 Visual Conversational Flow Builder**: Node-based interactive chatbot flow builder powered by `@xyflow/react` for creating automated conversational paths, interactive button menus, and list selections.
- **👥 Multi-Tenant & Agent Workspace**: Multi-tenant isolation with granular role-based permissions (`live_chats`, `contacts`, `campaigns`, `templates`, `medias`, `flows`) and a dedicated Agent Portal (`/agent`).
- **🛡️ Production Hardening & Health Monitoring**: Deep diagnostics endpoint (`/api/admin/health`) monitoring PostgreSQL query latency, live Redis connectivity, Meta token validity, and memory telemetry.

---

## 🏗️ System Architecture

```
                          ┌─────────────────────────────────────┐
                          │     Meta WhatsApp Cloud API         │
                          └──────┬───────────────────────▲──────┘
             Inbound Webhooks    │                       │  Outbound Messages
            (POST /api/whatsapp/ │                       │  (Templates / Media)
                        webhook) │                       │
                                 ▼                       │
                   ┌───────────────────────────┐         │
                   │    Next.js Web Service    │         │
                   │ (App Router + Socket.IO)  │         │
                   └─────────────┬─────────────┘         │
                                 │                       │
                       Redis     │                       │
                      Pub/Sub    │ Jobs (Enqueue)        │
                                 ▼                       │
                   ┌───────────────────────────┐         │
                   │     Redis Instance        │         │
                   │   (Cache / BullMQ Queue)  │         │
                   └─────────────┬─────────────┘         │
                                 │                       │
                        De-queue │ Jobs                  │
                                 ▼                       │
                   ┌───────────────────────────┐         │
                   │   BullMQ Worker Daemon    ├─────────┘
                   │    (scripts/worker.ts)    │
                   └─────────────┬─────────────┘
                                 │
                                 ▼
                   ┌───────────────────────────┐
                   │    Supabase PostgreSQL    │
                   │    (Drizzle ORM Schema)   │
                   └───────────────────────────┘
```

---

## 🛠️ Technology Stack

| Layer | Technology |
|---|---|
| **Framework** | [Next.js 16.3.3](https://nextjs.org/) (App Router, Server Actions, `proxy.ts` middleware) |
| **Frontend UI** | [React 19.2.8](https://react.dev/), [Tailwind CSS v4](https://tailwindcss.com/) |
| **Database** | [PostgreSQL 15+](https://www.postgresql.org/) via [Supabase](https://supabase.com/) (Port 6543 Transaction Pooler) |
| **ORM & Migrations** | [Drizzle ORM 1.0.0-rc.4](https://orm.drizzle.team/), `drizzle-kit` |
| **Queue & Worker** | [BullMQ 5.41+](https://docs.bullmq.io/) & [ioredis 5.5+](https://github.com/redis/ioredis) |
| **Realtime WebSockets** | [Socket.IO 4.8+](https://socket.io/) with Redis Pub/Sub Adapter |
| **Flow Builder** | [@xyflow/react 12.11+](https://reactflow.dev/) |
| **Media Processing** | [Fluent-FFmpeg](https://github.com/fluent-ffmpeg/node-fluent-ffmpeg) & [ffmpeg-static](https://github.com/eugeneware/ffmpeg-static) |
| **Package Manager / Runtime** | [Bun 1.3+](https://bun.sh/) / [Node.js 20+ LTS](https://nodejs.org/) |

---

## 📁 Repository Structure

```text
├── app/                          # Next.js App Router
│   ├── (auth)/                   # Login, register, auth routes
│   ├── (dashboard)/              # Business tenant dashboard (campaigns, inbox, contacts, flows, settings)
│   ├── admin/                    # Master admin portal (tenants, telemetry, plans, health)
│   ├── agent/                    # Dedicated agent workspace with permission boundaries
│   ├── api/                      # REST APIs & Webhooks
│   │   ├── admin/health/         # Production health check & diagnostics
│   │   ├── whatsapp/webhook/     # Inbound Meta Cloud API webhook handler
│   │   └── ...                   # Media, campaign, and template endpoints
│   └── layout.tsx                # Root layout & providers
├── components/                   # Modular React UI components
│   ├── admin/                    # Admin portal layouts and metrics
│   ├── agent/                    # Agent sidebar, navigation, and workspace
│   ├── campaigns/                # Campaign creation forms, audience picker, and metrics
│   ├── chat/ & inbox/            # Omnichannel live chat desk & thread viewers
│   └── flows/                    # Visual flow canvas and node editors
├── docs/                         # Architecture, runbooks, and audit documentation
│   ├── production-deployment-runbook.md # Step-by-step production operations manual
│   └── research/                 # Production readiness audits
├── drizzle/                      # Drizzle SQL migration history
├── lib/                          # Core business logic & server-side utilities
│   ├── db/                       # Database client, connection pooling, and schema definitions
│   ├── meta/                     # Meta Graph API SDK (messages, templates, media, analytics)
│   ├── queue/                    # BullMQ queue definitions, producers, and jobs
│   ├── socket/                   # Socket.IO event emitter and Redis publisher
│   ├── supabase/                 # Supabase client, auth middleware, and key normalization
│   └── session.ts                # Production-hardened cookie session management
├── pages/api/socket/             # Low-level Node.js HTTP upgrade for Socket.IO WebSocket server
├── scripts/                      # Operational daemons and maintenance scripts
│   ├── worker.ts                 # Standalone BullMQ broadcast campaign worker daemon
│   └── ...                       # Database migration and utility scripts
├── tests/                        # Automated test suites (Bun test runner)
├── proxy.ts                      # Next.js 16 Edge proxy / request middleware
└── drizzle.config.ts             # Drizzle Kit migration configuration
```

---

## 🚀 Getting Started

### Prerequisites

- **Node.js 20+ LTS** or **Bun 1.3+**
- **PostgreSQL 15+** (Supabase recommended)
- **Redis 6+** (Upstash or self-hosted Redis instance)
- **Meta for Developers Account** with WhatsApp Business API app access

### 1. Installation

Clone the repository and install dependencies using Bun or npm:

```bash
git clone https://github.com/CompanyDigitalDose/whatsapp-portal.git
cd whatsapp-portal

# Using Bun (recommended)
bun install

# Or using npm
npm install
```

### 2. Environment Configuration

Copy the example environment template:

```bash
cp .env.example .env.local
```

Fill in the required environment variables:

```bash
# App Configuration
PORT=3000
NODE_ENV="development"
NEXT_PUBLIC_APP_URL="http://localhost:3000"

# Production Session Security (MUST be >= 32 characters in production)
SESSION_SECRET="your-super-secret-random-key-at-least-32-chars"

# Database Connection (Supabase pooler recommended on port 6543)
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres"

# Supabase Credentials (supports both publishable and anon key conventions)
NEXT_PUBLIC_SUPABASE_URL="https://[PROJECT_REF].supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="sb_pub_..."
SUPABASE_SERVICE_ROLE_KEY="eyJhbGciOi..."

# Redis (used for Socket.IO clustering and BullMQ queues)
REDIS_URL="redis://default:[PASSWORD]@[HOST]:[PORT]"

# Meta WhatsApp Cloud API
META_API_VERSION="v26.0"
META_APP_ID="your-meta-app-id"
META_APP_SECRET="your-meta-app-secret"
META_WEBHOOK_VERIFY_TOKEN="your-secure-webhook-verify-token"

# Optional Health Diagnostics Guard
HEALTHCHECK_SECRET="your-internal-health-secret"
```

### 3. Database Schema Push / Migration

Ensure your database tables and schema are synchronized:

```bash
# Push schema directly to database
bun run db:push

# Or run standard Drizzle migration files
bun run db:migrate
```

### 4. Running the Development Servers

The platform requires **two concurrent processes**:

#### Terminal 1: Next.js Web Server
```bash
bun dev
# Application starts at http://localhost:3000
```

#### Terminal 2: BullMQ Campaign Worker Daemon
```bash
bun run worker
# Background worker starts listening for queued broadcast jobs
```

---

## 🧪 Testing & Verification

Run the automated test suite covering session security, Supabase key normalization, database sequence compatibility, and health diagnostics:

```bash
# Run all unit and integration tests
bun test

# Type-check TypeScript without emitting
bun run --bun tsc --noEmit
```

---

## 🚢 Production Deployment

For complete operational details, refer to the [Production Deployment Runbook](file:///g:/CompanyDigitalDose/whatsapp-portal/docs/production-deployment-runbook.md).

### 1. Build the Application
```bash
bun run build
```

### 2. Process Management (PM2 Example)

In production, run both the Next.js server and the BullMQ worker as managed services:

```javascript
// ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: "whatsapp-web",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      instances: "max",
      exec_mode: "cluster",
      env: {
        NODE_ENV: "production",
      },
    },
    {
      name: "whatsapp-worker",
      script: "scripts/worker.ts",
      interpreter: "bun",
      instances: 1, // BullMQ worker operates as a single daemon per node
      autorestart: true,
      max_memory_restart: "1G",
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
```

Start the services with PM2:
```bash
pm2 start ecosystem.config.cjs
pm2 save
```

### 3. Production Health Diagnostics

Probe the platform health check endpoint to verify database and Redis latency:

```bash
# Public health status
curl http://localhost:3000/api/admin/health

# Privileged diagnostic inspection (with secret header)
curl -H "x-healthcheck-secret: <your-HEALTHCHECK_SECRET>" \
     http://localhost:3000/api/admin/health
```

Expected response:
```json
{
  "status": "healthy",
  "success": true,
  "telemetry": {
    "dbLatencyMs": 4,
    "redisConnected": true,
    "hasMetaToken": true,
    "hasWebhookSecret": true,
    "uptimeSeconds": 1420
  }
}
```

---

## 📜 Available NPM & Bun Scripts

| Command | Description |
|---|---|
| `bun dev` | Runs the Next.js development server with hot-reloading |
| `bun run build` | Compiles the production Next.js build |
| `bun start` | Starts the Next.js production server |
| `bun run worker` | Starts the standalone BullMQ campaign broadcast background worker |
| `bun run db:push` | Pushes Drizzle schema changes directly to the PostgreSQL database |
| `bun run db:generate`| Generates new Drizzle SQL migration files |
| `bun run db:migrate` | Executes pending Drizzle SQL migrations against the database |
| `bun run db:studio`  | Opens Drizzle Studio GUI for visual database inspection |
| `bun test` | Runs the test suite with Bun's native test runner |
| `bun run lint` | Runs ESLint checks across the repository |

---

## 🔐 Security Best Practices

1. **Session Secret**: `SESSION_SECRET` must be set to a secure, randomly generated string of at least 32 characters in production. If left unset or set to development fallback values, the application will refuse to start in `production` mode.
2. **Webhook Verification**: Always configure `META_WEBHOOK_VERIFY_TOKEN` and `META_APP_SECRET`. Every webhook event received at `/api/whatsapp/webhook` is verified against the `x-hub-signature-256` SHA256 signature.
3. **Database Pooling**: Always connect to Supabase through the Transaction Pooler (port `6543`) in serverless or containerized environments to prevent exhausting PostgreSQL connection limits.
4. **Environment Isolation**: Never commit `.env` or `.env.local` files to version control. Maintain `.env.example` as the canonical reference for environment variables.

---

## 📄 License

This software is proprietary and confidential to **Digital Dose**. All rights reserved.
