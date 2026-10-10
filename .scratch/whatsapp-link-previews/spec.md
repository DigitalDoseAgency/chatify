# Spec: WhatsApp Link Previews (Rich Open Graph Messaging)

Status: ready-for-agent

---

## Problem Statement

When support agents, marketing campaigns, or automated flows send messages containing website links to customers on WhatsApp, links currently appear as plain, unadorned text or without a consistent visual preview card. Conversely, when customers send links into the WhatsApp portal, agents see raw text strings without previews, requiring them to blindly click links to know what the customer is sharing.

From the user's perspective:
1. **Low Engagement & Click-Through on Outbound Links:** Customers hesitate to tap raw, unformatted URLs because they lack visual context, branding, and reassurance. In competitive marketing and customer service, rich preview cards (displaying a prominent image banner, page title, and summary) significantly boost customer confidence and conversion rates.
2. **Inconsistent Link Preview Behavior Across Channels:** Outbound text messages in some parts of the portal default `preview_url` to `false` or hardcode it without agent control. When agents want to send an invoice, product page, booking link, or knowledge base article, they cannot see or confirm whether a preview card will be generated.
3. **Lack of Agent Preview Control:** Agents drafting messages in the chat composer have no live feedback on how a link will look to the customer, and cannot choose to suppress the preview card when sending sensitive or tracking links where a card would be distracting.
4. **Asymmetrical Inbox Experience for Inbound Customer Links:** In official WhatsApp Web, links sent by customers display rich Open Graph cards. In the portal inbox, customer links appear as plain text strings, forcing agents to manually copy and open unfamiliar URLs without thumbnail or domain previews.
5. **Security & Phishing Vulnerability for Staff:** When customers paste shortened or obscured links, agents cannot preview the domain or page title safely from within the portal before deciding whether to open them.

---

## Solution

Implement an end-to-end **WhatsApp Link Previews** capability across the messaging engine, API endpoints, chat composer, and conversation bubbles, adhering strictly to Meta's WhatsApp Business Platform specifications:

1. **Intelligent Outbound Link Preview Configuration:**
   - Update the messaging domain dispatch layer to automatically detect URLs (`http://` or `https://`) in outgoing message text and set `preview_url: true` by default.
   - Allow callers (live agents, automated campaign dispatchers, AI agents) to optionally toggle `preview_url: false` when a plain text link is desired.
   - Restrict `preview_url` strictly to standard text messages, avoiding invalid payload structures in templates or media captions where Meta prohibits the parameter.

2. **Secure Server-Side Open Graph Scraper:**
   - Provide a dedicated, high-performance link metadata service that safely scrapes and extracts Open Graph tags (`og:title`, `og:description`, `og:image`, `og:site_name`, `og:url`, and favicon).
   - Implement strict Server-Side Request Forgery (SSRF) defenses: reject private IP ranges, local addresses, cloud metadata endpoints, and non-HTTP protocols.
   - Enforce strict size limits (only parse the first 512 KB of HTML) and request timeouts (maximum 5 seconds) to prevent Denial of Service attacks.
   - Cache scraped metadata in memory / Redis to avoid redundant network requests.

3. **Live Composer Link Detection & Preview Badge:**
   - In the inbox message composer, detect when an agent types or pastes an HTTP/HTTPS URL.
   - Render a live link preview chip with an image thumbnail, title, and domain badge above the text composer.
   - Provide a dismiss button (`✕`) so the agent can choose to send the link as plain text without a preview card.

4. **Rich Link Rendering in Chat Bubbles:**
   - Linkify all URLs in message text bubbles so agents and customers can click links directly.
   - Render a WhatsApp Web-styled Link Preview Card for the first URL in any text message (both outbound and inbound).
   - Display a responsive top banner image or side thumbnail, verified domain pill, page title, and truncated description.
   - Gracefully fall back to plain clickable links if a destination website lacks Open Graph tags, times out, or blocks web scrapers.

---

## User Stories

### Support Agent User Stories

1. As a support agent, I want URLs I type in the chat composer to automatically generate a rich preview card for the customer, so that my messages look professional and trustworthy.
2. As a support agent, I want to see a live preview of the link card directly in the message composer as soon as I paste a URL, so that I know exactly what the customer will see before hitting send.
3. As a support agent, I want an option to dismiss or toggle off the link preview in the composer, so that I can send clean text links without cards when necessary.
4. As a support agent, I want links sent by customers in the chat inbox to render with rich preview cards, so that I can immediately understand the context of what the customer is referencing.
5. As a support agent, I want all URLs in chat messages to be clickable links that open safely in a new browser tab, so that I don't have to highlight and copy URLs manually.
6. As a support agent, I want link preview cards to show the verified domain and favicon, so that I can quickly verify the authenticity of customer-provided links.
7. As a support agent, I want the portal to display a subtle loading indicator while link metadata is being fetched, so that the chat interface remains responsive without layout jumping.
8. As a support agent, I want the chat bubble to gracefully fall back to a plain clickable link if the target website fails to load or has no preview images, so that the message bubble never breaks or errors.

