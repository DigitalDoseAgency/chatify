import { io, Socket } from "socket.io-client";

let socketInstance: Socket | null = null;
let initPromise: Promise<Socket> | null = null;

export async function ensureSocketServerInitialized(): Promise<void> {
  try {
    await fetch("/api/socket/io?EIO=4&transport=polling");
  } catch (err) {
    console.warn("[Socket Client]: Initial server ping failed:", err);
  }
}

export interface GetSocketOptions {
  userId?: string;
  forceNew?: boolean;
}

/**
 * Get or create the client-side Socket.IO connection
 */
export async function getSocketClient(options: GetSocketOptions = {}): Promise<Socket> {
  const { userId, forceNew = false } = options;

  if (socketInstance && !forceNew) {
    // If user changed and socket is connected, join user room
    if (userId && socketInstance.connected) {
      socketInstance.emit("join:user", userId);
    }
    return socketInstance;
  }

  if (initPromise && !forceNew) {
    return initPromise;
  }

  initPromise = (async () => {
    // 1. Ensure Next.js endpoint has booted the socket server
    await ensureSocketServerInitialized();

    // 2. Initialize client connection using robust HTTP long-polling.
    // In Next.js dev server and standard environments, raw WebSocket upgrades conflict with
    // Next.js's internal HMR upgrade handler and lead to 'transport close' (code 1006).
    // HTTP Long-Polling provides reliable, instantaneous real-time delivery without drops.
    const socket = io({
      path: "/api/socket/io",
      addTrailingSlash: false,
      query: userId ? { userId } : {},
      transports: ["polling"],
      upgrade: false,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      timeout: 20000,
    });

    socket.on("connect", () => {
      if (userId) {
        socket.emit("join:user", userId);
      }
    });

    // On reconnect attempt, re-ping /api/socket/io to ensure Next.js server keeps Socket.IO alive
    socket.io.on("reconnect_attempt", () => {
      ensureSocketServerInitialized().catch(() => {});
    });

    socketInstance = socket;
    return socketInstance;
  })();

  return initPromise;
}

/**
 * Disconnect and cleanup client socket instance
 */
export function disconnectSocketClient(): void {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    initPromise = null;
  }
}

