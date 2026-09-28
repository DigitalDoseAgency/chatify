import Redis, { type RedisOptions } from "ioredis";

/**
 * Centralized Redis connection configuration for BullMQ and worker services.
 * Implements connection pooling, exponential retry strategy, and Next.js HMR protection.
 */

const globalForRedis = globalThis as unknown as {
  redisClient: Redis | undefined;
};

/**
 * Resolves Redis connection options from environment variables.
 * Prioritizes REDIS_URL, falling back to individual host/port/password params.
 */
export function getRedisConfig(): RedisOptions {
  const redisUrl = process.env.REDIS_URL;

  const baseOptions: RedisOptions = {
    // BullMQ requires maxRetriesPerRequest to be null
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    lazyConnect: true,
    connectTimeout: 10000,
    retryStrategy(times) {
      const delay = Math.min(times * 200, 3000);
      return delay;
    },
    reconnectOnError(err) {
      const targetErrors = ["READONLY", "ETIMEDOUT", "ECONNRESET"];
      return targetErrors.some((target) => err.message.includes(target));
    },
  };

  if (redisUrl) {
    return {
      ...baseOptions,
      // Parse custom tls if specified in rediss://
      tls: redisUrl.startsWith("rediss://") ? { rejectUnauthorized: false } : undefined,
    };
  }

  const host = process.env.REDIS_HOST || "127.0.0.1";
  const port = parseInt(process.env.REDIS_PORT || "6379", 10);
  const password = process.env.REDIS_PASSWORD || undefined;
  const useTls = process.env.REDIS_TLS === "true";

  return {
    ...baseOptions,
    host,
    port,
    password,
    tls: useTls ? { rejectUnauthorized: false } : undefined,
  };
}

/**
 * Create a new standalone Redis connection instance
 */
export function createRedisClient(): Redis {
  const redisUrl = process.env.REDIS_URL;
  const config = getRedisConfig();

  const client = redisUrl ? new Redis(redisUrl, config) : new Redis(config);

  client.on("error", (err) => {
    // Avoid spamming stderr on transient reconnection attempts
    console.error("[BullMQ Redis Connection Error]:", err.message);
  });

  return client;
}

/**
 * Shared singleton Redis connection (used by Queue producers and general telemetry)
 */
export const redisConnection: Redis =
  globalForRedis.redisClient ?? createRedisClient();

if (process.env.NODE_ENV !== "production") {
  globalForRedis.redisClient = redisConnection;
}

/**
 * Utility to test Redis connectivity and ping the server
 */
export async function testRedisConnection(): Promise<{
  connected: boolean;
  latencyMs?: number;
  error?: string;
}> {
  const start = Date.now();
  try {
    const client = createRedisClient();
    await client.connect();
    const pong = await client.ping();
    await client.quit();
    const latencyMs = Date.now() - start;
    return {
      connected: pong === "PONG",
      latencyMs,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Unknown Redis error";
    return {
      connected: false,
      error: errorMsg,
    };
  }
}
