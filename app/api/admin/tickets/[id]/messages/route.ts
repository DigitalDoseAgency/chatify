import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { addTicketMessage } from "@/lib/db/queries/tickets";
import { createTicketMessageSchema } from "@/lib/validations/tickets";

export const dynamic = "force-dynamic";

export async function POST(
  req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const adminUser = await requireAdmin();
    if (adminUser.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden: Only administrators can post replies or internal notes on support tickets" },
        { status: 403 }
      );
    }
    const { id: ticketId } = await props.params;
    const body = await req.json();

    const parsed = createTicketMessageSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid message data",
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const { message, attachments, isInternalNote } = parsed.data;

    const newMessage = await addTicketMessage({
      ticketId,
      senderId: adminUser.id,
      senderRole: "admin",
      message,
      attachments: attachments || [],
      isInternalNote: Boolean(isInternalNote),
    });

    return NextResponse.json({
      success: true,
      data: newMessage,
    });
  } catch (error: unknown) {
    console.error("[POST /api/admin/tickets/[id]/messages] Error:", error);
    const msg = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json(
      { success: false, error: msg },
      { status: 500 }
    );
  }
}
