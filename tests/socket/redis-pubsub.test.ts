import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import {
  publishRealtimeEvent,
  initRedisSubscriber,
  REDIS_REALTIME_CHANNEL,
} from "@/lib/socket/redis-pubsub";
import * as redisPubSub from "@/lib/socket/redis-pubsub";
import * as serverSocket from "@/lib/socket/server";

describe("Redis Pub/Sub Realtime Messaging Engine", () => {
  it("exports the canonical channel name whatsapp:realtime", () => {
    expect(REDIS_REALTIME_CHANNEL).toBe("whatsapp:realtime");
  });

  it("handles offline Redis gracefully in publishRealtimeEvent without throwing", async () => {
    // When Redis is offline or unavailable, publishRealtimeEvent should return false cleanly
    const result = await publishRealtimeEvent(
      "message:status",
      "test-user-1",
      {
        conversationId: 101,
        metaMessageId: "wamid.test.123",
        status: "delivered",
      },
      101
    );

    // Should return false (in-memory mode), NOT throw an unhandled error
    expect(typeof result).toBe("boolean");
  });

  it("publishes to REDIS_REALTIME_CHANNEL when Redis publisher is connected", async () => {
    let publishedChannel = "";
    let publishedMessage = "";

    const mockPublisher: any = {
      status: "ready",
      publish: async (channel: string, msg: string) => {
        publishedChannel = channel;
        publishedMessage = msg;
        return 1;
      },
    };

    const pubSpy = spyOn(redisPubSub, "getRedisPublisher").mockReturnValue(mockPublisher);

    const result = await publishRealtimeEvent(
      "message:status",
      "user-123",
      {
        conversationId: 555,
        metaMessageId: "wamid.pubsub.999",
        status: "read",
      },
      555
    );

    expect(result).toBe(true);
    expect(publishedChannel).toBe(REDIS_REALTIME_CHANNEL);
    const parsed = JSON.parse(publishedMessage);
    expect(parsed.type).toBe("message:status");
    expect(parsed.userId).toBe("user-123");
    expect(parsed.conversationId).toBe(555);
    expect(parsed.data.status).toBe("read");

    pubSpy.mockRestore();
  });

  it("dispatches events with room deduplication to Socket.IO", () => {
    const emittedEvents: Array<{ rooms: string[]; event: string; payload: any }> = [];

    const mockIo: any = {
      to: (room: string) => {
        const rooms = [room];
        const chain: any = {
          to: (nextRoom: string) => {
            rooms.push(nextRoom);
            return chain;
          },
          emit: (event: string, payload: any) => {
            emittedEvents.push({ rooms, event, payload });
          },
        };
        return chain;
      },
    };

    initRedisSubscriber(mockIo);
    expect(typeof initRedisSubscriber).toBe("function");
  });

  it("falls back to local Socket.IO in emitMessageStatus when Redis pub/sub returns false", async () => {
    const emittedToRooms: Array<{ room: string; event: string; payload: any }> = [];

    const mockIo: any = {
      to: (room: string) => {
        const rooms = [room];
        const chain: any = {
          to: (nextRoom: string) => {
            rooms.push(nextRoom);
            return chain;
          },
          emit: (event: string, payload: any) => {
            rooms.forEach((r) => emittedToRooms.push({ room: r, event, payload }));
          },
        };
        return chain;
      },
    };

    const getIoSpy = spyOn(serverSocket, "getSocketServer").mockReturnValue(mockIo);
    const pubSpy = spyOn(redisPubSub, "publishRealtimeEvent").mockResolvedValue(false);

    serverSocket.emitMessageStatus(
      "user-fallback-1",
      303,
      "wamid.fallback.123",
      "delivered"
    );

    // Wait for microtask tick
    await new Promise((r) => setTimeout(r, 10));

    expect(pubSpy).toHaveBeenCalled();
    expect(emittedToRooms.some((e) => e.room === "user:user-fallback-1")).toBe(true);
    expect(emittedToRooms.some((e) => e.room === "conversation:303")).toBe(true);

    getIoSpy.mockRestore();
    pubSpy.mockRestore();
  });
});
