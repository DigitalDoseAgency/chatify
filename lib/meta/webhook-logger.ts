/**
 * Senior Developer Grade Structured Webhook & Message Worker Logger
 * Provides high-visibility diagnostic tracing for Meta WhatsApp Cloud API webhooks.
 */

export interface WebhookLogContext {
  wamid?: string;
  from?: string;
  type?: string;
  userId?: string;
  conversationId?: number | string | null;
  phoneNumberId?: string;
  wabaId?: string;
  [key: string]: unknown;
}

/**
 * Mask sensitive phone numbers for production privacy compliance (e.g. "+1555****567")
 */
export function maskPhoneNumber(phone?: string | null): string {
  if (!phone) return "N/A";
  const clean = String(phone).trim();
  if (clean.length <= 4) return clean;
  const start = clean.slice(0, Math.min(4, Math.floor(clean.length / 2)));
  const end = clean.slice(-Math.min(3, Math.floor(clean.length / 2)));
  return `${start}****${end}`;
}

export class WebhookLogger {
  private static formatTime(): string {
    return new Date().toISOString();
  }

  /**
   * Log incoming raw webhook envelope immediately upon HTTP receipt.
   * In production, sanitizes personal numbers and message bodies to protect OTPs/PII.
   */
  public static logIncomingEnvelope(
    payload: any,
    signatureInfo: { valid: boolean; present: boolean }
  ): void {
    const time = this.formatTime();
    const objectType = payload?.object || "unknown";
    const entries = Array.isArray(payload?.entry) ? payload.entry : [];
    const isProd = process.env.NODE_ENV === "production";

    let totalMessages = 0;
    let totalStatuses = 0;
    const fields = new Set<string>();
    const wabaIds = new Set<string>();

    for (const entry of entries) {
      if (entry?.id) wabaIds.add(String(entry.id));
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        if (change?.field) fields.add(String(change.field));
        const val = change?.value;
        if (Array.isArray(val?.messages)) totalMessages += val.messages.length;
        if (Array.isArray(val?.statuses)) totalStatuses += val.statuses.length;
      }
    }

    const fieldList = Array.from(fields).join(", ") || "none";
    const wabaList = Array.from(wabaIds).join(", ") || "none";

    console.log(
      `\n┌─────────────────────────────────────────────────────────────────────────────┐\n` +
      `│ [META WEBHOOK INBOUND EVENT RECEIVED] ${time}\n` +
      `├─────────────────────────────────────────────────────────────────────────────┤\n` +
      `│ Signature Valid: ${signatureInfo.valid ? "YES (HMAC verified)" : signatureInfo.present ? "FAILED (Mismatch)" : "SKIPPED (No secret)"}\n` +
      `│ Object Type:     ${objectType}\n` +
      `│ WABA ID(s):      ${wabaList}\n` +
      `│ Subscribed Fields: ${fieldList}\n` +
      `│ Payload Summary: ${totalMessages} inbound message(s), ${totalStatuses} delivery receipt(s)\n` +
      `└─────────────────────────────────────────────────────────────────────────────┘`
    );

