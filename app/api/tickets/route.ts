import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import {
  createTicket,
  getUserTicketsWithCount,
  getTicketMetrics,
} from "@/lib/db/queries/tickets";
import { createTicketSchema } from "@/lib/validations/tickets";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const user = await requireAuth();

    const [userTickets, metrics] = await Promise.all([
      getUserTicketsWithCount(user.id),
      getTicketMetrics(user.id),
    ]);

    return NextResponse.json({
      success: true,
      data: userTickets,
      metrics,
    });
  } catch (error: unknown) {
    console.error("[GET /api/tickets] Error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json();

    const parsed = createTicketSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Validation failed",
          details: parsed.error.format(),
        },
        { status: 400 }
      );
    }

    const { subject, description, category, priority, attachments, metadata } =
      parsed.data;

    const newTicket = await createTicket({
      userId: user.id,
      subject,
      description,
      category,
      priority,
      status: "open",
      attachments: attachments || [],
      metadata: metadata || null,
    });

    return NextResponse.json(
      {
        success: true,
        data: newTicket,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    console.error("[POST /api/tickets] Error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
