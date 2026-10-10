# 02: Secure Open Graph Metadata Scraper & SSRF Protection API

**What to build:** An authenticated Next.js API route (`GET /api/utils/link-preview?url=...`) and utility module that fetches a destination webpage using Meta's `facebookexternalhit/1.1` User-Agent, parses Open Graph metadata (`og:title`, `og:description`, `og:image`, `og:site_name`, `og:url`, and favicon), blocks private/internal IP destinations (SSRF defense), limits execution time to 5 seconds, caps HTML buffer reading to 512 KB, and caches results for 24 hours.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

- [x] Create `lib/utils/link-preview.ts` containing URL extraction regex (`URL_REGEX`), `extractFirstUrl`, and SSRF IP/hostname validation logic (`isPrivateOrInternalHost`).
- [x] Implement `GET /api/utils/link-preview` route handler protected by user authentication.
- [x] Enforce SSRF defenses: reject loopback (`127.0.0.1`, `localhost`), private networks (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`), cloud metadata (`169.254.169.254`), and non-HTTP protocols.
- [x] Enforce timeout (5s) via `AbortController` and size cap (first 512 KB of HTML).
- [x] Parse `og:title`, `og:description`, `og:image`, `og:site_name`, and favicon.
- [x] Implement in-memory 24-hour cache for scraped results.
- [x] Add integration tests in `tests/api/link-preview-scraper.test.ts` covering valid OG extraction, SSRF blocking of private IPs, timeout handling, and cache hits.

