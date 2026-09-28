import { NextRequest, NextResponse } from "next/server";
import { client } from "@/lib/db";
import { testRedisConnection } from "@/bullmq/redis";
import { verifySessionToken } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  // 1. Authorization: Allow if valid x-healthcheck-secret header / query param matches, OR if user has admin session
  const healthSecret = (process.env.HEALTHCHECK_SECRET || "").trim();
  const providedHeaderSecret = req.headers.get("x-healthcheck-secret")?.trim();
  const providedQuerySecret = req.nextUrl?.searchParams?.get("token")?.trim();

  const isSecretAuthorized =
    Boolean(healthSecret) &&
    (providedHeaderSecret === healthSecret || providedQuerySecret === healthSecret);

  let isAdminAuthorized = false;
  if (!isSecretAuthorized) {
    const sessionCookie = req.cookies.get("portal_session")?.value;
    if (sessionCookie) {
      const session = verifySessionToken(sessionCookie);
      if (session?.role === "admin") {
        isAdminAuthorized = true;
      }
    }
  }

  if (!isSecretAuthorized && !isAdminAuthorized) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges or valid healthcheck secret required." },
      { status: 403 }
    );
  }

  // 2. Database Health & Latency Probe
  const startDb = Date.now();
  let dbStatus = "operational";
  let dbLatencyMs = 0;
  let dbError: string | null = null;

  try {
    await client`SELECT 1`;
    dbLatencyMs = Date.now() - startDb;
  } catch (err: unknown) {
    dbStatus = "unreachable";
    dbLatencyMs = Date.now() - startDb;
    dbError = err instanceof Error ? err.message : "Database connection query failed";
  }

  // 3. Redis / Queue Engine Live Probe
  const redisResult = await testRedisConnection();
  const redisStatus = redisResult.connected ? "operational" : "unreachable";

  // 4. Meta Webhook & API Configuration Verification
  const webhookTokenSet = Boolean(
    (process.env.META_WEBHOOK_VERIFY_TOKEN ||
      process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN ||
      process.env.WEBHOOK_VERIFY_TOKEN ||
      "").trim()
  );

  const appSecretSet = Boolean((process.env.META_APP_SECRET || "").trim());

  const webhookStatus =
    webhookTokenSet && appSecretSet
      ? "operational"
      : webhookTokenSet
      ? "missing_app_secret"
      : "unconfigured";

  // 5. Memory & Uptime Telemetry
  const memory = process.memoryUsage();
  const uptimeSeconds = Math.floor(process.uptime());

  const isHealthy = dbStatus === "operational";
  const httpStatus = isHealthy ? 200 : 503;

  return NextResponse.json(
    {
      success: isHealthy,
      timestamp: new Date().toISOString(),
      status: isHealthy ? "healthy" : "unhealthy",
      telemetry: {
        dbLatencyMs,
        uptimeSeconds,
        memory: {
          rssMb: Math.round(memory.rss / (1024 * 1024)),
          heapUsedMb: Math.round(memory.heapUsed / (1024 * 1024)),
          heapTotalMb: Math.round(memory.heapTotal / (1024 * 1024)),
        },
      },
      services: {
        database: {
          status: dbStatus,
          latencyMs: dbLatencyMs,
          provider: "PostgreSQL / Supabase",
          error: dbError,
        },
        redis: {
          status: redisStatus,
          connected: redisResult.connected,
          latencyMs: redisResult.latencyMs ?? null,
          error: redisResult.error ?? null,
          provider: process.env.REDIS_URL ? "Redis Cloud / Self-Hosted" : "Local / Unset",
        },
        webhookIngestion: {
          status: webhookStatus,
          verifyTokenConfigured: webhookTokenSet,
          appSecretConfigured: appSecretSet,
        },
        metaGraphApi: {
          status: "operational",
          version: process.env.META_API_VERSION || "v26.0",
          endpoint: "https://graph.facebook.com",
        },
      },
    },
    { status: httpStatus }
  );
}
