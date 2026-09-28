/**
 * Meta Ads API Logging & Diagnostics Utility
 * Provides structured request/response logging, latency measurement,
 * and strict credential redaction for Meta Marketing API interactions.
 */

const SENSITIVE_KEY_REGEX = /(access_token|metaadsaccesstoken|token|secret|authorization|key)/i;

/**
 * Strips tokens and credentials from URLs
 */
export function redactUrl(rawUrl: string): string {
  try {
    const url = new URL(rawUrl);
    for (const key of Array.from(url.searchParams.keys())) {
      if (SENSITIVE_KEY_REGEX.test(key)) {
        url.searchParams.set(key, "<REDACTED>");
      }
    }
    return url.toString();
  } catch {
    // If not a full URL or URL parsing fails, regex replace query strings
    return rawUrl.replace(/(access_token|token)=([^&]+)/gi, "$1=<REDACTED>");
  }
}

/**
 * Redacts authorization headers and token fields from headers object
 */
export function redactHeaders(
  headers?: HeadersInit | Record<string, string>
): Record<string, string> {
  if (!headers) return {};

  const clean: Record<string, string> = {};

  if (headers instanceof Headers) {
    headers.forEach((value, key) => {
      if (SENSITIVE_KEY_REGEX.test(key)) {
        clean[key] = key.toLowerCase() === "authorization" && value.startsWith("Bearer ")
          ? "Bearer <REDACTED>"
          : "<REDACTED>";
      } else {
        clean[key] = value;
      }
    });
    return clean;
  }

  if (Array.isArray(headers)) {
    for (const [key, value] of headers) {
      if (SENSITIVE_KEY_REGEX.test(key)) {
        clean[key] = key.toLowerCase() === "authorization" && value.startsWith("Bearer ")
          ? "Bearer <REDACTED>"
          : "<REDACTED>";
      } else {
        clean[key] = value;
      }
    }
    return clean;
  }

  for (const [key, value] of Object.entries(headers)) {
    if (SENSITIVE_KEY_REGEX.test(key)) {
      clean[key] = key.toLowerCase() === "authorization" && String(value).startsWith("Bearer ")
        ? "Bearer <REDACTED>"
        : "<REDACTED>";
    } else {
      clean[key] = String(value);
    }
  }

  return clean;
}

/**
 * Recursively masks sensitive fields in request or response payloads
 */
export function redactPayload<T>(payload: T): T {
  if (payload === null || payload === undefined) {
    return payload;
  }

  if (typeof payload === "string") {
    return payload.replace(/(EAAB[a-zA-Z0-9]+)/g, "<REDACTED_META_TOKEN>") as unknown as T;
  }

  if (Array.isArray(payload)) {
    return payload.map((item) => redactPayload(item)) as unknown as T;
  }

  if (typeof payload === "object") {
    if (typeof FormData !== "undefined" && payload instanceof FormData) {
      const summary: Record<string, string> = {};
      payload.forEach((value, key) => {
        if (SENSITIVE_KEY_REGEX.test(key)) {
          summary[key] = "<REDACTED>";
        } else if (typeof value === "object" && value && "name" in value) {
          const file = value as { name?: string; size?: number; type?: string };
          summary[key] = `[File: ${file.name || "blob"}, size: ${file.size || 0} bytes, type: ${file.type || "unknown"}]`;
        } else {
          summary[key] = String(value);
        }
      });
      return summary as unknown as T;
    }

    const cleanObj: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(payload as Record<string, unknown>)) {
      if (SENSITIVE_KEY_REGEX.test(key)) {
        cleanObj[key] = "<REDACTED>";
      } else {
        cleanObj[key] = redactPayload(val);
      }
    }
    return cleanObj as unknown as T;
  }

  return payload;
}

export interface LogRequestParams {
  method: string;
  url: string;
  headers?: HeadersInit | Record<string, string>;
  payload?: unknown;
  description?: string;
}

export interface LogResponseParams {
  method: string;
  url: string;
  status: number;
  statusText?: string;
  durationMs: number;
  payload?: unknown;
  description?: string;
}

export interface LogErrorParams {
  method: string;
  url: string;
  status?: number;
  statusText?: string;
  durationMs: number;
  error?: unknown;
  description?: string;
}

/**
 * Log outbound request to Meta Graph API
 */
export function logMetaAdsRequest(params: LogRequestParams): void {
  const { method, url, headers, payload, description } = params;
  const sanitizedUrl = redactUrl(url);
  const tag = description ? ` [${description}]` : "";

  console.log(`[Meta Ads API:Request] ${method.toUpperCase()} ${sanitizedUrl}${tag}`);

  if (headers) {
    const sanitizedHeaders = redactHeaders(headers);
    if (Object.keys(sanitizedHeaders).length > 0) {
      console.log(`[Meta Ads API:Request Headers]`, JSON.stringify(sanitizedHeaders, null, 2));
    }
  }

  if (payload !== undefined && payload !== null) {
    const sanitizedBody = redactPayload(payload);
    console.log(`[Meta Ads API:Request Payload]`, JSON.stringify(sanitizedBody, null, 2));
  }
}

