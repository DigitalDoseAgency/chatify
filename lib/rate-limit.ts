/**
 * Production-ready in-memory sliding window rate limiter
 * Protects login, registration, and Meta WhatsApp Cloud API endpoints from brute force and abuse.
 */

interface RateLimitRecord {
  timestamps: number[];
  lastSeen: number;
}

const rateLimitStore = new Map<string, RateLimitRecord>();

// Clean up stale records periodically (every 10 minutes)
if (typeof setInterval !== "undefined") {
  setInterval(() => {
    const now = Date.now();
    for (const [key, record] of rateLimitStore.entries()) {
      // Evict records inactive for more than 30 minutes
      if (now - record.lastSeen > 30 * 60 * 1000) {
        rateLimitStore.delete(key);
      }
    }
  }, 10 * 60 * 1000);
}

export interface RateLimitOptions {
  limit: number; // Max requests allowed
  windowMs: number; // Time window in milliseconds
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  resetMs: number;
}

/**
 * Check and record a rate limit attempt for a given key
 */
export function checkRateLimit(
  key: string,
  options: RateLimitOptions = { limit: 10, windowMs: 60 * 1000 },
): RateLimitResult {
  const now = Date.now();
  let record = rateLimitStore.get(key);

  if (!record) {
    record = { timestamps: [], lastSeen: now };
    rateLimitStore.set(key, record);
  }

  record.lastSeen = now;

  // Remove timestamps outside the sliding window
  record.timestamps = record.timestamps.filter(
    (ts) => now - ts < options.windowMs,
  );

  if (record.timestamps.length >= options.limit) {
    const oldest = record.timestamps[0];
    const resetMs = Math.max(0, options.windowMs - (now - oldest));
    return {
      allowed: false,
      remaining: 0,
      resetMs,
    };
  }

  record.timestamps.push(now);

  return {
    allowed: true,
    remaining: options.limit - record.timestamps.length,
    resetMs: options.windowMs,
  };
}

/**
 * Reset / clear rate limit for a given key upon successful action (e.g. successful login)
 */
export function resetRateLimit(key: string): void {
  rateLimitStore.delete(key);
}

/**
 * Convenience helper for login brute-force defense:
 * Max 5 failed attempts within a 15-minute sliding window per identifier (IP / username).
 */
export function checkLoginRateLimit(identifier: string): RateLimitResult {
  return checkRateLimit(`login:${identifier.toLowerCase()}`, {
    limit: 5,
    windowMs: 15 * 60 * 1000, // 15 minutes
  });
}

/**
 * Reset login attempt count upon successful authentication
 */
export function resetLoginRateLimit(identifier: string): void {
  resetRateLimit(`login:${identifier.toLowerCase()}`);
}
