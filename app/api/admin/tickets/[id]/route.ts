import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import {
  getAdminTicketDetail,
  adminUpdateTicket,
} from "@/lib/db/queries/tickets";
import {
  type TicketStatus,
  type TicketPriority,
} from "@/lib/db/schema/enums";

export const dynamic = "force-dynamic";

export async function GET(
  _req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const adminUser = await requireAdmin();
    if (adminUser.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden: Only administrators can view admin support tickets" },
        { status: 403 }
      );
    }
    const { id } = await props.params;

    const { ticket, messages } = await getAdminTicketDetail(id);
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
    console.error("[GET /api/admin/tickets/[id]] Error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  props: { params: Promise<{ id: string }> }
) {
  try {
    const adminUser = await requireAdmin();
    if (adminUser.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden: Only administrators can update support tickets" },
        { status: 403 }
      );
    }
    const { id } = await props.params;
    const body = await req.json();

    const { status, priority, assignedTo, resolutionNotes } = body;

    const updated = await adminUpdateTicket(id, {
      status: status as TicketStatus | undefined,
      priority: priority as TicketPriority | undefined,
      assignedTo: assignedTo !== undefined ? assignedTo : undefined,
      resolutionNotes:
        typeof resolutionNotes === "string" ? resolutionNotes.trim() : undefined,
    });

    if (!updated) {
      return NextResponse.json(
        { success: false, error: "Failed to update ticket or ticket not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error: unknown) {
    console.error("[PATCH /api/admin/tickets/[id]] Error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