/**
 * Log successful response from Meta Graph API
 */
export function logMetaAdsResponse(params: LogResponseParams): void {
  const { method, url, status, statusText = "", durationMs, payload, description } = params;
  const sanitizedUrl = redactUrl(url);
  const tag = description ? ` [${description}]` : "";

  console.log(
    `[Meta Ads API:Response] ${method.toUpperCase()} ${sanitizedUrl}${tag} ` +
    `[Status: ${status} ${statusText}, ${durationMs}ms]`
  );

  if (payload !== undefined && payload !== null) {
    const sanitizedBody = redactPayload(payload);
    console.log(`[Meta Ads API:Response Payload]`, JSON.stringify(sanitizedBody, null, 2));
  }
}

/**
 * Log error response or exception from Meta Graph API
 */
export function logMetaAdsError(params: LogErrorParams): void {
  const { method, url, status, statusText = "", durationMs, error, description } = params;
  const sanitizedUrl = redactUrl(url);
  const tag = description ? ` [${description}]` : "";
  const statusStr = status ? `[Status: ${status} ${statusText}, ${durationMs}ms]` : `[Failed after ${durationMs}ms]`;

  console.error(`[Meta Ads API:Error] ${method.toUpperCase()} ${sanitizedUrl}${tag} ${statusStr}`);

  if (error !== undefined && error !== null) {
    const sanitizedError = redactPayload(error);
    console.error(`[Meta Ads API:Error Details]`, JSON.stringify(sanitizedError, null, 2));
  }
}

export interface MetaAdsFetchOptions {
  url: string;
  method?: "GET" | "POST" | "DELETE" | "PATCH";
  accessToken?: string;
  headers?: Record<string, string>;
  body?: unknown;
  formData?: FormData;
  description?: string;
}

export interface MetaAdsFetchResult<T = any> {
  ok: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  data: T;
  error?: unknown;
}

/**
 * High-level fetch wrapper for Meta Ads API calls that logs requests,
 * measures round-trip latency, redacts secrets, and logs response/error payloads.
 */
export async function metaAdsFetch<T = any>(
  options: MetaAdsFetchOptions
): Promise<MetaAdsFetchResult<T>> {
  const {
    url,
    method = "GET",
    accessToken,
    headers = {},
    body,
    formData,
    description,
  } = options;

  const requestHeaders: Record<string, string> = { ...headers };
  if (accessToken) {
    requestHeaders["Authorization"] = `Bearer ${accessToken}`;
  }

  let requestBody: any = undefined;
  if (formData) {
    requestBody = formData;
  } else if (body !== undefined) {
    if (typeof body === "string") {
      requestBody = body;
    } else {
      requestBody = JSON.stringify(body);
      if (!requestHeaders["Content-Type"]) {
        requestHeaders["Content-Type"] = "application/json";
      }
    }
  }

  // Log outgoing request
  logMetaAdsRequest({
    method,
    url,
    headers: requestHeaders,
    payload: formData || body,
    description,
  });

  const startMs = Date.now();

  try {
    const response = await fetch(url, {
      method,
      headers: requestHeaders,
      body: requestBody,
    });

    const durationMs = Date.now() - startMs;
    const contentType = response.headers.get("content-type") || "";

    let responseData: any;
    if (contentType.includes("application/json")) {
      responseData = await response.json().catch(() => null);
    } else {
      const text = await response.text().catch(() => "");
      try {
        responseData = JSON.parse(text);
      } catch {
        responseData = text;
      }
    }

    if (response.ok && (!responseData || !responseData.error)) {
      logMetaAdsResponse({
        method,
        url,
        status: response.status,
        statusText: response.statusText,
        durationMs,
        payload: responseData,
        description,
      });

      return {
        ok: true,
        status: response.status,
        statusText: response.statusText,
        durationMs,
        data: responseData,
      };
    } else {
      const errorObj = responseData?.error || responseData;
      logMetaAdsError({
        method,
        url,
        status: response.status,
        statusText: response.statusText,
        durationMs,
        error: errorObj,
        description,
      });

      return {
        ok: false,
        status: response.status,
        statusText: response.statusText,
        durationMs,
        data: responseData,
        error: errorObj,
      };
    }
  } catch (err: unknown) {
    const durationMs = Date.now() - startMs;
    logMetaAdsError({
      method,
      url,
      durationMs,
      error: err instanceof Error ? { message: err.message, stack: err.stack } : err,
      description,
    });
    throw err;
  }
}
