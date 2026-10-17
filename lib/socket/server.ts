import { Server as NetServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { initRedisSubscriber, publishRealtimeEvent } from "./redis-pubsub";

const globalForIo = globalThis as unknown as {
  __io?: SocketIOServer;
};

/**
 * Initialize or retrieve the singleton Socket.IO server instance.
 * Attaches directly to the Next.js HTTP server and initializes the Redis Pub/Sub subscriber.
 */
export function initSocketServer(httpServer: NetServer): SocketIOServer {
  if (globalForIo.__io) {
    return globalForIo.__io;
  }

  const io = new SocketIOServer(httpServer, {
    path: "/api/socket/io",
    addTrailingSlash: false,
    cors: {
      origin: "*",
      methods: ["GET", "POST"],
    },
    transports: ["polling"],
    allowUpgrades: false,
  });

  io.on("connection", (socket) => {
    // 1. Join User room for workspace-wide broadcasts
    const userId = socket.handshake.query.userId as string | undefined;
    if (userId) {
      socket.join(`user:${userId}`);
    }

    // 2. Room management handlers
    socket.on("join:conversation", (conversationId: string | number) => {
      if (conversationId) {
        socket.join(`conversation:${conversationId}`);
      }
    });

    socket.on("leave:conversation", (conversationId: string | number) => {
      if (conversationId) {
        socket.leave(`conversation:${conversationId}`);
      }
    });

    socket.on("join:user", (targetUserId: string) => {
      if (targetUserId) {
        socket.join(`user:${targetUserId}`);
      }
    });

    socket.on("disconnect", () => {
      // Disconnected cleanly
    });
  });

  // Start Redis Pub/Sub subscriber if Redis is available
  try {
    initRedisSubscriber(io);
  } catch (err) {
    console.warn("[Socket.IO] Redis Pub/Sub subscriber init warning:", err);
  }

  globalForIo.__io = io;
  return io;
}

/**
 * Retrieve the active Socket.IO server instance if initialized in current runtime
 */
export function getSocketServer(): SocketIOServer | undefined {
  return globalForIo.__io;
}

/**
 * Generic event emission helper with room targeting
 */
export function emitSocketEvent(room: string, event: string, payload: unknown): boolean {
  const io = getSocketServer();
  if (!io) {
    return false;
  }
  io.to(room).emit(event, payload);
  return true;
}

/**
 * Broadcast a new inbound or outbound message across processes via Redis Pub/Sub
 */
export function emitNewMessage(
  userId: string,
  conversationId: number,
  message: Record<string, unknown>
): void {
  const payload = {
    ...message,
    conversationId,
  };

  // 1. Publish via Redis Pub/Sub for cross-process delivery
  publishRealtimeEvent("message:new", userId, payload, conversationId)
    .then((published) => {
      if (!published) {
        // 2. Local process fallback when Redis is offline
        const io = getSocketServer();
        if (!io) return;
        let target = io.to(`user:${userId}`);
        if (conversationId) target = target.to(`conversation:${conversationId}`);
        target.emit("message:new", payload);
      }
    })
    .catch((err) => {
      console.warn("[emitNewMessage PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      let target = io.to(`user:${userId}`);
      if (conversationId) target = target.to(`conversation:${conversationId}`);
      target.emit("message:new", payload);
    });
}

/**
 * Broadcast message status update (sent, delivered, read, failed) across processes
 */
export function emitMessageStatus(
  userId: string,
  conversationId: number,
  metaMessageId: string,
  status: string,
  errorCode?: string,
  errorMessage?: string
): void {
  const payload = {
    conversationId,
    metaMessageId,
    status,
    errorCode,
    errorMessage,
  };

  // 1. Publish via Redis Pub/Sub
  publishRealtimeEvent("message:status", userId, payload, conversationId)
    .then((published) => {
      if (!published) {
        // 2. Local process fallback
        const io = getSocketServer();
        if (!io) return;
        let target = io.to(`user:${userId}`);
        if (conversationId) target = target.to(`conversation:${conversationId}`);
        target.emit("message:status", payload);
      }
    })
    .catch((err) => {
      console.warn("[emitMessageStatus PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      let target = io.to(`user:${userId}`);
      if (conversationId) target = target.to(`conversation:${conversationId}`);
      target.emit("message:status", payload);
    });
}

/**
 * Broadcast conversation list update (last message, unread count change)
 */
export function emitConversationUpdated(
  userId: string,
  conversation: Record<string, unknown>
): void {
  // 1. Publish via Redis Pub/Sub
  publishRealtimeEvent("conversation:updated", userId, conversation)
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        io.to(`user:${userId}`).emit("conversation:updated", conversation);
      }
    })
    .catch((err) => {
      console.warn("[emitConversationUpdated PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      io.to(`user:${userId}`).emit("conversation:updated", conversation);
    });
}

/**
 * Broadcast conversation read event
 */
export function emitConversationRead(userId: string, conversationId: number): void {
  // 1. Publish via Redis Pub/Sub
  publishRealtimeEvent("conversation:read", userId, { conversationId }, conversationId)
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        io.to(`user:${userId}`).emit("conversation:read", { conversationId });
      }
    })
    .catch((err) => {
      console.warn("[emitConversationRead PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      io.to(`user:${userId}`).emit("conversation:read", { conversationId });
    });
}

