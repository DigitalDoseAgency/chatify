/**
 * Link Preview Utility Module
 * Handles URL extraction, Open Graph metadata scraping, SSRF defense, and caching.
 */

export const URL_REGEX = /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/gi;

export interface LinkPreviewData {
  url: string;
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
  domain: string;
  favicon: string | null;
}

/**
 * Extracts the very first URL from a text message.
 * WhatsApp Cloud API exclusively previews the first URL in a message.
 */
export function extractFirstUrl(text: string): string | null {
  if (!text) return null;
  const matches = text.match(URL_REGEX);
  return matches && matches.length > 0 ? matches[0] : null;
}

/**
 * Checks if the text message contains any HTTP/HTTPS URLs.
 */
export function hasUrl(text: string): boolean {
  if (!text) return false;
  return /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/i.test(text);
}

/**
 * SSRF Safeguard: Validates whether a hostname or IP address is private,
 * loopback, link-local, or cloud metadata.
 */
export function isPrivateOrInternalHost(hostname: string): boolean {
  if (!hostname) return true;
  const host = hostname.toLowerCase().trim();

  // Strip IPv6 brackets if any e.g. [::1]
  const cleanHost = host.replace(/^\[|\]$/g, "");

  // Localhost, mDNS, internal domain suffixes
  if (
    cleanHost === "localhost" ||
    cleanHost.endsWith(".localhost") ||
    cleanHost.endsWith(".local") ||
    cleanHost.endsWith(".internal") ||
    cleanHost === "0.0.0.0" ||
    cleanHost === "::1" ||
    cleanHost === "::"
  ) {
    return true;
  }

  // Loopback IPv4: 127.0.0.0/8
  if (/^127\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(cleanHost)) {
    return true;
  }

  // Private IPv4 (RFC 1918): 10.0.0.0/8
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(cleanHost)) {
    return true;
  }

  // Private IPv4 (RFC 1918): 192.168.0.0/16
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(cleanHost)) {
    return true;
  }

  // Link-local / Cloud metadata: 169.254.0.0/16
  if (/^169\.254\.\d{1,3}\.\d{1,3}$/.test(cleanHost)) {
    return true;
  }

  // Private IPv4 (RFC 1918): 172.16.0.0/12 (172.16.x.x - 172.31.x.x)
  const match172 = cleanHost.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (match172) {
    const secondOctet = parseInt(match172[1], 10);
    if (secondOctet >= 16 && secondOctet <= 31) {
      return true;
    }
  }

  // Special cloud metadata hostnames
  if (cleanHost.includes("metadata.google") || cleanHost.includes("169.254.169.254")) {
    return true;
  }

  return false;
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .replace(/&mdash;/g, "—")
    .replace(/&ndash;/g, "–");
}

/**
 * Parses Open Graph, Twitter card, and standard HTML meta tags from HTML text.
 */
export function parseOpenGraphMetadata(html: string, targetUrl: string): LinkPreviewData | null {
  try {
    const parsedUrl = new URL(targetUrl);
    const domain = parsedUrl.hostname;

    const getMetaProperty = (prop: string): string | null => {
      const regexPropContent = new RegExp(
        `<meta[^>]+(?:property|name)=["']${prop}["'][^>]+content=["']([^"']*)["']`,
        "i"
      );
      const regexContentProp = new RegExp(
        `<meta[^>]+content=["']([^"']*)["'][^>]+(?:property|name)=["']${prop}["']`,
        "i"
      );
      const m1 = html.match(regexPropContent);
      if (m1 && m1[1]) return decodeHtmlEntities(m1[1].trim());
      const m2 = html.match(regexContentProp);
      if (m2 && m2[1]) return decodeHtmlEntities(m2[1].trim());
      return null;
    };

    const getTagContent = (tagName: string): string | null => {
      const match = html.match(new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, "i"));
      return match && match[1] ? decodeHtmlEntities(match[1].trim()) : null;
    };

    const getFavicon = (): string => {
      const iconMatch =
        html.match(/<link[^>]+rel=["'](?:shortcut )?icon["'][^>]+href=["']([^"']*)["']/i) ||
        html.match(/<link[^>]+href=["']([^"']*)["'][^>]+rel=["'](?:shortcut )?icon["']/i);
      if (iconMatch && iconMatch[1]) {
        try {
          return new URL(iconMatch[1], targetUrl).toString();
        } catch {
          // ignore error
        }
      }
      return `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;
    };

    const title =
      getMetaProperty("og:title") ||
      getMetaProperty("twitter:title") ||
      getTagContent("title");

    const description =
      getMetaProperty("og:description") ||
      getMetaProperty("twitter:description") ||
      getMetaProperty("description");

    let image = getMetaProperty("og:image") || getMetaProperty("twitter:image");
    if (image) {
      try {
        image = new URL(image, targetUrl).toString();
      } catch {
        image = null;
      }
    }

    const siteName =
      getMetaProperty("og:site_name") ||
      getMetaProperty("twitter:site") ||
      domain;

    const favicon = getFavicon();

    return {
      url: targetUrl,
      title: title || null,
      description: description || null,
      image: image || null,
      siteName: siteName || null,
      domain,
      favicon: favicon || null,
    };
  } catch {
    return null;
  }
}

interface CacheEntry {
  data: LinkPreviewData;
  expiresAt: number;
}

const previewCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

export function getCachedPreview(url: string): LinkPreviewData | null {
  const entry = previewCache.get(url);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    previewCache.delete(url);
    return null;
  }
  return entry.data;
}

export function setCachedPreview(url: string, data: LinkPreviewData): void {
  previewCache.set(url, {
    data,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
}

export function clearPreviewCache(): void {
  previewCache.clear();
}

export interface FetchPreviewOptions {
  timeoutMs?: number;
  maxSizeBytes?: number;
}

/**
 * Safely fetches and extracts Open Graph metadata for a given URL with SSRF checks,
 * timeouts, and 24-hour caching.
 */
export async function fetchLinkPreview(
  targetUrl: string,
  options: FetchPreviewOptions = {}
): Promise<LinkPreviewData> {
  const { timeoutMs = 5000, maxSizeBytes = 512 * 1024 } = options;

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(targetUrl);
  } catch {
    throw new Error("Invalid URL format");
  }

  if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
    throw new Error("Only HTTP and HTTPS protocols are allowed");
  }

  if (isPrivateOrInternalHost(parsedUrl.hostname)) {
    throw new Error("Destination host is private or forbidden (SSRF protection)");
  }

  // Check cache
  const cached = getCachedPreview(targetUrl);
  if (cached) {
    return cached;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const response = await fetch(targetUrl, {
      method: "GET",
      signal: controller.signal,
      headers: {
        "User-Agent": "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
        Accept: "text/html,application/xhtml+xml",
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Target server responded with HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("text/html")) {
      throw new Error("Destination is not an HTML document");
    }

    const fullText = await response.text();
    const truncatedHtml = fullText.slice(0, maxSizeBytes);

    const metadata = parseOpenGraphMetadata(truncatedHtml, targetUrl);
    if (!metadata) {
      throw new Error("Failed to parse metadata from destination page");
    }

    // Cache scraped result
    setCachedPreview(targetUrl, metadata);

    return metadata;
  } catch (err: unknown) {
    clearTimeout(timeoutId);
    if (err instanceof Error) {
      if (err.name === "AbortError" || err.message.includes("aborted")) {
        throw new Error("Link preview fetch timed out after 5 seconds");
      }
      throw err;
    }
    throw new Error("Failed to fetch link preview metadata");
  }
}