    // Full pretty-printed JSON payload for developer diagnostics (sanitized in production)
    try {
      if (isProd) {
        const sanitized = JSON.parse(JSON.stringify(payload, (key, value) => {
          if (key === "from" || key === "wa_id" || key === "recipient_id") {
            return maskPhoneNumber(value);
          }
          if (key === "body" && typeof value === "string") {
            return `[REDACTED_TEXT_LEN_${value.length}]`;
          }
          return value;
        }));
        console.log(`[Meta Webhook:RawPayload (Production Sanitized)]:\n${JSON.stringify(sanitized, null, 2)}`);
      } else {
        console.log(`[Meta Webhook:RawPayload]:\n${JSON.stringify(payload, null, 2)}`);
      }
    } catch {
      console.log(`[Meta Webhook:RawPayload]: [Circular or unstringifiable payload]`, payload);
    }
  }

  /**
   * Log tenant business credentials matching
   */
  public static logTenantResolution(
    status: "MATCHED" | "UNMAPPED",
    details: {
      phoneNumberId?: string;
      wabaId?: string;
      userId?: string;
      businessName?: string;
      field?: string;
    }
  ): void {
    const time = this.formatTime();
    if (status === "MATCHED") {
      console.log(
        `[${time}] [Meta Webhook:Tenant] Matched credentials for Phone ID: ${details.phoneNumberId || "N/A"} ` +
        `-> User ID: "${details.userId}" (Business: "${details.businessName || "Unnamed"}")`
      );
    } else {
      console.warn(
        `[${time}] [Meta Webhook:Tenant Warning] Unmapped credentials for Phone ID: ${details.phoneNumberId || "N/A"}, ` +
        `WABA ID: ${details.wabaId || "N/A"}, Field: "${details.field || "N/A"}"`
      );
    }
  }

  /**
   * Log WABA lifecycle event (quality updates, name updates, template reclassification)
   */
  public static logLifecycleEvent(
    field: string,
    userId: string,
    details: Record<string, unknown>
  ): void {
    const time = this.formatTime();
    console.log(
      `[${time}] [Meta Webhook:Lifecycle] Field: "${field}" for User ID: "${userId}"\n` +
      `  Data: ${JSON.stringify(details)}`
    );
  }

  /**
   * Log message intake initiation
   */
  public static logMessageStart(
    wamid: string,
    details: {
      from: string;
      customer?: string;
      isEcho?: boolean;
      type: string;
      timestamp?: string;
      profileName?: string | null;
      userId?: string;
    }
  ): void {
    const time = this.formatTime();
    const isProd = process.env.NODE_ENV === "production";
    const senderDisplay = isProd ? maskPhoneNumber(details.from) : details.from;
    const customerDisplay = isProd && details.customer ? maskPhoneNumber(details.customer) : details.customer;

    console.log(
      `\n── [Meta Webhook Message Pipeline] Start processing ${details.isEcho ? "outbound echo" : "inbound"} message ──\n` +
      `  Time:         ${time}\n` +
      `  WAMID:        ${wamid}\n` +
      `  Sender:       ${senderDisplay}${details.profileName ? ` ("${details.profileName}")` : ""}\n` +
      (customerDisplay ? `  Customer:     ${customerDisplay}\n` : "") +
      `  Message Type: ${details.type}\n` +
      `  Meta Epoch:   ${details.timestamp || "N/A"}\n` +
      `  Tenant User:  ${details.userId || "N/A"}`
    );
  }

  /**
   * Safe diagnostic inspection for incoming WhatsApp messages (Step 2 compliance)
   */
  public static logInboundMessageDiagnostics(params: {
    field: string;
    phoneNumberId?: string;
    messagingProduct?: string;
    messageId?: string;
    from?: string;
    type?: string;
    hasTextBody: boolean;
    textLength?: number;
    errors?: Array<any>;
  }): void {
    const isProd = process.env.NODE_ENV === "production";
    const maskedFrom = isProd ? maskPhoneNumber(params.from) : params.from || "N/A";
    const time = this.formatTime();

    console.log(
      `[${time}] [Meta Webhook:Inbound Diagnostics]\n` +
      `  Field:              ${params.field}\n` +
      `  Phone Number ID:    ${params.phoneNumberId || "N/A"}\n` +
      `  Messaging Product:  ${params.messagingProduct || "whatsapp"}\n` +
      `  Message ID (WAMID): ${params.messageId || "N/A"}\n` +
      `  From:               ${maskedFrom}\n` +
      `  Detected Type:      ${params.type || "unknown"}\n` +
      `  Has Text Body:      ${params.hasTextBody ? "YES" : "NO"}` +
      (params.hasTextBody && !isProd ? ` (Length: ${params.textLength})` : "") +
      (params.errors && params.errors.length > 0 ? `\n  Errors:             ${JSON.stringify(params.errors)}` : "")
    );
  }

  /**
   * Log individual message pipeline stage breadcrumbs
   */
  public static logPipelineStep(
    stepName: string,
    wamid: string,
    details?: Record<string, unknown>
  ): void {
    const time = this.formatTime();
    const detailStr = details && Object.keys(details).length > 0 ? ` | ${JSON.stringify(details)}` : "";
    console.log(`[${time}] [Meta Webhook Worker:Step] [${stepName}] WAMID: ${wamid}${detailStr}`);
  }

  /**
   * Log message status delivery receipts
   */
  public static logStatusReceipt(
    wamid: string,
    details: {
      status: string;
      recipientId: string;
      recipientUserId?: string;
      errorCode?: string;
      errorMessage?: string;
      pricingCategory?: string;
      conversationOrigin?: string;
    }
  ): void {
    const time = this.formatTime();
    const isFailure = details.status === "failed";
    const prefix = isFailure ? `[Meta Webhook:Status Receipt ERROR]` : `[Meta Webhook:Status Receipt]`;
    const logFn = isFailure ? console.error : console.log;

    logFn(
      `[${time}] ${prefix} WAMID: ${wamid} -> Status: "${details.status.toUpperCase()}"\n` +
      `  Recipient:           ${details.recipientId}${details.recipientUserId ? ` (BSUID: ${details.recipientUserId})` : ""}\n` +
      `  Pricing Category:    ${details.pricingCategory || "N/A"}\n` +
      `  Conversation Origin: ${details.conversationOrigin || "N/A"}` +
      (isFailure ? `\n  Error Code:          ${details.errorCode || "N/A"}\n  Error Reason:        ${details.errorMessage || "N/A"}` : "")
    );
  }

  /**
   * Log async flow router worker dispatch and outcome
   */
  public static logRoutingWorker(
    status: "DISPATCHED" | "SUCCESS" | "FAILED" | "SKIPPED",
    wamid: string,
    details: {
      conversationId: number;
      customerPhone?: string;
      reason?: string;
      outcome?: any;
      error?: unknown;
    }
  ): void {
    const time = this.formatTime();
    if (status === "DISPATCHED") {
      console.log(
        `[${time}] [Meta Webhook Worker:Routing] Dispatched downstream flow routing for WAMID: ${wamid} ` +
        `(Conv ID: ${details.conversationId}, Phone: ${details.customerPhone || "N/A"})`
      );
    } else if (status === "SKIPPED") {
      console.log(
        `[${time}] [Meta Webhook Worker:Routing SKIPPED] WAMID: ${wamid} ` +
        `(Conv ID: ${details.conversationId}, Reason: ${details.reason || "Skipped"})`
      );
    } else if (status === "SUCCESS") {
      console.log(
        `[${time}] [Meta Webhook Worker:Routing Completed] WAMID: ${wamid} ` +
        `-> Action: "${details.outcome?.action || "no_action"}"` +
        (details.outcome?.flowId ? ` (Flow ID: ${details.outcome.flowId})` : "")
      );
    } else {
      const err = details.error as Error;
      console.error(
        `[${time}] [Meta Webhook Worker:Routing FAILED] WAMID: ${wamid} ` +
        `(Conv ID: ${details.conversationId})\n` +
        `  Error: ${err?.message || String(details.error)}\n` +
        `  Stack: ${err?.stack || "N/A"}`
      );
    }
  }

  /**
   * Log background media download worker
   */
  public static logMediaWorker(
    status: "START" | "SUCCESS" | "FAILED",
    mediaId: string,
    details: {
      wamid: string;
      mimeType?: string;
      url?: string;
      error?: unknown;
    }
  ): void {
    const time = this.formatTime();
    if (status === "START") {
      console.log(`[${time}] [Meta Webhook Worker:Media] Downloading media ID "${mediaId}" for WAMID: ${details.wamid}...`);
    } else if (status === "SUCCESS") {
      console.log(
        `[${time}] [Meta Webhook Worker:Media Downloaded] Media ID "${mediaId}" for WAMID: ${details.wamid} ` +
        `-> Saved URL: ${details.url} (${details.mimeType || "unknown mime"})`
      );
    } else {
      const err = details.error as Error;
      console.warn(
        `[${time}] [Meta Webhook Worker:Media FAILED] Media ID "${mediaId}" for WAMID: ${details.wamid}\n` +
        `  Error: ${err?.message || String(details.error)}`
      );
    }
  }

  /**
   * Log high-visibility failure box for any step in the webhook processing pipeline
   */
  public static logPipelineError(
    failedStage: string,
    context: WebhookLogContext,
    error: unknown
  ): void {
    const time = this.formatTime();
    const err = error instanceof Error ? error : new Error(String(error));

    console.error(
      `\n╔═════════════════════════════════════════════════════════════════════════════╗\n` +
      `║ [META WEBHOOK WORKER PIPELINE FAILURE]                                      ║\n` +
      `╠═════════════════════════════════════════════════════════════════════════════╣\n` +
      `║ Timestamp:          ${time}\n` +
      `║ Failed Stage:       ${failedStage}\n` +
      `║ WAMID:              ${context.wamid || "N/A"}\n` +
      `║ Sender Phone:       ${context.from || "N/A"}\n` +
      `║ Message Type:       ${context.type || "N/A"}\n` +
      `║ Tenant User ID:     ${context.userId || "N/A"}\n` +
      `║ Conversation ID:    ${context.conversationId || "N/A"}\n` +
      `║ Phone Number ID:    ${context.phoneNumberId || "N/A"}\n` +
      `║ Error Name:         ${err.name}\n` +
      `║ Error Message:      ${err.message}\n` +
      `╠─────────────────────────────────────────────────────────────────────────────╢\n` +
      `║ Stack Trace:\n` +
      `${err.stack || "  No stack trace available"}\n` +
      `╚═════════════════════════════════════════════════════════════════════════════╝\n`
    );
  }
}