/**
 * Broadcast conversation deleted event across processes
 */
export function emitConversationDeleted(userId: string, conversationId: number): void {
  // 1. Publish via Redis Pub/Sub
  publishRealtimeEvent("conversation:deleted", userId, { conversationId }, conversationId)
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        io.to(`user:${userId}`).emit("conversation:deleted", { conversationId });
      }
    })
    .catch((err) => {
      console.warn("[emitConversationDeleted PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      io.to(`user:${userId}`).emit("conversation:deleted", { conversationId });
    });
}

/**
 * Broadcast messages deleted event across processes
 */
export function emitMessagesDeleted(
  userId: string,
  conversationId: number,
  messageIds: string[]
): void {
  const payload = { conversationId, messageIds };
  publishRealtimeEvent("messages:deleted", userId, payload, conversationId)
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        let target = io.to(`user:${userId}`);
        if (conversationId) target = target.to(`conversation:${conversationId}`);
        target.emit("messages:deleted", payload);
      }
    })
    .catch((err) => {
      console.warn("[emitMessagesDeleted PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      let target = io.to(`user:${userId}`);
      if (conversationId) target = target.to(`conversation:${conversationId}`);
      target.emit("messages:deleted", payload);
    });
}

/**
 * Broadcast agent typing presence across processes
 */
export function emitAgentTyping(
  userId: string,
  conversationId: number,
  agentName: string
): void {
  const payload = {
    conversationId,
    agentName,
    timestamp: Date.now(),
  };

  // 1. Publish via Redis Pub/Sub
  publishRealtimeEvent("agent:typing", userId, payload, conversationId)
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        let target = io.to(`user:${userId}`);
        if (conversationId) target = target.to(`conversation:${conversationId}`);
        target.emit("agent:typing", payload);
      }
    })
    .catch((err) => {
      console.warn("[emitAgentTyping PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      let target = io.to(`user:${userId}`);
      if (conversationId) target = target.to(`conversation:${conversationId}`);
      target.emit("agent:typing", payload);
    });
}


/**
 * Broadcast contact created event across processes
 */
export function emitContactCreated(
  userId: string,
  contact: Record<string, unknown>
): void {
  publishRealtimeEvent("contact:created", userId, contact)
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        io.to(`user:${userId}`).emit("contact:created", contact);
      }
    })
    .catch((err) => {
      console.warn("[emitContactCreated PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      io.to(`user:${userId}`).emit("contact:created", contact);
    });
}

/**
 * Broadcast contact updated event across processes
 */
export function emitContactUpdated(
  userId: string,
  contact: Record<string, unknown>
): void {
  publishRealtimeEvent("contact:updated", userId, contact)
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        io.to(`user:${userId}`).emit("contact:updated", contact);
      }
    })
    .catch((err) => {
      console.warn("[emitContactUpdated PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      io.to(`user:${userId}`).emit("contact:updated", contact);
    });
}

/**
 * Broadcast contact deleted event across processes
 */
export function emitContactDeleted(
  userId: string,
  contactId: string
): void {
  publishRealtimeEvent("contact:deleted", userId, { id: contactId })
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        io.to(`user:${userId}`).emit("contact:deleted", { id: contactId });
      }
    })
    .catch((err) => {
      console.warn("[emitContactDeleted PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      io.to(`user:${userId}`).emit("contact:deleted", { id: contactId });
    });
}

/**
 * Broadcast order received event across processes
 */
export function emitOrderReceived(
  userId: string,
  order: Record<string, unknown>
): void {
  publishRealtimeEvent("order:received", userId, order)
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        io.to(`user:${userId}`).emit("order:received", order);
      }
    })
    .catch((err) => {
      console.warn("[emitOrderReceived PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      io.to(`user:${userId}`).emit("order:received", order);
    });
}

/**
 * Broadcast order updated event across processes
 */
export function emitOrderUpdated(
  userId: string,
  order: Record<string, unknown>
): void {
  publishRealtimeEvent("order:updated", userId, order)
    .then((published) => {
      if (!published) {
        const io = getSocketServer();
        if (!io) return;
        io.to(`user:${userId}`).emit("order:updated", order);
      }
    })
    .catch((err) => {
      console.warn("[emitOrderUpdated PubSub Warning]:", err);
      const io = getSocketServer();
      if (!io) return;
      io.to(`user:${userId}`).emit("order:updated", order);
    });
}


