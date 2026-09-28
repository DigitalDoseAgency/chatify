import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: [
    "condone-cake-colonial.ngrok-free.dev",
    "header-primal-turret.ngrok-free.dev",
    "digitaldose.in",
  ],
  serverExternalPackages: [
    "fluent-ffmpeg",
    "ffmpeg-static",
    "ioredis",
    "bullmq",
  ],
};

export default nextConfig;
