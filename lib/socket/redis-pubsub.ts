import Redis, { type RedisOptions } from "ioredis";
import { type Server as SocketIOServer } from "socket.io";
import { getRedisConfig } from "@/bullmq/redis";

export const REDIS_REALTIME_CHANNEL = "whatsapp:realtime";

export type RealtimeEventType =
  | "message:new"
  | "message:status"
  | "message:reaction"
  | "conversation:updated"
  | "conversation:read"
  | "conversation:deleted"
  | "messages:deleted"
  | "conversation:referral"
  | "account:status"
  | "contact:created"
  | "contact:updated"
  | "contact:deleted"
  | "campaign:status"
  | "order:received"
  | "order:updated"
  | "agent:typing"
  | "billing:status_updated"
  | "billing_status_updated";


export interface RealtimeEventPayload {
  type: RealtimeEventType;
  userId: string;
  conversationId?: number;
  data: Record<string, unknown>;
  timestamp: number;
}

const globalForPubSub = globalThis as unknown as {
  redisPublisher?: Redis;
  redisSubscriber?: Redis;
  isSubscriberListening?: boolean;
  isRedisAvailable?: boolean;
  hasLoggedRedisWarning?: boolean;
  activeIo?: SocketIOServer;
};

function logRedisFallbackOnce(): void {
  if (!globalForPubSub.hasLoggedRedisWarning) {
    console.info("[Redis PubSub]: Redis unavailable; running in standalone in-memory mode.");
    globalForPubSub.hasLoggedRedisWarning = true;
  }
}

/**
 * Safe Redis options that prevent unhandled crashes and implement backoff
 */
function getSafeRedisOptions(): RedisOptions {
  const base = getRedisConfig();
  return {
    ...base,
    lazyConnect: true,
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
    enableOfflineQueue: false,
    connectTimeout: 1000,
    retryStrategy(times) {
      if (times > 5) {
        logRedisFallbackOnce();
        globalForPubSub.isRedisAvailable = false;
        return 5000;
      }
      return Math.min(times * 300, 2000);
    },
  };
}

/**
 * Get or initialize the Redis publisher client with non-blocking connection
 */
export function getRedisPublisher(): Redis | null {
  if (globalForPubSub.redisPublisher) {
    const pub = globalForPubSub.redisPublisher;
    if (pub.status === "wait") {
      pub.connect().catch(() => {
        globalForPubSub.isRedisAvailable = false;
      });
    }
    return pub;
  }

  const options = getSafeRedisOptions();
  const redisUrl = process.env.REDIS_URL;

  try {
    const publisher = redisUrl ? new Redis(redisUrl, options) : new Redis(options);

    publisher.on("error", (err) => {
      if (err.message.includes("ECONNREFUSED") || err.message.includes("Connection is closed")) {
        globalForPubSub.isRedisAvailable = false;
        logRedisFallbackOnce();
      }
    });

    publisher.on("ready", () => {
      globalForPubSub.isRedisAvailable = true;
      globalForPubSub.hasLoggedRedisWarning = false;
    });

    publisher.on("connect", () => {
      globalForPubSub.isRedisAvailable = true;
    });

    publisher.connect().catch(() => {
      globalForPubSub.isRedisAvailable = false;
      logRedisFallbackOnce();
    });

    globalForPubSub.redisPublisher = publisher;
    return publisher;
  } catch {
    globalForPubSub.isRedisAvailable = false;
    return null;
  }
}

/**
 * Publish a real-time event through Redis Pub/Sub if Redis is available.
 * Resolves silently in in-memory mode without throwing or blocking.
 */
export async function publishRealtimeEvent(
  type: RealtimeEventType,
  userId: string,
  data: Record<string, unknown>,
  conversationId?: number
): Promise<boolean> {
  const publisher = getRedisPublisher();
  if (!publisher || publisher.status !== "ready") {
    return false;
  }


  const eventPayload: RealtimeEventPayload = {
    type,
    userId,
    conversationId,
    data,
    timestamp: Date.now(),
  };

  try {
    const message = JSON.stringify(eventPayload);
    await publisher.publish(REDIS_REALTIME_CHANNEL, message);
    return true;
  } catch {
    globalForPubSub.isRedisAvailable = false;
    logRedisFallbackOnce();
    return false;
  }
}