### WhatsApp Customer User Stories

9. As a WhatsApp customer, I want links sent by the business to display a rich card with a thumbnail image and summary, so that I know the link is legitimate and relevant before tapping it.
10. As a WhatsApp customer, I want tapping on a link preview card to open the intended webpage seamlessly in my mobile browser, so that I can quickly access products, invoices, or support documents.
11. As a WhatsApp customer, I want to see link previews even when the business is quoting my previous message, so that multi-topic conversations remain coherent.
12. As a WhatsApp customer, I want product catalog links (`wa.me/c/...`) sent by the business to display thumbnail catalog items, so that I can browse items without leaving WhatsApp.

### Marketing Manager & Campaign Operator User Stories

13. As a marketing manager, I want broadcast campaign messages that contain landing page URLs to automatically include link previews, so that our promotional campaigns achieve higher engagement and conversion rates.
14. As a campaign operator, I want link preview generation to operate within Meta's rate limits and guidelines, so that broadcast dispatches don't get throttled or rejected by Meta's Cloud API.
15. As a marketing manager, I want to be confident that campaign URLs with query parameters (e.g. UTM tracking tags) generate accurate previews without stripping attribution parameters.

### Platform Administrator & Security Operator User Stories

16. As a platform administrator, I want link preview scraping to be shielded by SSRF protections, so that malicious users cannot trigger internal network scanning or access cloud metadata services through the portal.
17. As a platform administrator, I want link metadata requests to be cached with a sensible time-to-live, so that scraping popular links does not degrade server performance or exhaust outbound bandwidth.
18. As a security operator, I want external link clicks to open with `rel="noopener noreferrer"`, so that the portal's window context and session information cannot be accessed by external sites.
19. As a platform administrator, I want clear system logging when Meta rejects link preview parameters, so that API issues can be investigated immediately.

### AI Assistant & Automated Flow User Stories

20. As an automated bot flow, I want links generated by my automation actions to deliver rich preview cards, so that automated self-service interactions feel as polished as human agent conversations.
21. As an AI support assistant, I want to include documentation and booking links with automatic preview cards, so that customers receive visually rich, actionable answers.

---

## Implementation Decisions

### 1. Messaging Domain Interface Enhancement
- Extend the text messaging dispatch interface to accept an optional `previewUrl` boolean parameter.
- The interface will automatically default `previewUrl` to `true` whenever an HTTP or HTTPS URL pattern is detected in the message body, unless explicitly overridden by the caller.
- When calling Meta's Cloud API `POST /{phone-number-id}/messages`, the `text` payload container will include `"preview_url": true` for qualifying text messages.
- For template messages, interactive messages, and media messages, `preview_url` will remain strictly excluded, respecting Meta's platform constraints.

