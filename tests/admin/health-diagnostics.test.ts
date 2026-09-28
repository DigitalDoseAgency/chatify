import { describe, it, expect } from "bun:test";
import { GET } from "@/app/api/admin/health/route";
import { NextRequest } from "next/server";

describe("Ticket 04: Pre-Flight Production Health and Infrastructure Diagnostics", () => {
  it("rejects unauthenticated requests without admin session or health token", async () => {
    const req = new NextRequest("http://localhost:3000/api/admin/health");
    const res = await GET(req);

    expect(res.status).toBe(403);
    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error).toContain("Unauthorized");
  });

  it("permits requests with valid x-healthcheck-secret header when configured", async () => {
    const originalSecret = process.env.HEALTHCHECK_SECRET;
    try {
      process.env.HEALTHCHECK_SECRET = "test-health-token-xyz123";

      const req = new NextRequest("http://localhost:3000/api/admin/health", {
        headers: {
          "x-healthcheck-secret": "test-health-token-xyz123",
        },
      });

      const res = await GET(req);
      // Status will be 200 or 503 depending on live DB, but NOT 403 Forbidden!
      expect([200, 503]).toContain(res.status);

      const body = await res.json();
      expect(body).toHaveProperty("services");
      expect(body.services).toHaveProperty("database");
      expect(body.services).toHaveProperty("redis");
      expect(body.services).toHaveProperty("webhookIngestion");
      expect(body.services.database).toHaveProperty("latencyMs");
    } finally {
      process.env.HEALTHCHECK_SECRET = originalSecret;
    }
  });

  it("accurately reports Meta configuration status", async () => {
    const originalToken = process.env.META_WEBHOOK_VERIFY_TOKEN;
    const originalSecret = process.env.META_APP_SECRET;
    const originalHealthSecret = process.env.HEALTHCHECK_SECRET;

    try {
      process.env.HEALTHCHECK_SECRET = "test-token";
      process.env.META_WEBHOOK_VERIFY_TOKEN = "verify_token_123";
      process.env.META_APP_SECRET = "app_secret_456";

      const req = new NextRequest("http://localhost:3000/api/admin/health", {
        headers: { "x-healthcheck-secret": "test-token" },
      });

      const res = await GET(req);
      const body = await res.json();

      expect(body.services.webhookIngestion.verifyTokenConfigured).toBe(true);
      expect(body.services.webhookIngestion.appSecretConfigured).toBe(true);
      expect(body.services.webhookIngestion.status).toBe("operational");
    } finally {
      process.env.META_WEBHOOK_VERIFY_TOKEN = originalToken;
      process.env.META_APP_SECRET = originalSecret;
      process.env.HEALTHCHECK_SECRET = originalHealthSecret;
    }
  });
});
