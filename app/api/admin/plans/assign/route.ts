import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { assignUserPlan, getPlanById } from "@/lib/db/queries/plans";

export const dynamic = "force-dynamic";

/**
 * POST /api/admin/plans/assign
 * Allows administrators to assign a subscription plan to any tenant account.
 */
export async function POST(request: Request) {
  const admin = await getCurrentUser();

  if (!admin || admin.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();
    const userId = body.userId?.toString().trim();
    const planId = body.planId?.toString().trim();

    if (!userId || !planId) {
      return NextResponse.json(
        { success: false, error: "Both userId and planId are required." },
        { status: 400 }
      );
    }

    const plan = await getPlanById(planId);
    if (!plan) {
      return NextResponse.json(
        { success: false, error: "Target plan not found." },
        { status: 404 }
      );
    }

    await assignUserPlan(userId, planId);

    return NextResponse.json({
      success: true,
      message: `Assigned "${plan.name}" plan to tenant account.`,
    });
  } catch (error: any) {
    console.error("[POST /api/admin/plans/assign] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to assign plan." },
      { status: 500 }
    );
  }
}
