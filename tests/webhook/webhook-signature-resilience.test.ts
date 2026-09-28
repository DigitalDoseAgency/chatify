import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import crypto from "node:crypto";
import { verifyMetaWebhookSignature } from "@/lib/meta/whatsapp-messaging";
import { POST } from "@/app/api/whatsapp/webhook/route";
import { NextRequest } from "next/server";

describe("Webhook Signature Security & Resilience (Ticket 01)", () => {
  const testSecret = "my_super_secret_app_key_12345";
  const rawBody = JSON.stringify({
    object: "whatsapp_business_account",
    entry: [],
  });

  function generateSignature(body: string, secret: string) {
    const cleanSecret = secret.trim().replace(/^["']|["']$/g, "");
    const hmac = crypto.createHmac("sha256", cleanSecret);
    return `sha256=${hmac.update(body).digest("hex")}`;
  }

  describe("verifyMetaWebhookSignature Unit Tests", () => {
    it("verifies authentic signature with clean secret", () => {
      const sig = generateSignature(rawBody, testSecret);
      const result = verifyMetaWebhookSignature(rawBody, sig, testSecret);
      expect(result).toBe(true);
    });

    it("verifies authentic signature when appSecret has double quotes", () => {
      const quotedSecret = `"${testSecret}"`;
      const sig = generateSignature(rawBody, testSecret);
      const result = verifyMetaWebhookSignature(rawBody, sig, quotedSecret);
      expect(result).toBe(true);
    });

    it("verifies authentic signature when appSecret has single quotes", () => {
      const quotedSecret = `'${testSecret}'`;
      const sig = generateSignature(rawBody, testSecret);
      const result = verifyMetaWebhookSignature(rawBody, sig, quotedSecret);
      expect(result).toBe(true);
    });

    it("verifies authentic signature when appSecret has leading/trailing whitespace", () => {
      const paddedSecret = `   ${testSecret}   `;
      const sig = generateSignature(rawBody, testSecret);
      const result = verifyMetaWebhookSignature(rawBody, sig, paddedSecret);
      expect(result).toBe(true);
    });

    it("rejects tampered or forged signatures", () => {
      const forgedSig = "sha256=deadbeefcafebabe0123456789abcdef0123456789abcdef0123456789abcdef";
      const result = verifyMetaWebhookSignature(rawBody, forgedSig, testSecret);
      expect(result).toBe(false);
    });

    it("rejects malformed signature headers without sha256= prefix", () => {
      const rawHex = crypto.createHmac("sha256", testSecret).update(rawBody).digest("hex");
      expect(verifyMetaWebhookSignature(rawBody, rawHex, testSecret)).toBe(false);
      expect(verifyMetaWebhookSignature(rawBody, "invalid", testSecret)).toBe(false);
      expect(verifyMetaWebhookSignature(rawBody, null, testSecret)).toBe(false);
    });

    it("returns false in production when secret is missing", () => {
      const originalEnv = process.env.NODE_ENV;
      try {
        process.env.NODE_ENV = "production";
        const sig = generateSignature(rawBody, testSecret);
        expect(verifyMetaWebhookSignature(rawBody, sig, "")).toBe(false);
      } finally {
        process.env.NODE_ENV = originalEnv;
      }
    });
  });

  describe("POST /api/whatsapp/webhook Route Signature Verification", () => {
    const originalEnv = process.env.NODE_ENV;
    const originalSecret = process.env.META_APP_SECRET;

    afterEach(() => {
      process.env.NODE_ENV = originalEnv;
      process.env.META_APP_SECRET = originalSecret;
    });

    it("returns 401 when signature is invalid in production mode", async () => {
      process.env.NODE_ENV = "production";
      process.env.META_APP_SECRET = testSecret;

      const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-hub-signature-256": "sha256=invalidhexsignature",
        },
        body: rawBody,
      });

      const res = await POST(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error).toBe("Invalid signature");
    });

    it("returns 401 when signature header is missing in production mode with secret configured", async () => {
      process.env.NODE_ENV = "production";
      process.env.META_APP_SECRET = testSecret;

      const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
        },
        body: rawBody,
      });

      const res = await POST(req);
      expect(res.status).toBe(401);
      const data = await res.json();
      expect(data.error).toBe("Missing signature");
    });

    it("accepts valid signature even when META_APP_SECRET contains surrounding quotes in production", async () => {
      process.env.NODE_ENV = "production";
      process.env.META_APP_SECRET = `"${testSecret}"`;

      const validSig = generateSignature(rawBody, testSecret);
      const req = new NextRequest("http://localhost:3000/api/whatsapp/webhook", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-hub-signature-256": validSig,
        },
        body: rawBody,
      });

      const res = await POST(req);
      expect(res.status).toBe(200);
      const data = await res.json();
      expect(data.received).toBe(true);
    });
  });
});
