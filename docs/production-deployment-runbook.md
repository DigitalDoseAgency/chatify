# WhatsApp SaaS Portal — Production Deployment & Operations Runbook

This document outlines the step-by-step procedure for deploying, configuring, and operating the WhatsApp SaaS Portal in a live production environment.

---

## 1. Architecture Overview

The system consists of two primary operational components:
1. **Next.js Web Application (`next start`)**: Serves App Router pages, Server Actions, Socket.IO WebSockets (`pages/api/socket/io.ts`), and Meta webhook route handlers.
2. **BullMQ Background Worker (`bun run worker` or `npm run worker`)**: Standalone TypeScript process that consumes broadcast campaign jobs from Redis and throttles message transmission to Meta Graph API (`v26.0`).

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
                   │  (Port 3000 / App Router) │         │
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
                   └───────────────────────────┘
```

---

## 2. Production Environment Variables Checklist

Ensure these variables are configured on your production host:

```bash
# ----------------------------------------------------
# 1. DATABASE (Supabase PostgreSQL via Port 6543 Pooler)
# ----------------------------------------------------
DATABASE_URL="postgresql://postgres.[PROJECT_REF]:[PASSWORD]@aws-0-[REGION].pooler.supabase.com:6543/postgres"

# ----------------------------------------------------
# 2. SUPABASE API KEYS (Either Publishable or Anon key)
# ----------------------------------------------------
NEXT_PUBLIC_SUPABASE_URL="https://[PROJECT_REF].supabase.co"
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY="<your-supabase-publishable-key>"
# Or: NEXT_PUBLIC_SUPABASE_ANON_KEY="<your-supabase-anon-key>"

# ----------------------------------------------------
# 3. CRYPTOGRAPHIC SESSION SECURITY (Mandatory)
# ----------------------------------------------------
# Generate via: openssl rand -hex 32
SESSION_SECRET="<your-32-byte-hex-secret>"

# ----------------------------------------------------
# 4. PRODUCTION CANONICAL DOMAIN
# ----------------------------------------------------
NEXT_PUBLIC_APP_URL="https://portal.yourdomain.com"
NODE_ENV="production"

# ----------------------------------------------------
# 5. META (FACEBOOK) CLOUD API CREDENTIALS
# ----------------------------------------------------
META_APP_ID="<your-meta-app-id>"
META_APP_SECRET="<your-meta-app-secret>"
META_API_VERSION="v26.0"
META_REDIRECT_URI="https://portal.yourdomain.com/api/whatsapp/callback"
META_WEBHOOK_VERIFY_TOKEN="<your-secret-webhook-verify-token>"

# ----------------------------------------------------
# 6. REDIS BROKER (Managed Redis or Docker)
# ----------------------------------------------------
REDIS_URL="redis://default:<password>@<redis-host>:6379"

# ----------------------------------------------------
# 7. BULLMQ WORKER SETTINGS
# ----------------------------------------------------
BULLMQ_CONCURRENCY=5
BULLMQ_RATE_LIMIT_MAX=10
BULLMQ_RATE_LIMIT_DURATION_MS=1000
BULLMQ_MAX_RETRIES=3
BULLMQ_BACKOFF_DELAY_MS=2000

# ----------------------------------------------------
# 8. OPTIONAL HEALTH MONITORING PROBE TOKEN
# ----------------------------------------------------
HEALTHCHECK_SECRET="<your-custom-health-token>"
```

---

## 3. Meta Developer Portal Live Cutover

1. **Webhook Configuration**:
   - Navigate to **Meta for Developers > Your App > WhatsApp > Configuration**.
   - Set **Callback URL**: `https://portal.yourdomain.com/api/whatsapp/webhook`.
   - Set **Verify Token**: Exactly matches `META_WEBHOOK_VERIFY_TOKEN`.
   - Click **Verify and Save**.
   - Under **Webhook fields**, subscribe to:
     - `messages`
     - `message_template_status_update`
     - `phone_number_quality_update`
     - `phone_number_name_update`
     - `business_capability_update`
     - `account_alerts`

2. **Facebook Login for Business (OAuth)**:
   - Navigate to **Facebook Login for Business > Settings**.
   - Add to **Valid OAuth Redirect URIs**:
     `https://portal.yourdomain.com/api/whatsapp/callback`.

3. **App Mode Switch**:
   - In the top header bar, toggle **App Mode** from **Development** to **Live**.

---

## 4. Deployment Recipes

### Recipe A: VPS (Ubuntu/Debian) with PM2

#### 1. Install Dependencies & Build Bundle
```bash
# Clone and enter directory
cd /var/www/whatsapp-portal

# Install dependencies (using Bun or Node)
bun install --frozen-lockfile

# Generate Next.js production build
bun run build
```

#### 2. Configure PM2 Ecosystem (`ecosystem.config.cjs`)
Create `ecosystem.config.cjs`:
```javascript
module.exports = {
  apps: [
    {
      name: "whatsapp-portal-web",
      script: "node_modules/next/dist/bin/next",
      args: "start -p 3000",
      instances: "max",
      exec_mode: "cluster",
      env: {
        NODE_ENV: "production",
      },
    },
    {
      name: "whatsapp-portal-worker",
      script: "bun",
      args: "run scripts/worker.ts",
      instances: 1, // BullMQ worker singleton process
      autorestart: true,
      restart_delay: 5000,
      env: {
        NODE_ENV: "production",
      },
    },
  ],
};
```

#### 3. Start Services
```bash
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

---

### Recipe B: Docker & Docker Compose

#### `docker-compose.yml`:
```yaml
version: "3.8"

services:
  redis:
    image: redis:7-alpine
    restart: always
    volumes:
      - redis_data:/data
    command: ["redis-server", "--appendonly", "yes"]

  web:
    build: .
    restart: always
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - REDIS_URL=redis://redis:6379
    env_file:
      - .env.production
    depends_on:
      - redis

  worker:
    build: .
    command: ["bun", "run", "scripts/worker.ts"]
    restart: always
    environment:
      - NODE_ENV=production
      - REDIS_URL=redis://redis:6379
    env_file:
      - .env.production
    depends_on:
      - redis

volumes:
  redis_data:
```

---

## 5. Pre-Flight Health Verification

Before pointing traffic to the new release, run a health probe:

```bash
curl -H "x-healthcheck-secret: <your-health-secret>" https://portal.yourdomain.com/api/admin/health
```

Expected HTTP 200 JSON Response:
```json
{
  "success": true,
  "status": "healthy",
  "telemetry": {
    "dbLatencyMs": 14,
    "uptimeSeconds": 3600
  },
  "services": {
    "database": {
      "status": "operational",
      "latencyMs": 14,
      "provider": "PostgreSQL / Supabase"
    },
    "redis": {
      "status": "operational",
      "connected": true
    },
    "webhookIngestion": {
      "status": "operational",
      "verifyTokenConfigured": true,
      "appSecretConfigured": true
    }
  }
}
```

---

## 6. Zero-Downtime Maintenance & Updates

When updating the application:
1. Pull new code and build production assets: `bun run build`.
2. Reload web instances with zero downtime: `pm2 reload whatsapp-portal-web`.
3. Restart the background queue worker: `pm2 restart whatsapp-portal-worker` (the worker traps SIGINT/SIGTERM and drains active jobs gracefully).
