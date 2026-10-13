import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getConversationById, deleteConversation } from "@/lib/db/queries";
import { emitConversationDeleted } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

export async function DELETE(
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

    // 1. Verify existence and tenant isolation
    const conversation = await getConversationById(conversationId, tenantUserId);
    if (!conversation) {
      return NextResponse.json(
        { error: "Conversation not found or unauthorized" },
        { status: 404 }
      );
    }

    // 2. Delete conversation record and all cascaded messages from database
    const success = await deleteConversation(conversationId, tenantUserId);
    if (!success) {
      return NextResponse.json(
        { success: false, error: "Failed to delete conversation from database." },
        { status: 500 }
      );
    }

    // 3. Broadcast real-time deletion across active clients and background workers
    try {
      emitConversationDeleted(tenantUserId, conversationId);
    } catch (socketErr) {
      console.warn("[DELETE /api/conversations/[id]] Socket emit warning:", socketErr);
    }

    return NextResponse.json({
      success: true,
      message: "Chat and all associated messages were deleted successfully from the database.",
      deletedConversationId: conversationId,
    });
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : "Failed to delete conversation.";
    console.error("[DELETE /api/conversations/[id] Error]:", err);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
