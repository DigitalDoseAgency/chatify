import { NextApiRequest } from "next";
import { NextApiResponseServerIo } from "@/lib/types/socket";
import { initSocketServer } from "@/lib/socket/server";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default function socketHandler(
  req: NextApiRequest,
  res: NextApiResponseServerIo
) {
  if (!res.socket.server.io) {
    console.log("[Socket.IO]: Initializing real-time Socket.IO server on Next.js HTTP server...");
    const io = initSocketServer(res.socket.server as any);
    res.socket.server.io = io;
  }

  // If this is an Engine.IO polling or upgrade request, delegate directly to Engine.IO
  const isEngineIoRequest =
    Boolean(req.query.transport) ||
    Boolean(req.query.EIO) ||
    (typeof req.url === "string" && req.url.includes("EIO="));

  if (isEngineIoRequest && res.socket.server.io) {
    (res.socket.server.io as any).engine.handleRequest(req, res);
    return;
  }

  // Initial initialization check ping
  res.status(200).json({ status: "Socket.IO server active" });
}
