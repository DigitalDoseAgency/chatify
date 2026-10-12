import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  resetConversationUnread,
  getConversationById,
  getLastInboundMessage,
  getBusinessCredentialsByUserId,
  markInboundMessagesAsRead,
} from "@/lib/db/queries";
import { markWhatsAppMessageAsRead } from "@/lib/meta/whatsapp-messaging";
import { emitConversationRead, emitConversationUpdated } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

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

    // 2. Dispatch WhatsApp mark-as-read receipt to Meta Cloud API (if within 30 days)
    const lastInbound = await getLastInboundMessage(conversationId);
    if (lastInbound && lastInbound.metaMessageId) {
      const createdAtTime = lastInbound.createdAt ? new Date(lastInbound.createdAt).getTime() : 0;
      const isWithin30Days = createdAtTime > 0 && Date.now() - createdAtTime <= THIRTY_DAYS_MS;

      if (isWithin30Days) {
        const credential = await getBusinessCredentialsByUserId(tenantUserId);
        if (credential?.phoneNumberId && credential?.accessToken) {
          markWhatsAppMessageAsRead({
            phoneNumberId: credential.phoneNumberId,
            accessToken: credential.accessToken,
            messageId: lastInbound.metaMessageId,
          })
            .then((res) => {
              if (!res.success) {
                console.warn(
                  `[Meta Read Receipt]: Meta rejected mark-as-read for ${lastInbound.metaMessageId}. Error ${res.errorCode}: ${res.errorMessage}`
                );
              }
            })
            .catch((err) => {
              console.warn("[MarkRead Meta Warning]:", err);
            });
        }
      } else {
        console.info(
          `[Meta Read Receipt]: Inbound message ${lastInbound.metaMessageId} is older than 30 days. Skipping Meta API call.`
        );
      }
    }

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