### 2. Open Graph Metadata Extraction Architecture
- Implement a dedicated server-side metadata extraction service accessible via an authenticated internal endpoint.
- The service will accept a target URL, validate its format, and perform an HTTP GET request with the `facebookexternalhit/1.1` User-Agent header.
- **SSRF Defense Rules:**
  - Reject requests targeting `localhost`, `127.0.0.1`, `::1`.
  - Reject private IPv4 address blocks (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`).
  - Reject link-local and cloud metadata endpoints (`169.254.169.254`).
  - Reject non-HTTP/HTTPS protocols (`file:`, `ftp:`, `javascript:`, `data:`).
- **Resource Protection Rules:**
  - Enforce a 5-second fetch timeout with an abort controller.
  - Inspect the `Content-Type` header and reject non-HTML documents (`application/pdf`, `image/*`, `video/*`).
  - Stream and parse only the first 512 KB of HTML content to extract meta tags, aborting further download once headers are parsed.
- **Data Shape Returned:**
  ```typescript
  interface LinkPreviewMetadata {
    url: string;
    title: string | null;
    description: string | null;
    image: string | null;
    siteName: string | null;
    domain: string;
    favicon: string | null;
  }
  ```
- **Caching Strategy:**
  - Scraped results will be cached in an in-memory or Redis key-value store keyed by the normalized target URL, with a 24-hour time-to-live (TTL).

### 3. Live Composer Link Detection Interaction
- In the chat composer, introduce a lightweight URL detection regular expression that evaluates on text changes.
- When a valid URL is detected, the composer queries the metadata extraction service.
- If metadata is successfully retrieved, a dismissible preview chip appears immediately above the message input bar displaying the thumbnail image, title, and domain badge.
- If the agent clicks the dismiss button (`✕`), `previewUrl` is set to `false` for that specific message draft. If the agent deletes the URL, the preview chip resets automatically.
- When the message is submitted, the `previewUrl` flag is passed into the outbound send action.

### 4. Chat Bubble Presentation & Linkification
- In the conversation bubble component, parse message text strings with a URL regex pattern:
  - Text segments matching URLs are wrapped in styled, clickable anchor elements with `target="_blank"` and `rel="noopener noreferrer"`.
  - If a message contains at least one URL, the first URL is passed into a dedicated Link Preview Card component rendered directly below the message text.
- The Link Preview Card mirrors WhatsApp Web's native card design:
  - Top full-width image banner (or compact side thumbnail when aspect ratio is square).
  - Source domain badge with favicon icon.
  - Bold, single-line clamped title.
  - Muted, two-line clamped description snippet.
  - Entire card acts as a clickable target navigating to the external URL in a new tab.
- If the link metadata request fails or returns no displayable tags, the card component collapses silently, leaving the clean, clickable anchor tag in place.

---

## Testing Decisions

### What Makes a Good Test
- Tests must verify external behavior and system contracts, never internal implementation trivia or third-party library internals.
- Tests must verify that valid URLs trigger `preview_url: true` in outbound Meta payloads, and that malicious or private IP destinations are safely rejected by SSRF safeguards.
- Tests must verify that link parsing accurately identifies URLs within multi-line, formatted text strings without corrupting surrounding text.

### Modules Under Test
1. **Meta Messaging Service:**
   - Verify that outbound text messages with URLs include `preview_url: true`.
   - Verify that outbound text messages without URLs set `preview_url: false` or omit it.
   - Verify that callers can explicitly override `previewUrl: false` even when a URL is present.
   - Verify that non-text message types (templates, media, interactive) never output `preview_url`.
2. **Metadata Scraper & SSRF Guard:**
   - Verify that public URLs with valid Open Graph tags return structured metadata.
   - Verify that private IP ranges (`127.0.0.1`, `192.168.1.1`, `169.254.169.254`) and non-HTTP protocols are rejected with a 403/400 error.
   - Verify that responses with non-HTML content types are rejected without full buffer downloads.
   - Verify that cached URLs return immediate responses without re-executing network fetches.
3. **URL Linkification & Card Rendering:**
   - Verify that message bodies with multiple URLs correctly isolate the first URL for card generation.
   - Verify that URLs embedded inside punctuation or markdown formatting are parsed cleanly.

### Testing Seams
- **Seam 1 (Highest Seam - Outbound Message Dispatch):** The messaging service function (`sendWhatsAppTextMessage`) and its HTTP mock. This verifies the complete payload format sent to Meta's Graph API.
- **Seam 2 (Scraper & SSRF Seam):** The metadata extraction API endpoint (`/api/utils/link-preview`). This tests the full HTTP request pipeline, SSRF validation, HTML scraping, and cache retrieval.
- **Seam 3 (UI Link Parser Seam):** The pure URL regex extraction and linkification helper functions.

### Prior Art
- Existing test suites in the repository:
  - Meta API test: `tests/meta/typing-indicator.test.ts` (uses `bun:test` and `globalThis.fetch` mocking to verify Meta payload construction).
  - Inbox logic test: `tests/inbox/typing-throttle.test.ts` (verifies UI throttling behavior).

---

## Out of Scope

1. **Custom Open Graph Overrides:** Agents cannot manually edit or overwrite the scraped title or thumbnail image sent to WhatsApp. Meta generates the preview exclusively from the destination server's live Open Graph tags.
2. **Template Link Previews:** Generating link preview cards for pre-approved Meta message templates is prohibited by Meta Cloud API architecture and is out of scope.
3. **Video Stream Previews (Inline Playback):** In-app playback of YouTube or Vimeo videos within the custom portal bubble is out of scope; clicking video links navigates to the external platform.
4. **Link Shortening Service:** An internal URL shortening or redirect tracking proxy service is out of scope.

---

## Further Notes

- **Meta Crawler Compatibility:** Target websites must ensure their firewalls or CDN (Cloudflare, AWS CloudFront) do not block Meta's crawlers (`facebookexternalhit` and `meta-externalagent`).
- **Facebook Sharing Debugger:** If an updated website shows stale preview information in WhatsApp, administrators should use the official Facebook Sharing Debugger (`https://developers.facebook.com/tools/debug/`) to trigger a fresh scrape.
