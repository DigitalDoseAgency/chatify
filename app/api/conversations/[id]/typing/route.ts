import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  getConversationById,
  getLastInboundMessage,
  getBusinessCredentialsByUserId,
} from "@/lib/db/queries";
import {
  sendWhatsAppTypingIndicator,
  isCustomerServiceWindowActive,
} from "@/lib/meta/whatsapp-messaging";
import { emitAgentTyping } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

export async function POST(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const conversationId = parseInt(id, 10);

    if (isNaN(conversationId)) {
      return NextResponse.json(
        { error: "Invalid conversation ID" },
        { status: 400 }
      );
    }

    const tenantUserId = getEffectiveUserId(user);

    // 1. Verify conversation access
    const conversation = await getConversationById(conversationId, user.id);
    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found or unauthorized" },
        { status: 404 }
      );
    }

    // 2. Resolve latest inbound message to attach typing indicator
    const lastInbound = await getLastInboundMessage(conversationId);
    if (!lastInbound || !lastInbound.metaMessageId) {
      return NextResponse.json(
        { error: "No incoming message found to attach typing indicator" },
        { status: 400 }
      );
    }

    // 3. Verify WhatsApp 24-hour Customer Service Window
    const windowStatus = isCustomerServiceWindowActive(lastInbound.createdAt);
    if (!windowStatus.isActive) {
      return NextResponse.json(
        { error: "Customer service window expired. Typing indicators not permitted." },
        { status: 400 }
      );
    }

    // 4. Retrieve Meta WhatsApp business credentials
    const credential = await getBusinessCredentialsByUserId(tenantUserId);
    if (!credential?.phoneNumberId || !credential?.accessToken) {
      return NextResponse.json(
        { error: "WhatsApp business credentials missing" },
        { status: 400 }
      );
    }

    // 5. Dispatch typing indicator to Meta Cloud API
    const typingSuccess = await sendWhatsAppTypingIndicator({
      phoneNumberId: credential.phoneNumberId,
      accessToken: credential.accessToken,
      messageId: lastInbound.metaMessageId,
    });

    if (!typingSuccess) {
      console.warn(
        `[Typing Route Warning]: Meta rejected typing indicator for conversation #${conversationId}`
      );
    }

    // 6. Broadcast internal real-time typing presence to other agents in this conversation
    const agentDisplayName = user.username || "Agent";
    emitAgentTyping(user.id, conversationId, agentDisplayName);

    return NextResponse.json({ success: typingSuccess });
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : "Failed to send typing indicator.";
    console.error("[POST /api/conversations/[id]/typing Error]:", err);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
