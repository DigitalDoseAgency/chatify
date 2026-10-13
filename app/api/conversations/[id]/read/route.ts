import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  resetConversationUnread,
  getConversationById,
  markInboundMessagesAsRead,
} from "@/lib/db/queries";
import { emitConversationRead, emitConversationUpdated } from "@/lib/socket/server";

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

    const success = await resetConversationUnread(conversationId, tenantUserId);
    if (!success) {
      console.warn(`[Chat Read]: Conversation #${conversationId} not found or unauthorized for user ${tenantUserId}`);
      return NextResponse.json(
        { error: "Conversation not found or unauthorized" },
        { status: 404 }
      );
    }

    // 1. Cascade read status across all unread inbound messages in the database
    markInboundMessagesAsRead(conversationId).catch((cascadeErr) => {
      console.warn(`[Chat Read]: Cascade inbound messages error for conv #${conversationId}:`, cascadeErr);
    });

    // 2. Broadcast real-time read event
    emitConversationRead(user.id, conversationId);

    const updatedConv = await getConversationById(conversationId, user.id);
    if (updatedConv) {
      emitConversationUpdated(user.id, updatedConv as unknown as Record<string, unknown>);
    }

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to mark conversation as read.";
    console.error("[POST /api/conversations/[id]/read Error]:", err);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
