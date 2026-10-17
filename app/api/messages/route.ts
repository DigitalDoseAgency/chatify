import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { deleteMessagesByIds } from "@/lib/db/queries";
import { emitMessagesDeleted } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

export async function DELETE(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tenantUserId = getEffectiveUserId(user);
    const body = await req.json().catch(() => ({}));
    const { messageIds, conversationId } = body;

    if (!Array.isArray(messageIds) || messageIds.length === 0) {
      return NextResponse.json(
        { error: "No message IDs provided for deletion" },
        { status: 400 }
      );
    }

    // Sanitize message IDs
    const validMessageIds = messageIds.filter(
      (id): id is string => typeof id === "string" && id.trim().length > 0
    );

    if (validMessageIds.length === 0) {
      return NextResponse.json(
        { error: "Invalid message IDs provided" },
        { status: 400 }
      );
    }

    const convId = conversationId ? parseInt(String(conversationId), 10) : undefined;

    const { deletedCount, remainingLastMessage } = await deleteMessagesByIds(
      validMessageIds,
      tenantUserId,
      convId && !isNaN(convId) ? convId : undefined
    );

    if (deletedCount > 0 && convId && !isNaN(convId)) {
      try {
        emitMessagesDeleted(tenantUserId, convId, validMessageIds);
      } catch (socketErr) {
        console.warn("[DELETE /api/messages Socket Warning]:", socketErr);
      }
    }

    return NextResponse.json({
      success: true,
      message: `${deletedCount} message(s) deleted successfully.`,
      deletedCount,
      deletedMessageIds: validMessageIds,
      remainingLastMessage,
    });
  } catch (err: unknown) {
    const errorMsg =
      err instanceof Error ? err.message : "Failed to delete messages.";
    console.error("[DELETE /api/messages Error]:", err);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
