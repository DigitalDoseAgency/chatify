import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getOrdersByUserId, getOrderStats } from "@/lib/db/queries/orders";

export const dynamic = "force-dynamic";

/**
 * GET /api/orders
 * Returns list of customer orders with status filtering, search, pagination, and KPI metrics.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const tenantUserId = getEffectiveUserId(user);
    const url = new URL(req.url);
    const search = url.searchParams.get("search") || undefined;
    const status = url.searchParams.get("status") || undefined;
    const limit = Math.min(
      Math.max(parseInt(url.searchParams.get("limit") || "20", 10), 1),
      100
    );
    const offset = Math.max(parseInt(url.searchParams.get("offset") || "0", 10), 0);

    const [{ orders, total }, stats] = await Promise.all([
      getOrdersByUserId(tenantUserId, { search, status, limit, offset }),
      getOrderStats(tenantUserId),
    ]);

    return NextResponse.json({
      success: true,
      orders,
      total,
      stats,
      limit,
      offset,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to fetch orders" },
      { status: 500 }
    );
  }
}
