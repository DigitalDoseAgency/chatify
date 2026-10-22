import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/billing/razorpay";
import { recordWebhookEvent } from "@/lib/db/queries/subscriptions";
import { enqueueBillingWebhookEvent } from "@/bullmq/billing-queue";
import { processBillingEvent } from "@/bullmq/billing-worker";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const startTime = Date.now();
  const signature = request.headers.get("x-razorpay-signature") || "";
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (!secret) {
    console.error("[Razorpay Webhook] RAZORPAY_WEBHOOK_SECRET is not configured.");
    return NextResponse.json(
      { error: "Webhook secret unconfigured." },
      { status: 500 }
    );
  }

  // 1. Read raw body as text for cryptographic HMAC verification
  const rawBody = await request.text();
  const isValid = verifyRazorpayWebhookSignature(rawBody, signature, secret);

  if (!isValid) {
    console.warn("[Razorpay Webhook] Invalid webhook signature received.");
    return NextResponse.json(
      { error: "Invalid webhook signature." },
      { status: 400 }
    );
  }

  // 2. Parse event payload
  let eventPayload: any;
  try {
    eventPayload = JSON.parse(rawBody);
  } catch (err) {
    return NextResponse.json(
      { error: "Malformed JSON payload." },
      { status: 400 }
    );
  }

  const eventId: string = eventPayload?.id || `evt_${Date.now()}`;
  const eventType: string = eventPayload?.event || "unknown";

  // 3. Atomic Idempotency Check in PostgreSQL
  try {
    const isNew = await recordWebhookEvent({
      id: eventId,
      provider: "razorpay",
      eventType,
      status: "pending",
      payload: eventPayload,
    });

    if (!isNew) {
      console.log(`[Razorpay Webhook] Duplicate event rejected: ${eventId} (${eventType})`);
      return NextResponse.json({
        received: true,
        duplicate: true,
        eventId,
      });
    }
  } catch (dbErr) {
    console.error("[Razorpay Webhook] DB error recording event idempotency:", dbErr);
    // If DB check fails unexpectedly, we still don't want to crash Razorpay
    return NextResponse.json(
      { error: "Database error during deduplication." },
      { status: 500 }
    );
  }

  // 4. Enqueue to BullMQ for asynchronous background processing
  const jobData = {
    eventId,
    eventType,
    payload: eventPayload,
    receivedAt: new Date().toISOString(),
  };

  try {
    await enqueueBillingWebhookEvent(jobData);
  } catch (queueErr) {
    console.warn(
      `[Razorpay Webhook] BullMQ enqueue failed (${queueErr}), running in-process fallback.`
    );
    // Background execution fallback without blocking HTTP 200 response
    void processBillingEvent(jobData).catch((err) =>
      console.error("[Razorpay Webhook] In-process fallback error:", err)
    );
  }

  const durationMs = Date.now() - startTime;
  console.log(`[Razorpay Webhook] Event ${eventId} (${eventType}) accepted in ${durationMs}ms`);

  return NextResponse.json({
    received: true,
    eventId,
    eventType,
    durationMs,
  });
}
