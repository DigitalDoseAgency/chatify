import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getTicketById, addTicketMessage } from "@/lib/db/queries/tickets";
import { createTicketMessageSchema } from "@/lib/validations/tickets";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id: ticketId } = await props.params;

    // Verify ticket ownership
    const ticket = await getTicketById(ticketId, user.id);
    if (!ticket) {
      return NextResponse.json(
        { success: false, error: "Support ticket not found" },
        { status: 404 }
      );
    }

    const body = await req.json();
    const parsed = createTicketMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid message content",
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const { message, attachments } = parsed.data;

    const newMessage = await addTicketMessage({
      ticketId,
      senderId: user.id,
      senderRole: "user",
      message,
      attachments: attachments || [],
      isInternalNote: false, // Users never post internal notes
    });

    return NextResponse.json(
      {
        success: true,
        data: newMessage,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("[POST /api/tickets/[id]/messages] Error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
