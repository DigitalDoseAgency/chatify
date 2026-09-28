import { describe, it, expect, beforeEach, afterEach } from "bun:test";
import { getSupabaseUrl, getSupabaseAnonKey } from "@/lib/supabase/keys";

describe("Ticket 02: Supabase Environment Key Normalization", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
  });

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  describe("getSupabaseUrl()", () => {
    it("returns NEXT_PUBLIC_SUPABASE_URL if configured", () => {
      process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example-project.supabase.co";
      expect(getSupabaseUrl()).toBe("https://example-project.supabase.co");
    });

    it("falls back to SUPABASE_URL if NEXT_PUBLIC is missing", () => {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      process.env.SUPABASE_URL = "https://fallback-project.supabase.co";
      expect(getSupabaseUrl()).toBe("https://fallback-project.supabase.co");
    });

    it("returns empty string if neither is configured", () => {
      delete process.env.NEXT_PUBLIC_SUPABASE_URL;
      delete process.env.SUPABASE_URL;
      expect(getSupabaseUrl()).toBe("");
    });
  });

  describe("getSupabaseAnonKey()", () => {
    it("returns NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY when available", () => {
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "pk_test_publishable_123";
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      delete process.env.SUPABASE_ANON_KEY;
      expect(getSupabaseAnonKey()).toBe("pk_test_publishable_123");
    });

    it("falls back to NEXT_PUBLIC_SUPABASE_ANON_KEY when publishable key is missing", () => {
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon_key_test_456";
      delete process.env.SUPABASE_ANON_KEY;
      expect(getSupabaseAnonKey()).toBe("anon_key_test_456");
    });

    it("falls back to SUPABASE_ANON_KEY when NEXT_PUBLIC keys are missing", () => {
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      process.env.SUPABASE_ANON_KEY = "server_anon_key_789";
      expect(getSupabaseAnonKey()).toBe("server_anon_key_789");
    });

    it("prioritizes publishable key over anon key if both exist", () => {
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "pk_priority_key";
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon_secondary_key";
      expect(getSupabaseAnonKey()).toBe("pk_priority_key");
    });

    it("returns empty string when no keys are configured", () => {
      delete process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
      delete process.env.SUPABASE_ANON_KEY;
      expect(getSupabaseAnonKey()).toBe("");
    });
  });
});