/**
 * Initialize Redis subscriber to listen for cross-process events and re-emit via local Socket.IO server.
 * This bridges events published by BullMQ workers or separate Next.js process instances.
 */
export function initRedisSubscriber(io: SocketIOServer): void {
  globalForPubSub.activeIo = io;

  if (globalForPubSub.isSubscriberListening && globalForPubSub.redisSubscriber) {
    return;
  }

  const options = getSafeRedisOptions();
  const redisUrl = process.env.REDIS_URL;

  try {
    const subscriber =
      globalForPubSub.redisSubscriber ||
      (redisUrl ? new Redis(redisUrl, options) : new Redis(options));

    subscriber.on("error", (err) => {
      if (err.message.includes("ECONNREFUSED") || err.message.includes("Connection is closed")) {
        globalForPubSub.isRedisAvailable = false;
        logRedisFallbackOnce();
      }
    });

    const doSubscribe = () => {
      subscriber.subscribe(REDIS_REALTIME_CHANNEL, (err, count) => {
        if (err) {
          console.warn("[Redis PubSub] Subscription error:", err.message);
          return;
        }
        globalForPubSub.isSubscriberListening = true;
        globalForPubSub.isRedisAvailable = true;
        console.info(
          `[Redis PubSub]: Subscribed to "${REDIS_REALTIME_CHANNEL}" (${count} channels active).`
        );
      });
    };

    subscriber.on("ready", doSubscribe);
    subscriber.on("connect", () => {
      globalForPubSub.isRedisAvailable = true;
    });

    subscriber.on("message", (channel, messageStr) => {
      if (channel !== REDIS_REALTIME_CHANNEL) return;

      try {
        const event: RealtimeEventPayload = JSON.parse(messageStr);
        const { type, userId, conversationId, data } = event;
        const activeIo = globalForPubSub.activeIo || io;
        if (!activeIo) return;

        // Build target room set with deduplication: user room + conversation room
        let target = activeIo.to(`user:${userId}`);
        if (conversationId) {
          target = target.to(`conversation:${conversationId}`);
        }

        switch (type) {
          case "message:new": {
            target.emit("message:new", {
              ...data,
              ...(conversationId ? { conversationId } : {}),
            });
            break;
          }

          case "message:status": {
            target.emit("message:status", data);
            break;
          }

          case "conversation:updated": {
            activeIo.to(`user:${userId}`).emit("conversation:updated", data);
            break;
          }

          case "conversation:read": {
            activeIo.to(`user:${userId}`).emit("conversation:read", data);
            break;
          }

          case "conversation:deleted": {
            activeIo.to(`user:${userId}`).emit("conversation:deleted", data);
            break;
          }

          case "account:status": {
            activeIo.to(`user:${userId}`).emit("account:status", data);
            break;
          }

          case "message:reaction": {
            target.emit("message:reaction", data);
            break;
          }

          case "campaign:status": {
            activeIo.to(`user:${userId}`).emit("campaign:status", data);
            break;
          }

          case "contact:created": {
            activeIo.to(`user:${userId}`).emit("contact:created", data);
            break;
          }

          case "contact:updated": {
            activeIo.to(`user:${userId}`).emit("contact:updated", data);
            break;
          }

          case "contact:deleted": {
            activeIo.to(`user:${userId}`).emit("contact:deleted", data);
            break;
          }

          case "conversation:referral": {
            target.emit("conversation:referral", data);
            break;
          }

          case "agent:typing": {
            target.emit("agent:typing", data);
            break;
          }

          case "billing:status_updated":
          case "billing_status_updated": {
            activeIo.to(`user:${userId}`).emit("billing:status_updated", data);
            activeIo.to(`user:${userId}`).emit("billing_status_updated", data);
            break;
          }

          default:

            break;
        }
      } catch (parseErr) {
        console.error("[Redis PubSub] Error processing event message:", parseErr);
      }
    });

    if (subscriber.status === "wait") {
      subscriber.connect().catch(() => {
        globalForPubSub.isRedisAvailable = false;
        logRedisFallbackOnce();
      });
    }

    globalForPubSub.redisSubscriber = subscriber;
  } catch {
    globalForPubSub.isRedisAvailable = false;
  }
}

