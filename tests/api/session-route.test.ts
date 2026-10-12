import { describe, it, expect, mock, beforeEach } from "bun:test";
import { NextRequest } from "next/server";
import { createSessionToken } from "@/lib/session";
import { type SessionUser } from "@/lib/auth";

const mockUser: SessionUser = {
  id: "user_test_456",
  username: "routeuser",
  email: "route@example.com",
  role: "business",
};

let mockCookiesStore: Map<string, any> = new Map();

mock.module("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => mockCookiesStore.get(name),
    set: (options: any) => mockCookiesStore.set(options.name, options),
    delete: (name: string) => mockCookiesStore.delete(name),
    getAll: () => Array.from(mockCookiesStore.values()),
  }),
  headers: async () => new Headers(),
}));

import { GET, POST, DELETE } from "@/app/api/auth/session/route";

describe("Session Route Handler (/api/auth/session)", () => {
  beforeEach(() => {
    mockCookiesStore.clear();
  });

  it("GET: should return unauthenticated when no cookie is present", async () => {
    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.authenticated).toBe(false);
    expect(data.expired).toBe(false);
  });

  it("GET: should return authenticated status and remaining time for active session", async () => {
    const token = createSessionToken(mockUser);
    mockCookiesStore.set("portal_session", { name: "portal_session", value: token });

    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.authenticated).toBe(true);
    expect(data.user.id).toBe(mockUser.id);
    expect(data.expiresIn).toBeGreaterThan(0);
    expect(data.expiresIn).toBeLessThanOrEqual(1800);
  });

  it("GET: should return 401 expired when token has expired past 30 minutes of inactivity", async () => {
    const expiredToken = createSessionToken(mockUser, -5);
    mockCookiesStore.set("portal_session", { name: "portal_session", value: expiredToken });

    const res = await GET();
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.authenticated).toBe(false);
    expect(data.expired).toBe(true);
    expect(data.message).toBe("Session expired. Please login again.");
  });

  it("POST: should refresh and slide expiration by another 30 minutes for active user", async () => {
    const token = createSessionToken(mockUser);
    mockCookiesStore.set("portal_session", { name: "portal_session", value: token });

    const req = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.authenticated).toBe(true);
    expect(data.expiresIn).toBe(1800);
  });

  it("POST: should return 401 when attempting to refresh an expired session", async () => {
    const expiredToken = createSessionToken(mockUser, -5);
    mockCookiesStore.set("portal_session", { name: "portal_session", value: expiredToken });

    const req = new NextRequest("http://localhost:3000/api/auth/session", {
      method: "POST",
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(401);
    expect(data.success).toBe(false);
    expect(data.expired).toBe(true);
    expect(data.message).toBe("Session expired. Please login again.");
  });

  it("DELETE: should clear cookies and log out", async () => {
    const token = createSessionToken(mockUser);
    mockCookiesStore.set("portal_session", { name: "portal_session", value: token });

    const res = await DELETE();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.success).toBe(true);
    expect(data.message).toBe("Logged out successfully.");
  });
});
