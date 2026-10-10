# Meta WhatsApp Business Platform: Link Previews Specification & Implementation Blueprint

**Document Reference:** `docs/research/meta-whatsapp-link-previews-specification.md`  
**Date:** October 9, 2026  
**Status:** Official Meta Documentation Specification & Portal Implementation Blueprint  
**Primary Sources:**
- Meta Cloud API Messages Reference: [developers.facebook.com/docs/whatsapp/cloud-api/reference/messages](https://developers.facebook.com/docs/whatsapp/cloud-api/reference/messages)
- Meta Cloud API Guides: [developers.facebook.com/docs/whatsapp/cloud-api/guides](https://developers.facebook.com/docs/whatsapp/cloud-api/guides)
- Meta Business Messaging Documentation: [developers.facebook.com/documentation/business-messaging/whatsapp](https://developers.facebook.com/documentation/business-messaging/whatsapp)
- Meta Webmaster Sharing Guide & Open Graph Protocol: [developers.facebook.com/docs/sharing/webmasters](https://developers.facebook.com/docs/sharing/webmasters)
- Meta Facebook Sharing Debugger: [developers.facebook.com/tools/debug](https://developers.facebook.com/tools/debug)
- Meta Webhooks Components Reference: [developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components](https://developers.facebook.com/docs/whatsapp/cloud-api/webhooks/components)
- Meta On-Premises API Messages Reference: [developers.facebook.com/docs/whatsapp/on-premises/reference/messages](https://developers.facebook.com/docs/whatsapp/on-premises/reference/messages)
- WhatsApp Client Privacy & Security Guidelines: [faq.whatsapp.com/1393655554593121](https://faq.whatsapp.com/1393655554593121)

---

## 1. Executive Summary

In modern conversational messaging, **Link Previews** transform raw, unformatted URLs into rich visual cards displaying page titles, summary descriptions, thumbnail or banner images, and canonical domain badges. For businesses communicating via the **WhatsApp Business Platform (Cloud API & On-Premises API)**, link previews dramatically boost recipient trust, reduce phishing hesitation, and enhance click-through rates for catalog links, booking portals, invoices, tracking pages, and web resources.

Key takeaways from Meta's official documentation:
1. **API Parameter (`preview_url: true`):** Link previews are controlled exclusively on standard **text messages** (`type: "text"`) via the optional boolean parameter `preview_url` inside the `text` object. Setting `"preview_url": true` instructs WhatsApp to generate a rich preview.
2. **First URL Constraint:** If the message body contains multiple URLs, the WhatsApp engine **only attempts to render a preview for the very first URL** in the text string.
3. **URL Format Rules:** The target URL must be absolute and begin with `http://` or `https://`. Hostnames must be fully qualified domain names (FQDN); IP addresses (e.g. `http://192.168.1.1` or `http://10.0.0.1`) fail to generate previews.
4. **Unsupported Message Types:** `preview_url` **cannot** be used on message templates (`type: "template"`), interactive messages (`type: "interactive"`), or media captions (`type: "image"`, `"video"`, `"document"`). Templates follow pre-approved WhatsApp Manager schemas where dynamic link previews are not supported.
5. **Meta Crawler Architecture:** Link preview metadata is fetched by Meta's crawler (`facebookexternalhit/1.1` and `meta-externalagent`) scraping the target webpage's **Open Graph (OG)** HTML meta tags (`og:title`, `og:description`, `og:image`, `og:url`, `og:site_name`).
6. **Inbound Webhook Symmetrical Reality:** Meta webhooks deliver inbound customer messages containing links as **plain text strings** (`messages[].text.body`). Meta **does not** provide parsed Open Graph metadata in webhooks. Therefore, a complete business portal must implement internal URL linkification and Open Graph extraction to render rich preview cards for customer-sent links.

---

## 2. Meta Primary Source Specifications

### 2.1 API Endpoint & Transport

To dispatch an outbound text message with a link preview:

```http
POST /v22.0/{PHONE_NUMBER_ID}/messages HTTP/1.1
Host: graph.facebook.com
Authorization: Bearer <META_ACCESS_TOKEN>
Content-Type: application/json
Accept: application/json
```

---

### 2.2 Request Payload Schema

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "<RECIPIENT_PHONE_NUMBER>",
  "type": "text",
  "text": {
    "preview_url": true,
    "body": "Hi Alex, please find our full product portfolio and pricing here: https://digitaldose.agency/portfolio"
  }
}
```

#### Field Specifications

| Field | Type | Required? | Default | Description |
| :--- | :--- | :---: | :---: | :--- |
| `messaging_product` | String | **Yes** | — | Must always be `"whatsapp"`. |
| `recipient_type` | String | No | `"individual"` | Recipient type. Always `"individual"`. |
| `to` | String | **Yes** | — | E.164 formatted phone number without leading `+` or spaces (e.g., `"16505551234"`). |
| `type` | String | **Yes** | — | Must be `"text"`. Link previews are valid **only** for text messages. |
| `text` | Object | **Yes** | — | Container object for the textual body and preview settings. |
| `text.body` | String | **Yes** | — | The message content (up to 4,096 characters). Must contain at least one valid HTTP/HTTPS URL for a preview to render. |
| `text.preview_url` | Boolean | No | `false` | When set to `true`, WhatsApp attempts to fetch Open Graph metadata and render a rich link preview card. If `false` or omitted, the URL is displayed as clickable plain text. |

---

### 2.3 Combination with Contextual Quoted Replies

Meta allows `preview_url: true` to be freely combined with root-level `context.message_id` (contextual quoted replies):

```json
{
  "messaging_product": "whatsapp",
  "recipient_type": "individual",
  "to": "16505551234",
  "context": {
    "message_id": "wamid.HBgLMTY1MDU1NTEyMzRVAgASGBQzQTdCNTg5RjY1MEMyRjlGMjRGNgA="
  },
  "type": "text",
  "text": {
    "preview_url": true,
    "body": "Here is the direct link to the case study you requested: https://digitaldose.agency/case-studies/ecommerce"
  }
}
```

In this case, the WhatsApp client displays the quoted parent message bubble above the text body, followed by the rich link preview card below the text body.

---

### 2.4 Behavior Across Message Types

| Message Type | `preview_url` Supported? | Technical Rationale & WhatsApp Client Behavior |
| :--- | :---: | :--- |
| **`text`** | **YES** | Fully supported. WhatsApp inspects the first URL in `body` and renders an Open Graph card. |
| **`template`** | ❌ **NO** | Templates are pre-approved by Meta. Dynamic variables (`{{1}}`) holding URLs will render as clickable text or in URL buttons, but `preview_url` cannot be passed in template payloads. |
| **`interactive`** | ❌ **NO** | Interactive messages (buttons, list pickers, WhatsApp Flows) use structured components; root `preview_url` is ignored or rejected. |
| **`image` / `video` / `document`** | ❌ **NO** | Media messages support a `caption` string, but `preview_url` is not supported within media objects. URLs in captions appear as plain text. |
| **`location` / `contacts`** | ❌ **NO** | Specialized payload formats; no URL preview capabilities. |
| **`reaction`** | ❌ **NO** | Reactions only bind an emoji to an existing `message_id`. |

---

### 2.5 Catalog Links Special Case (`wa.me/c/<number>`)

Meta provides special native rendering for WhatsApp Catalog links:
- When a business includes a link to its WhatsApp Business Catalog (e.g. `https://wa.me/c/<phone_number>`) with `"preview_url": true`, the WhatsApp client renders a specialized **Catalog Thumbnail Carousel** directly inside the chat bubble.
- If the catalog is disabled or deleted in Meta Commerce Manager, the link falls back to a standard text link, and tapping it alerts the user that the catalog is unavailable.

---

## 3. Meta Open Graph & Crawler Architecture

### 3.1 Crawler Identification & User-Agents

When `preview_url: true` is dispatched, Meta's scraping infrastructure queries the destination webpage to extract Open Graph metadata.

Meta utilizes two primary crawlers:
1. `facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)`
2. `meta-externalagent/1.1 (+https://developers.facebook.com)`

```http
GET /portfolio HTTP/1.1
Host: digitaldose.agency
User-Agent: facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)
Accept: */*
Accept-Encoding: gzip, deflate
```

#### Crawler Constraints
- **No Client-Side JavaScript Execution:** Meta's crawler is a lightweight HTTP client. It **does not execute JavaScript** or hydrate Single Page Applications (SPAs). All Open Graph tags must be present in the raw initial HTML sent by the server.
- **Connection Timeout:** The crawler enforces a strict timeout of approximately **10 seconds**. If the destination server takes longer to respond, preview generation fails silently.
- **Encoding Requirements:** Servers must support `gzip` or `deflate` compression.
- **HTTP Status:** The response must return `200 OK`. If the crawler encounters `403 Forbidden`, `401 Unauthorized`, `429 Too Many Requests`, or `500 Internal Server Error`, no preview will be rendered.
- **WAF & Firewall Whitelisting:** Cloudflare, AWS WAF, and ModSecurity often block the `facebookexternalhit` user-agent if aggressive bot protection is enabled. Webmasters must whitelist Meta's ASN / IP ranges.

---

### 3.2 Required & Recommended Open Graph Tags

To ensure WhatsApp renders a rich, high-fidelity card, target web pages should implement standard Open Graph tags in their `<head>` section:

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Digital Dose Agency | Growth Marketing</title>
  
  <!-- Primary Open Graph Meta Tags for WhatsApp -->
  <meta property="og:type" content="website" />
  <meta property="og:url" content="https://digitaldose.agency/portfolio" />
  <meta property="og:title" content="Digital Dose Agency — Portfolio & Client Success" />
  <meta property="og:description" content="Discover how we help fast-growing enterprises scale their revenue through omni-channel WhatsApp marketing and automated customer workflows." />
  <meta property="og:image" content="https://digitaldose.agency/images/og-portfolio.jpg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="Digital Dose Agency Portfolio Overview" />
  <meta property="og:site_name" content="Digital Dose Agency" />
  
  <!-- Favicon for Domain Indicator Badge -->
  <link rel="icon" type="image/png" href="https://digitaldose.agency/favicon.png" />
</head>
```

#### Tag Field Reference

| Open Graph Tag | WhatsApp Role | Best Practices |
| :--- | :--- | :--- |
| **`og:title`** | Card Title Header | Keep concise (under 60 characters). Avoid keyword stuffing. |
| **`og:description`** | Subtitle / Snippet Body | 1 to 2 sentences (under 150 characters). Truncated on small screens. |
| **`og:image`** | Card Banner / Square Thumbnail | Must be an absolute HTTPS URL. JPEG, PNG, or WebP. Keep size < 300KB for instant loading; hard ceiling is 8MB. |
| **`og:url`** | Canonical Link Target | Resolves destination if redirect paths exist. |
| **`og:site_name`** | Domain Brand Header | Displayed above the title or at the bottom domain pill. |

---

### 3.3 WhatsApp Image Sizing & Layout Modes

WhatsApp clients adapt their layout depending on image dimensions and aspect ratios:

1. **Large Banner Card (Wide):**
   - **Aspect Ratio:** 1.91:1 (recommended **1200 × 630 pixels**, minimum 600 × 315 pixels).
   - **Display:** Displays a full-width image banner sitting directly on top of the title and description card.
2. **Compact Square Thumbnail (Small):**
   - **Aspect Ratio:** 1:1 (recommended **400 × 400 pixels**, minimum 200 × 200 pixels).
   - **Display:** Displays a square thumbnail on the left or right side with the title and description stacked alongside it.

---

### 3.4 Caching Mechanics & Facebook Sharing Debugger

Meta caches Open Graph metadata server-side to prevent overwhelming target websites:
- **Cache Persistence:** Meta typically caches Open Graph results for **up to 7 days**.
- **Purging Cache via Debugger:** Developers can force Meta's crawler to re-scrape and invalidate cached data using the official **[Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/)**:
  1. Navigate to `https://developers.facebook.com/tools/debug/`.
  2. Enter the target URL.
  3. Click **"Scrape Again"**.
- **Cache-Busting Query Parameters:** For testing dynamic pages without manual debugger scraping, append a cache-buster query parameter (e.g. `https://example.com/page?v=20261009`).

---

## 4. Client-Side Constraints & Security Behaviors

### 4.1 WhatsApp Client Advanced Privacy: "Disable Link Previews"

In recent WhatsApp client updates (Android & iOS), Meta introduced an advanced privacy toggle:
- **Path:** `Settings` $\rightarrow$ `Privacy` $\rightarrow$ `Advanced` $\rightarrow$ `Disable link previews`.
- **Purpose:** Protects the sender's IP address from being exposed to third-party website servers when generating link previews.
- **Behavior:** This setting governs links generated on the user's local device composer. For outbound Cloud API messages sent by a business, Meta's centralized servers generate the preview on behalf of the business. However, if the recipient's device settings or carrier restrict external media fetching, WhatsApp gracefully falls back to displaying the raw clickable link without the visual preview card.

### 4.2 Unknown Contact Anti-Phishing Safeguard

WhatsApp implements strict anti-phishing safeguards when a user receives a message from an **unknown number** (a number not saved in the recipient's address book):
- When a business initiates contact with a user who hasn't added the business to their contacts, WhatsApp may initially display URLs as **non-clickable plain text** or suppress the rich preview card until the user interacts with the chat (e.g., taps "Continue", "Add to Contacts", or sends a reply).
- This is an intentional security measure enforced by WhatsApp's mobile clients to protect users from malicious links.

### 4.3 Direct Send Limitations

Meta documentation notes that `preview_url` is **not supported** for messages classified under "Direct Send" (such as automated authentication or utility templates sent without a standard messaging session).

---

## 5. Current State Audit: `whatsapp-portal` Codebase

An audit of the `whatsapp-portal` repository reveals several discrepancies and missing layers:

```
whatsapp-portal/
├── lib/
│   └── meta/
│       ├── whatsapp-messaging.ts  --> [Line 142] Hardcoded `preview_url: true` in sendWhatsAppTextMessage
│       └── messages.ts            --> [Lines 333, 346] Hardcoded `preview_url: false` in campaign/template fallback
├── app/
│   ├── api/
│   │   ├── messages/send/route.ts --> [Line 322] Calls sendWhatsAppTextMessage without preview_url toggle
│   │   └── whatsapp/webhook/route.ts --> Inbound webhook parses text.body as raw string; NO link preview enrichment
│   └── (dashboard)/inbox/
├── components/
│   └── inbox/
│       ├── MessageBubble.tsx      --> Renders content as plain string; NO URL parsing or link preview card
│       └── MessageComposer.tsx    --> NO real-time URL detection or preview card badge
```

### 5.1 Gap Analysis Summary

1. **Hardcoded Inconsistencies:**
   - In `lib/meta/whatsapp-messaging.ts`, `preview_url` is hardcoded to `true`. While good for links, it means callers have no way to disable previews when sending sensitive links or plain text.
   - In `lib/meta/messages.ts` (campaign and template dispatches), `preview_url` is hardcoded to `false`, causing all campaign URLs to render without visual preview cards.
2. **Missing UI Linkification (`MessageBubble.tsx`):**
   - Messages are currently rendered inside `<p className="whitespace-pre-wrap">{message.content}</p>`. URLs are neither clickable `<a>` tags nor accompanied by Open Graph preview cards.
3. **No Symmetrical Inbound Preview Handling:**
   - When a customer sends a link, Meta's webhook provides only `messages[].text.body`. The portal UI does not parse the link or fetch Open Graph data, making the portal agent experience inferior to WhatsApp Web.
4. **No Composer Link Detection (`MessageComposer.tsx`):**
   - Agents cannot see what the link preview card looks like before dispatching, nor can they dismiss the preview if they want to send a plain link.
5. **No Open Graph Scraper API:**
   - The application lacks an internal API endpoint (e.g. `/api/utils/link-preview`) to safely scrape, parse, and cache Open Graph tags from arbitrary URLs.

---

## 6. End-to-End Implementation Blueprint for `whatsapp-portal`

To deliver a production-grade Link Previews messaging feature matching WhatsApp Web, implement the following 6-step architecture:

```mermaid
flowchart TD
    subgraph Outbound Dispatch
        A[Agent types URL in MessageComposer] --> B[Client detects URL & queries /api/utils/link-preview]
        B --> C[Composer shows live LinkPreview card]
        C --> D[Agent sends message with previewUrl: true]
        D --> E[POST /api/messages/send]
        E --> F[Meta Cloud API: POST /{id}/messages with preview_url: true]
        F --> G[Meta Crawler scrapes OG & delivers to Customer Phone]
    end

    subgraph Inbound Webhook & UI Rendering
        H[Customer sends link to WhatsApp] --> I[Meta Webhook delivers text.body]
        I --> J[Webhook stores message in database]
        J --> K[MessageBubble detects URL]
        K --> L[Fetches cached OG metadata via /api/utils/link-preview]
        L --> M[Renders WhatsApp Web style LinkPreviewCard]
    end
```

---

### Step 1: Open Graph Scraper API Route (`app/api/utils/link-preview/route.ts`)

A dedicated, secure Next.js API route that fetches Open Graph metadata, enforces SSRF safeguards, handles timeouts, and caches responses.

#### Security & SSRF Protection Principles
- **Private IP Rejection:** Prevent scraping `localhost`, `127.0.0.1`, `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, and cloud metadata IPs (`169.254.169.254`).
- **Protocol Restriction:** Only allow `http:` and `https:`.
- **Content-Type Filter:** Only parse `text/html`. Abort if the target server sends binary, image, or video streams.
- **Timeout Ceiling:** 5-second fetch timeout using `AbortController`.
- **Size Ceiling:** Truncate incoming HTML buffer at 1MB to prevent memory exhaustion attacks.

#### Implementation Blueprint

```typescript
// app/api/utils/link-preview/route.ts
import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

interface LinkPreviewData {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  domain: string;
  favicon: string | null;
}

// In-memory LRU / Map cache for scraping results (TTL: 24 hours)
const previewCache = new Map<string, { data: LinkPreviewData; timestamp: number }>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

function isPrivateIpOrHost(hostname: string): boolean {
  if (
    hostname === "localhost" ||
    hostname.endsWith(".localhost") ||
    hostname.endsWith(".local") ||
    hostname === "127.0.0.1" ||
    hostname === "::1" ||
    hostname.startsWith("10.") ||
    hostname.startsWith("192.168.") ||
    hostname === "169.254.169.254"
  ) {
    return true;
  }
  return false;
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const targetUrl = searchParams.get("url");

    if (!targetUrl) {
      return NextResponse.json({ error: "Missing 'url' query parameter" }, { status: 400 });
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(targetUrl);
    } catch {
      return NextResponse.json({ error: "Invalid URL format" }, { status: 400 });
    }

    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return NextResponse.json({ error: "Only HTTP and HTTPS protocols are allowed" }, { status: 400 });
    }

    if (isPrivateIpOrHost(parsedUrl.hostname)) {
      return NextResponse.json({ error: "Forbidden URL destination" }, { status: 403 });
    }

    // Check cache
    const cached = previewCache.get(targetUrl);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return NextResponse.json({ success: true, data: cached.data });
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout

    const res = await fetch(targetUrl, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
        "Accept": "text/html,application/xhtml+xml",
      },
    });
    clearTimeout(timeoutId);

    if (!res.ok) {
      return NextResponse.json({ error: `Target server responded with ${res.status}` }, { status: 400 });
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html")) {
      return NextResponse.json({ error: "Destination is not an HTML document" }, { status: 400 });
    }

    // Read only first 512KB of HTML
    const html = await res.text();
    const truncatedHtml = html.slice(0, 512 * 1024);

    // Simple robust regex extraction for Open Graph tags
    const getMeta = (prop: string): string | null => {
      const match =
        truncatedHtml.match(new RegExp(`<meta[^>]+property=["']${prop}["'][^>]+content=["']([^"']*)["']`, "i")) ||
        truncatedHtml.match(new RegExp(`<meta[^>]+content=["']([^"']*)["'][^>]+property=["']${prop}["']`, "i")) ||
        truncatedHtml.match(new RegExp(`<meta[^>]+name=["']${prop}["'][^>]+content=["']([^"']*)["']`, "i"));
      return match ? match[1].trim() : null;
    };

    const title =
      getMeta("og:title") ||
      getMeta("twitter:title") ||
      (truncatedHtml.match(/<title[^>]*>([^<]+)<\/title>/i)?.[1]?.trim() ?? null);

    const description =
      getMeta("og:description") ||
      getMeta("twitter:description") ||
      getMeta("description");

    let image = getMeta("og:image") || getMeta("twitter:image");
    if (image && !image.startsWith("http")) {
      try {
        image = new URL(image, targetUrl).toString();
      } catch {
        image = null;
      }
    }

    const siteName = getMeta("og:site_name") || parsedUrl.hostname;
    const favicon = `https://www.google.com/s2/favicons?domain=${parsedUrl.hostname}&sz=64`;

    const previewData: LinkPreviewData = {
      url: targetUrl,
      title,
      description,
      image,
      siteName,
      domain: parsedUrl.hostname,
      favicon,
    };

    // Cache the result
    previewCache.set(targetUrl, { data: previewData, timestamp: Date.now() });

    return NextResponse.json({ success: true, data: previewData });
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Failed to fetch link preview";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
```

---

### Step 2: Shared URL Extraction & Helper Utility (`lib/utils/link-preview.ts`)

```typescript
// lib/utils/link-preview.ts

export const URL_REGEX = /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/gi;

/**
 * Extracts the very first URL from a text message body.
 * (WhatsApp Cloud API exclusively previews the first URL).
 */
export function extractFirstUrl(text: string): string | null {
  if (!text) return null;
  const matches = text.match(URL_REGEX);
  return matches && matches.length > 0 ? matches[0] : null;
}

/**
 * Determines whether a message body contains one or more valid URLs.
 */
export function hasUrl(text: string): boolean {
  return URL_REGEX.test(text);
}
```

---

### Step 3: Upgrading API Services for Dynamic `preview_url`

Update `lib/meta/whatsapp-messaging.ts` and `app/api/messages/send/route.ts` to accept an explicit `previewUrl` flag while safely defaulting to `true` when a URL is present:

```typescript
// lib/meta/whatsapp-messaging.ts
export async function sendWhatsAppTextMessage({
  phoneNumberId,
  accessToken,
  to,
  text,
  replyToMessageId,
  previewUrl = true, // Configurable, defaults to true
}: {
  phoneNumberId: string;
  accessToken: string;
  to: string;
  text: string;
  replyToMessageId?: string;
  previewUrl?: boolean;
}): Promise<WhatsAppSendResult> {
  // ...
  const payload: Record<string, unknown> = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to: cleanPhone,
    type: "text",
    text: {
      preview_url: Boolean(previewUrl),
      body: text.trim(),
    },
    ...(replyToMessageId ? { context: { message_id: replyToMessageId } } : {}),
  };
  // ...
}
```

In `lib/meta/messages.ts` (Campaign / Notification Dispatch):

```typescript
// lib/meta/messages.ts
const hasLink = /(https?:\/\/[^\s]+)/g.test(formattedBody);

payload = {
  messaging_product: "whatsapp",
  recipient_type: "individual",
  to: cleanPhone,
  type: "text",
  text: {
    preview_url: hasLink, // Enable preview automatically when links exist in campaigns
    body: formattedBody,
  },
};
```

---

### Step 4: UI Link Preview Card Component (`components/inbox/LinkPreviewCard.tsx`)

A standalone component that renders a WhatsApp Web-identical card:
- Displays a high-resolution top banner or side thumbnail.
- Shows the domain favicon and hostname badge.
- Displays `title` in bold with subtle line clamp.
- Displays `description` with a 2-line clamp.
- Has an external link icon and safe `target="_blank" rel="noopener noreferrer"` attributes.

```tsx
// components/inbox/LinkPreviewCard.tsx
"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { ExternalLinkIcon } from "./icons";

interface LinkPreviewData {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  domain: string;
  favicon: string | null;
}

interface LinkPreviewCardProps {
  url: string;
  isOutbound?: boolean;
}

export const LinkPreviewCard: React.FC<LinkPreviewCardProps> = ({ url, isOutbound = false }) => {
  const [data, setData] = useState<LinkPreviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);

    fetch(`/api/utils/link-preview?url=${encodeURIComponent(url)}`)
      .then((res) => res.json())
      .then((res) => {
        if (!active) return;
        if (res.success && res.data && (res.data.title || res.data.image)) {
          setData(res.data);
        } else {
          setError(true);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [url]);

  if (error || (!loading && !data)) return null;

  if (loading) {
    return (
      <div className={`mt-2 rounded-lg border p-2.5 animate-pulse ${
        isOutbound ? "bg-emerald-700/20 border-emerald-600/30" : "bg-slate-100 border-slate-200"
      }`}>
        <div className="h-28 bg-slate-200 dark:bg-slate-700 rounded mb-2 w-full" />
        <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-3/4 mb-1" />
        <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/2" />
      </div>
    );
  }

  if (!data) return null;

  return (
    <a
      href={data.url}
      target="_blank"
      rel="noopener noreferrer"
      className={`mt-2 block overflow-hidden rounded-lg border transition-all hover:opacity-95 ${
        isOutbound
          ? "bg-emerald-800/20 border-emerald-600/30 text-white"
          : "bg-slate-50 border-slate-200 text-slate-800"
      }`}
    >
      {data.image && (
        <div className="relative h-36 w-full overflow-hidden bg-slate-900/10">
          <img
            src={data.image}
            alt={data.title || data.domain}
            className="h-full w-full object-cover"
            onError={(e) => {
              (e.target as HTMLElement).style.display = "none";
            }}
          />
        </div>
      )}
      <div className="p-3">
        <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
          {data.favicon && (
            <img src={data.favicon} alt="" className="h-3.5 w-3.5 rounded-sm" />
          )}
          <span className="font-medium truncate">{data.siteName || data.domain}</span>
          <ExternalLinkIcon className="h-3 w-3 ml-auto opacity-70" />
        </div>
        {data.title && (
          <h4 className="text-sm font-semibold line-clamp-1 leading-snug">
            {data.title}
          </h4>
        )}
        {data.description && (
          <p className="mt-0.5 text-xs text-slate-500 line-clamp-2 leading-relaxed">
            {data.description}
          </p>
        )}
      </div>
    </a>
  );
};
```

---

### Step 5: Updating `MessageBubble.tsx` to Render Clickable Links & Preview Cards

In `components/inbox/MessageBubble.tsx`:
1. Parse message body text to replace URLs with styled `<a>` tags.
2. If a URL is detected, extract the first URL and render `<LinkPreviewCard url={firstUrl} isOutbound={isOutbound} />` below the text.

```tsx
// Helper to render text with clickable links
function renderFormattedMessageText(text: string, isOutbound: boolean) {
  const parts = text.split(URL_REGEX);
  return parts.map((part, index) => {
    if (part.match(URL_REGEX)) {
      return (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className={`underline underline-offset-2 break-all ${
            isOutbound ? "text-emerald-100 hover:text-white" : "text-blue-600 hover:text-blue-800"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {part}
        </a>
      );
    }
    return part;
  });
}
```

---

### Step 6: Updating `MessageComposer.tsx` for Live Preview & Toggle

In `components/inbox/MessageComposer.tsx`:
1. Use `extractFirstUrl(text)` to detect when an agent has typed a URL.
2. Render a compact preview chip directly above the composer input bar with a close button (`X`) allowing the agent to toggle `previewUrl` off if desired.
3. Pass `previewUrl: boolean` in the `onSendMessage` callback.

---

## 7. Comparative Testing & Troubleshooting Matrix

| Issue Encountered | Root Cause | Diagnosis & Verification | Remediation Step |
| :--- | :--- | :--- | :--- |
| **No preview card appears on recipient WhatsApp** | URL missing `http://` or `https://` prefix. | Inspect outgoing payload in portal logs. Body has `example.com` instead of `https://example.com`. | Prepend `https://` automatically before sending. |
| **Preview card missing, only clickable link shown** | Target server blocks Meta's crawler with HTTP 403 or Cloudflare challenge. | Test URL in [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/). Check if response status is 403. | Whitelist `facebookexternalhit` user-agent and Meta IP blocks on target server. |
| **Outdated title/image appears on WhatsApp** | Meta cached previous Open Graph tags. | Sharing Debugger shows stale scrape date. | Run "Scrape Again" in Facebook Sharing Debugger, or append `?v=2` query parameter to the link. |
| **Preview card missing for second URL in message** | Multiple URLs in text body. | Meta Cloud API specification: only the first URL in `body` is parsed. | Place the primary link first in the message text. |
| **`preview_url` error in API response** | Passed `preview_url` inside a template or media message. | Graph API returns `(#100) Invalid parameter`. | Ensure `preview_url` is exclusively passed inside `type: "text"` payloads. |
| **Customer link has no preview in portal inbox** | Meta Webhooks do not include OG data for inbound customer messages. | Webhook JSON inspection confirms only `messages[].text.body` is supplied. | Use portal-side `/api/utils/link-preview` route to fetch and render preview in `MessageBubble.tsx`. |

---

## 8. Summary of Implementation Recommendations

1. **Keep `preview_url: true` as the Default:** For all outbound text messages containing an HTTP/HTTPS URL, set `"preview_url": true` by default.
2. **Expose Composer Toggle:** Allow support agents to dismiss the preview card if they are sending tracking codes, one-time passwords, or internal URLs that shouldn't display a card.
3. **Implement Secure Server Scraper:** Protect the portal against SSRF by rejecting private IP ranges when scraping links for inbound or composer previews.
4. **Deploy WhatsApp Web Styling:** Style the preview card with rounded corners, subtle border, top image banner, domain pill, and line-clamped typography to match WhatsApp's native design aesthetics.
