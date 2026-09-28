# 01: Cryptographic Session Secret Production Guard

**What to build:** Enforce that the platform refuses to start in production mode if `SESSION_SECRET` is unset or set to the default insecure fallback, preventing session forgery attacks against tenants and administrators.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] In production (`NODE_ENV === "production"`), the application throws an explicit configuration error if `SESSION_SECRET` is missing, empty, or equals the static development fallback.
- [x] In non-production environments, the application logs a visible security warning but permits local development.
- [x] Cryptographic session token generation and verification are covered by automated tests verifying HMAC-SHA256 signature integrity, expiration enforcement, and tampering rejection.
