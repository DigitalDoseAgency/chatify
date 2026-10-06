import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import { WebhookLogger } from "@/lib/meta/webhook-logger";

describe("Senior Developer WebhookLogger Diagnostic Suite (TDD)", () => {
  let logSpy: any;
  let warnSpy: any;
  let errorSpy: any;

  beforeEach(() => {
    logSpy = spyOn(console, "log").mockImplementation(() => {});
    warnSpy = spyOn(console, "warn").mockImplementation(() => {});
    errorSpy = spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    logSpy.mockRestore();
    warnSpy.mockRestore();
    errorSpy.mockRestore();
  });

  it("logs incoming webhook envelope with executive summary and formatted JSON payload", () => {
    const payload = {
      object: "whatsapp_business_account",
      entry: [
        {
          id: "waba-999",
          changes: [
            {
              field: "messages",
              value: {
                messages: [{ id: "wamid.123", from: "15551234567", type: "text" }],
                statuses: [{ id: "wamid.456", status: "delivered" }],
              },
            },
          ],
        },
      ],
    };

    WebhookLogger.logIncomingEnvelope(payload, { valid: true, present: true });

    expect(logSpy).toHaveBeenCalled();
    const calls = logSpy.mock.calls.map((c: any[]) => c.join(" "));
    const summaryCall = calls.find((c: string) => c.includes("[META WEBHOOK INBOUND EVENT RECEIVED]"));
    expect(summaryCall).toBeDefined();
    expect(summaryCall).toContain("Signature Valid: YES");
    expect(summaryCall).toContain("WABA ID(s):      waba-999");
    expect(summaryCall).toContain("1 inbound message(s), 1 delivery receipt(s)");

    const payloadCall = calls.find((c: string) => c.includes("[Meta Webhook:RawPayload]:"));
    expect(payloadCall).toBeDefined();
    expect(payloadCall).toContain("wamid.123");
  });

  it("logs tenant resolution matched and unmapped warnings", () => {
    WebhookLogger.logTenantResolution("MATCHED", {
      phoneNumberId: "phone-123",
      userId: "user-456",
      businessName: "Acme Corp",
    });
    expect(logSpy).toHaveBeenCalled();
    expect(logSpy.mock.calls[0][0]).toContain("Matched credentials for Phone ID: phone-123");

    WebhookLogger.logTenantResolution("UNMAPPED", {
      phoneNumberId: "phone-unknown",
      wabaId: "waba-unknown",
      field: "messages",
    });
    expect(warnSpy).toHaveBeenCalled();
    expect(warnSpy.mock.calls[0][0]).toContain("Unmapped credentials for Phone ID: phone-unknown");
  });

  it("logs message start and pipeline steps with breadcrumbs", () => {
    WebhookLogger.logMessageStart("wamid.test.1", {
      from: "15551234567",
      type: "text",
      profileName: "Alice",
      userId: "user-1",
    });
    expect(logSpy).toHaveBeenCalled();
    const startStr = logSpy.mock.calls[0][0];
    expect(startStr).toContain("wamid.test.1");
    expect(startStr).toContain("Alice");

    WebhookLogger.logPipelineStep("DEDUPLICATION", "wamid.test.1", { status: "new" });
    expect(logSpy.mock.calls[1][0]).toContain("[DEDUPLICATION]");
    expect(logSpy.mock.calls[1][0]).toContain("wamid.test.1");
  });

  it("logs status receipts including failures with error reasons", () => {
    WebhookLogger.logStatusReceipt("wamid.out.1", {
      status: "delivered",
      recipientId: "15551234567",
      pricingCategory: "utility",
    });
    expect(logSpy).toHaveBeenCalled();
    expect(logSpy.mock.calls[0][0]).toContain("DELIVERED");

    WebhookLogger.logStatusReceipt("wamid.out.2", {
      status: "failed",
      recipientId: "15551234567",
      errorCode: "131047",
      errorMessage: "Service window expired",
    });
    expect(errorSpy).toHaveBeenCalled();
    expect(errorSpy.mock.calls[0][0]).toContain("FAILED");
    expect(errorSpy.mock.calls[0][0]).toContain("131047");
  });

  it("logs high-visibility pipeline failure boxes with stage and stack trace", () => {
    const error = new Error("Database deadlock during message insertion");
    WebhookLogger.logPipelineError(
      "DB_PERSISTENCE",
      {
        wamid: "wamid.err.1",
        from: "15551234567",
        type: "image",
        userId: "user-99",
        conversationId: 501,
      },
      error
    );

    expect(errorSpy).toHaveBeenCalled();
    const errorBox = errorSpy.mock.calls[0][0];
    expect(errorBox).toContain("[META WEBHOOK WORKER PIPELINE FAILURE]");
    expect(errorBox).toContain("Failed Stage:       DB_PERSISTENCE");
    expect(errorBox).toContain("WAMID:              wamid.err.1");
    expect(errorBox).toContain("Database deadlock during message insertion");
    expect(errorBox).toContain("Stack Trace:");
  });
});
