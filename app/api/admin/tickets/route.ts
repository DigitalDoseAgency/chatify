import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth";
import { getAdminTickets } from "@/lib/db/queries/tickets";
import { ticketsQuerySchema } from "@/lib/validations/tickets";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const adminUser = await requireAdmin();
    if (adminUser.role !== "admin") {
      return NextResponse.json(
        { success: false, error: "Forbidden: Only administrators can access admin tickets" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(req.url);

    const parsedQuery = ticketsQuerySchema.safeParse({
      page: searchParams.get("page") ?? 1,
      pageSize: searchParams.get("pageSize") ?? 20,
      status: searchParams.get("status") || undefined,
      priority: searchParams.get("priority") || undefined,
      category: searchParams.get("category") || undefined,
      search: searchParams.get("search") || undefined,
      assignedTo: searchParams.get("assignedTo") || undefined,
    });

    if (!parsedQuery.success) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid query parameters",
          details: parsedQuery.error.format(),
        },
        { status: 400 }
      );
    }

    const assignedFilter = searchParams.get("assignedFilter") || undefined;

    const result = await getAdminTickets({
      ...parsedQuery.data,
      assignedFilter,
    });

    return NextResponse.json({
      success: true,
      data: result.tickets,
      pagination: result.pagination,
      metrics: result.metrics,
    });
  } catch (error: unknown) {
    console.error("[GET /api/admin/tickets] Error:", error);
    const message = error instanceof Error ? error.message : "Internal Server Error";
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
