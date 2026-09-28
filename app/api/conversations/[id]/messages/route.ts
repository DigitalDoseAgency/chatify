import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  getConversationById,
  getMessagesByConversationId,
  getLastInboundMessage,
} from "@/lib/db/queries";
import { isCustomerServiceWindowActive } from "@/lib/meta/whatsapp-messaging";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tenantUserId = getEffectiveUserId(user);

    const { id } = await params;
    const conversationId = parseInt(id, 10);

    if (isNaN(conversationId)) {
      return NextResponse.json(
        { error: "Invalid conversation ID" },
        { status: 400 }
      );
    }

    const conversation = await getConversationById(conversationId, tenantUserId);
    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found or unauthorized" },
        { status: 404 }
      );
    }

    // Parse pagination query
    const searchParams = req.nextUrl?.searchParams ?? new URL(req.url, "http://localhost").searchParams;
    const limit = Math.min(parseInt(searchParams.get("limit") || "50", 10), 100);
    const beforeStr = searchParams.get("before");
    const beforeCreatedAt = beforeStr ? new Date(beforeStr) : undefined;

    // Fetch messages
    const messageList = await getMessagesByConversationId(
      conversationId,
      tenantUserId,
      {
        limit,
        beforeCreatedAt,
      }
    );

    // Determine Customer Service Window state
    const lastInbound = await getLastInboundMessage(conversationId);
    const standardWindowState = isCustomerServiceWindowActive(lastInbound?.createdAt);

    let isWindowActive = standardWindowState.isActive;
    let hoursRemaining = standardWindowState.hoursRemaining;
    let isFreeWindow = false;

    // Check if 72-hour Click to WhatsApp (CTWA) ad free conversation window is active
    if (conversation.isFreeWindowActive && conversation.freeWindowExpiresAt) {
      const freeExpiresTime = new Date(conversation.freeWindowExpiresAt).getTime();
      const now = Date.now();
      if (freeExpiresTime > now) {
        isWindowActive = true;
        isFreeWindow = true;
        hoursRemaining = Math.max(1, Math.round((freeExpiresTime - now) / (1000 * 60 * 60)));
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        conversation,
        messages: messageList,
        customerServiceWindow: {
          isActive: isWindowActive,
          hoursRemaining,
          lastInboundAt: lastInbound?.createdAt || null,
          isFreeWindow,
          freeWindowExpiresAt: conversation.freeWindowExpiresAt || null,
        },
      },
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to load messages.";
    console.error("[GET /api/conversations/[id]/messages Error]:", err);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
