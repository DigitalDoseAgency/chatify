import { describe, it, expect, mock, beforeEach } from "bun:test";
import fs from "fs";
import path from "path";
import { NextRequest } from "next/server";

// Mock auth
let mockCurrentUser: any = null;
mock.module("@/lib/auth", () => ({
  getCurrentUser: async () => mockCurrentUser,
  getEffectiveUserId: (user: any) => user?.tenantUserId || user?.id,
}));

import { POST as whatsappAdsSyncPost, GET as whatsappAdsSyncGet } from "@/app/api/whatsapp/ads/sync/route";
import { POST as adsSyncPost, GET as adsSyncGet } from "@/app/api/ads/sync/route";

describe("Ads Module: Sync Endpoints & Fallback Resilience", () => {
  beforeEach(() => {
    mockCurrentUser = null;
  });

  it("should have POST /api/whatsapp/ads/sync returning 401 when unauthenticated", async () => {
    const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/sync", {
      method: "POST",
    });
    const res = await whatsappAdsSyncPost(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it("should have GET /api/whatsapp/ads/sync returning 401 when unauthenticated", async () => {
    const req = new NextRequest("http://localhost:3000/api/whatsapp/ads/sync", {
      method: "GET",
    });
    const res = await whatsappAdsSyncGet(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it("should have POST /api/ads/sync returning 401 when unauthenticated", async () => {
    const req = new NextRequest("http://localhost:3000/api/ads/sync", {
      method: "POST",
    });
    const res = await adsSyncPost(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it("should have GET /api/ads/sync returning 401 when unauthenticated", async () => {
    const req = new NextRequest("http://localhost:3000/api/ads/sync", {
      method: "GET",
    });
    const res = await adsSyncGet(req);
    expect(res.status).toBe(401);
    const json = await res.json();
    expect(json.success).toBe(false);
  });

  it("should verify AdsDashboardClient contains defensive 404 fallback routing", () => {
    const filePath = path.join(process.cwd(), "components/ads/AdsDashboardClient.tsx");
    const content = fs.readFileSync(filePath, "utf-8");
    expect(content).toContain('fetch("/api/whatsapp/ads/sync"');
    expect(content).toContain('fetch("/api/ads/sync"');
    expect(content).toContain('fetch("/api/whatsapp/ads?sync=true"');
  });
});
