import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getEmailLogs, getEmailLogsStats } from "@/lib/db/queries/emails";
import type { EmailCategory, EmailDeliveryStatus } from "@/lib/db/schema/emails";

export const dynamic = "force-dynamic";

/**
 * GET /api/admin/email-logs
 * Retrieves paginated, filterable email dispatch audit records and delivery statistics.
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const pageSize = parseInt(searchParams.get("pageSize") || "25", 10);
    const search = searchParams.get("search") || undefined;
    const category = (searchParams.get("category") || "all") as EmailCategory | "all";
    const status = (searchParams.get("status") || "all") as EmailDeliveryStatus | "all";

    const [logsResult, stats] = await Promise.all([
      getEmailLogs({ page, pageSize, search, category, status }),
      getEmailLogsStats(),
    ]);

    return NextResponse.json({
      success: true,
      data: logsResult.data,
      pagination: logsResult.pagination,
      stats,
    });
  } catch (error: any) {
    console.error("[GET /api/admin/email-logs] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch email logs." },
      { status: 500 }
    );
  }
}
