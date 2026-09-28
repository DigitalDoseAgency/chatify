import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { getConversationById } from "@/lib/db/queries/conversations";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { sendWhatsAppConversionEvent } from "@/lib/meta/conversions";
import { createMessage } from "@/lib/db/queries/messages";
import { emitNewMessage } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/conversions
 * Dispatches a downstream conversion event to Meta Conversions API (CAPI) for Business Messaging.
 */
export async function POST(req: NextRequest) {
  try {
    const { user, tenantUserId } = await requirePermission("live_chats");

    const body = await req.json().catch(() => ({}));
    const conversationId = Number(body.conversationId);
    const eventName = (body.eventName || "Lead").trim();
    const value = typeof body.value === "number" ? body.value : body.value ? Number(body.value) : undefined;
    const currency = (body.currency || "USD").trim();
    const orderId = body.orderId ? String(body.orderId).trim() : undefined;
    const customData = body.customData && typeof body.customData === "object" ? body.customData : {};

    if (!conversationId || isNaN(conversationId)) {
      return NextResponse.json(
        { success: false, error: "Valid conversationId is required." },
        { status: 400 }
      );
    }

    // 1. Fetch conversation
    const conversation = await getConversationById(conversationId, tenantUserId);
    if (!conversation) {
      return NextResponse.json(
        { success: false, error: "Conversation not found." },
        { status: 404 }
      );
    }

    // 2. Fetch business credentials
    const credential = await getBusinessCredentialsByUserId(tenantUserId);
    if (!credential || !credential.accessToken) {
      return NextResponse.json(
        { success: false, error: "No active WhatsApp Business credentials found." },
        { status: 400 }
      );
    }

    if (!credential.metaDatasetId) {
      return NextResponse.json(
        {
          success: false,
          error: "Meta Dataset ID is not configured. Please open WhatsApp Profile Settings and enter your Meta Dataset (Pixel) ID for CAPI.",
        },
        { status: 400 }
      );
    }

    // 3. Dispatch to Meta CAPI
    const capiResult = await sendWhatsAppConversionEvent({
      datasetId: credential.metaDatasetId,
      accessToken: credential.accessToken,
      eventName,
      phoneE164: conversation.customerPhoneNumber,
      ctwaClid: conversation.ctwaClid || undefined,
      value,
      currency,
      orderId,
      customData,
    });

    if (!capiResult.success) {
      return NextResponse.json(
        {
          success: false,
          error: capiResult.error || "Meta CAPI dispatch failed.",
          code: capiResult.code,
        },
        { status: 400 }
      );
    }

    // 4. Record conversion event in chat history as system record
    const eventSummary = value
      ? `${eventName} (${currency} ${value})`
      : eventName;

    const systemMessage = await createMessage({
      conversationId: conversation.id,
      contactId: conversation.contactId || null,
      businessId: tenantUserId,
      direction: "outbound",
      messageType: "system",
      content: `Conversion event [${eventSummary}] successfully reported to Meta Conversions API (CAPI)${
        conversation.ctwaClid ? " with Click ID attribution" : ""
      }.`,
      status: "delivered",
      metadata: {
        isConversionEvent: true,
        eventName,
        value,
        currency,
        orderId,
        ctwaClid: conversation.ctwaClid || null,
        fbtraceId: capiResult.fbtraceId,
        reportedBy: user.email || user.username,
        reportedAt: new Date().toISOString(),
      },
    });

    // Broadcast system message to chat
    emitNewMessage(tenantUserId, conversation.id, {
      ...systemMessage,
      contactName: conversation.contactName,
    });

    return NextResponse.json({
      success: true,
      eventsReceived: capiResult.eventsReceived,
      fbtraceId: capiResult.fbtraceId,
      eventName,
      ctwaClidUsed: Boolean(conversation.ctwaClid),
    });
  } catch (err: unknown) {
    console.error("[CAPI API Route Error]:", err);
    return NextResponse.json(
      {
        success: false,
        error: err instanceof Error ? err.message : "Internal Server Error",
      },
      { status: 500 }
    );
  }
}
