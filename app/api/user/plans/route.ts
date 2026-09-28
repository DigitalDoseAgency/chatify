import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getUserPlanWithUsage,
  getActivePublicPlans,
  getPlanById,
  assignUserPlan,
} from "@/lib/db/queries/plans";

export const dynamic = "force-dynamic";

/**
 * GET /api/user/plans
 * Returns authenticated user's active plan, live resource consumption quotas,
 * and list of all available active public subscription tiers.
 */
export async function GET() {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Please sign in to view subscription plans." },
      { status: 401 }
    );
  }

  try {
    const [userPlanData, availablePlans] = await Promise.all([
      getUserPlanWithUsage(user.id),
      getActivePublicPlans(),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        activePlan: userPlanData.activePlan,
        isCustomAssigned: userPlanData.isCustomAssigned,
        usage: userPlanData.usage,
        availablePlans,
      },
    });
  } catch (error: any) {
    console.error("[GET /api/user/plans] Error fetching user plans:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load subscription plans." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/user/plans
 * Allows a user to switch / upgrade their current subscription plan.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Please sign in to change subscription." },
      { status: 401 }
    );
  }

  try {
    const body = await request.json();
    const planId = body.planId?.toString().trim();

    if (!planId) {
      return NextResponse.json(
        { success: false, error: "Target plan ID is required." },
        { status: 400 }
      );
    }

    const targetPlan = await getPlanById(planId);
    if (!targetPlan) {
      return NextResponse.json(
        { success: false, error: "The selected subscription plan does not exist." },
        { status: 404 }
      );
    }

    if (!targetPlan.isActive) {
      return NextResponse.json(
        { success: false, error: "This subscription plan is currently retired or inactive." },
        { status: 400 }
      );
    }

    // Assign plan to user
    const updatedPlan = await assignUserPlan(user.id, planId);

    return NextResponse.json({
      success: true,
      message: `Your account subscription has been successfully switched to "${targetPlan.name}".`,
      data: updatedPlan,
    });
  } catch (error: any) {
    console.error("[POST /api/user/plans] Error switching plan:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to update subscription plan." },
      { status: 500 }
    );
  }
}
