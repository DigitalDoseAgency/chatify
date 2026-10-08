# 01: Resilient Webhook Security and Signature Sanitization

**What to build:** Inbound webhook requests from Meta Cloud API are reliably cryptographically verified using HMAC-SHA256, even if environment variables contain surrounding single/double quotes or leading/trailing whitespace. Development environments cleanly allow requests while alerting if secrets are missing, and production environments reliably accept authentic Meta payloads without false 401 rejections.

**Blocked by:** None (can start immediately)

**Status:** resolved

- [x] Inbound webhook requests signed with `X-Hub-Signature-256` are verified against the raw request body using constant-time HMAC-SHA256 comparison.
- [x] Surrounding quotes (`"` or `'`) and extraneous whitespace in `META_APP_SECRET` are automatically stripped before computing digests.
- [x] When valid Meta signatures are present, requests pass verification seamlessly in both development and production modes.
- [x] Invalid or tampered signatures are rejected with HTTP 401 in production mode while logging security warnings.
- [x] Missing secrets in development mode log a visible configuration warning without crashing or throwing unhandled exceptions.
- [x] Automated test suite verifies signature handling with clean secrets, quoted secrets, whitespace-padded secrets, and forged signatures.
