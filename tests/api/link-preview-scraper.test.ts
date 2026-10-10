import { describe, it, expect, mock, beforeEach, afterEach } from "bun:test";
import {
  URL_REGEX,
  extractFirstUrl,
  hasUrl,
  isPrivateOrInternalHost,
  parseOpenGraphMetadata,
  type LinkPreviewData,
} from "@/lib/utils/link-preview";

describe("Link Preview Utility - URL Detection & SSRF Defense", () => {
  it("should detect whether text contains a URL", () => {
    expect(hasUrl("No links here")).toBe(false);
    expect(hasUrl("Check https://example.com for info")).toBe(true);
    expect(hasUrl("Visit http://digitaldose.agency")).toBe(true);
  });

  it("should extract only the first URL from a text message", () => {
    const text = "First link is https://example.com/one and second link is https://example.com/two";
    expect(extractFirstUrl(text)).toBe("https://example.com/one");

    const noLinks = "No links in this text message.";
    expect(extractFirstUrl(noLinks)).toBeNull();
  });

  it("should reject private, loopback, and cloud metadata hostnames (SSRF defense)", () => {
    // Loopback
    expect(isPrivateOrInternalHost("localhost")).toBe(true);
    expect(isPrivateOrInternalHost("app.localhost")).toBe(true);
    expect(isPrivateOrInternalHost("127.0.0.1")).toBe(true);
    expect(isPrivateOrInternalHost("127.0.1.1")).toBe(true);
    expect(isPrivateOrInternalHost("::1")).toBe(true);

    // Private IPv4 (RFC 1918)
    expect(isPrivateOrInternalHost("10.0.0.1")).toBe(true);
    expect(isPrivateOrInternalHost("10.255.255.255")).toBe(true);
    expect(isPrivateOrInternalHost("192.168.1.1")).toBe(true);
    expect(isPrivateOrInternalHost("192.168.0.254")).toBe(true);
    expect(isPrivateOrInternalHost("172.16.0.1")).toBe(true);
    expect(isPrivateOrInternalHost("172.31.255.255")).toBe(true);

    // Cloud metadata & link-local
    expect(isPrivateOrInternalHost("169.254.169.254")).toBe(true);
    expect(isPrivateOrInternalHost("metadata.google.internal")).toBe(true);

    // Public valid hostnames
    expect(isPrivateOrInternalHost("digitaldose.agency")).toBe(false);
    expect(isPrivateOrInternalHost("www.google.com")).toBe(false);
    expect(isPrivateOrInternalHost("facebook.com")).toBe(false);
    expect(isPrivateOrInternalHost("8.8.8.8")).toBe(false);
  });

  it("should correctly parse Open Graph tags from HTML", () => {
    const sampleHtml = `
      <!DOCTYPE html>
      <html>
        <head>
          <title>Fallback Title</title>
          <meta property="og:title" content="Digital Dose Agency — WhatsApp Automation" />
          <meta property="og:description" content="Scale your business with automated WhatsApp workflows." />
          <meta property="og:image" content="https://digitaldose.agency/images/og-banner.jpg" />
          <meta property="og:site_name" content="Digital Dose" />
          <link rel="icon" href="/favicon.ico" />
        </head>
        <body>
          <h1>Welcome</h1>
        </body>
      </html>
    `;

    const metadata = parseOpenGraphMetadata(sampleHtml, "https://digitaldose.agency/portfolio");

    expect(metadata).not.toBeNull();
    expect(metadata?.title).toBe("Digital Dose Agency — WhatsApp Automation");
    expect(metadata?.description).toBe("Scale your business with automated WhatsApp workflows.");
    expect(metadata?.image).toBe("https://digitaldose.agency/images/og-banner.jpg");
    expect(metadata?.siteName).toBe("Digital Dose");
    expect(metadata?.domain).toBe("digitaldose.agency");
  });

  it("should resolve relative image URLs against target URL", () => {
    const sampleHtml = `
      <html>
        <head>
          <meta property="og:title" content="Relative Image Test" />
          <meta property="og:image" content="/assets/preview.png" />
        </head>
      </html>
    `;

    const metadata = parseOpenGraphMetadata(sampleHtml, "https://example.com/products/item1");
    expect(metadata?.image).toBe("https://example.com/assets/preview.png");
  });

  it("should fall back to standard HTML title and meta description when OG tags are absent", () => {
    const sampleHtml = `
      <html>
        <head>
          <title>Standard Webpage Title</title>
          <meta name="description" content="Standard description content." />
        </head>
      </html>
    `;

    const metadata = parseOpenGraphMetadata(sampleHtml, "https://example.org/about");
    expect(metadata?.title).toBe("Standard Webpage Title");
    expect(metadata?.description).toBe("Standard description content.");
  });
});

import { fetchLinkPreview, clearPreviewCache, getCachedPreview } from "@/lib/utils/link-preview";

describe("Link Preview Scraper - Integration & Safeguards", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearPreviewCache();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    clearPreviewCache();
  });

  it("should block private IPs before making a network request (SSRF guard)", async () => {
    let fetchCalled = false;
    globalThis.fetch = mock(async () => {
      fetchCalled = true;
      return new Response("ok");
    }) as any;

    await expect(fetchLinkPreview("http://127.0.0.1:8080/secret")).rejects.toThrow("SSRF");
    await expect(fetchLinkPreview("http://localhost:3000/env")).rejects.toThrow("SSRF");
    await expect(fetchLinkPreview("http://169.254.169.254/latest/meta-data")).rejects.toThrow("SSRF");
    await expect(fetchLinkPreview("http://192.168.1.1/admin")).rejects.toThrow("SSRF");
    await expect(fetchLinkPreview("http://10.0.0.1/internal")).rejects.toThrow("SSRF");

    expect(fetchCalled).toBe(false);
  });

  it("should reject non-HTTP/HTTPS protocols", async () => {
    await expect(fetchLinkPreview("file:///etc/passwd")).rejects.toThrow("Only HTTP and HTTPS");
    await expect(fetchLinkPreview("javascript:alert(1)")).rejects.toThrow("Only HTTP and HTTPS");
  });

  it("should reject non-HTML content types", async () => {
    globalThis.fetch = mock(async () => {
      return new Response("binary data", {
        status: 200,
        headers: { "Content-Type": "application/pdf" },
      });
    }) as any;

    await expect(fetchLinkPreview("https://example.com/doc.pdf")).rejects.toThrow("not an HTML document");
  });

  it("should fetch, parse, and cache metadata for valid public URLs", async () => {
    let callCount = 0;
    const htmlResponse = `
      <html>
        <head>
          <meta property="og:title" content="Awesome Product" />
          <meta property="og:description" content="Best product description" />
          <meta property="og:image" content="https://example.com/product.jpg" />
        </head>
      </html>
    `;

    globalThis.fetch = mock(async () => {
      callCount++;
      return new Response(htmlResponse, {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }) as any;

    const data1 = await fetchLinkPreview("https://example.com/product");
    expect(data1.title).toBe("Awesome Product");
    expect(data1.description).toBe("Best product description");
    expect(callCount).toBe(1);

    // Second call should hit in-memory cache without calling fetch
    const data2 = await fetchLinkPreview("https://example.com/product");
    expect(data2.title).toBe("Awesome Product");
    expect(callCount).toBe(1); // Still 1!
  });

  it("should handle request timeouts gracefully", async () => {
    globalThis.fetch = mock(async () => {
      const err = new Error("The operation was aborted");
      err.name = "AbortError";
      throw err;
    }) as any;

    await expect(fetchLinkPreview("https://example.com/slow-page")).rejects.toThrow("timed out");
  });
});

