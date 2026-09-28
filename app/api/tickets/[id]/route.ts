import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { getUserTicketDetail } from "@/lib/db/queries/tickets";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuth();
    const { id: ticketId } = await props.params;

    const { ticket, messages } = await getUserTicketDetail(ticketId, user.id);

    if (!ticket) {
      return NextResponse.json(
        { success: false, error: "Support ticket not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        ticket,
        messages,
      },
    });
  } catch (error: unknown) {
    console.error("[GET /api/tickets/[id]] Error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
