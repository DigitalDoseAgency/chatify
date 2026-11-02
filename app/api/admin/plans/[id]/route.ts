import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getPlanById,
  getPlanBySlug,
  updatePlan,
  deletePlan,
} from "@/lib/db/queries/plans";
import { type BillingCycle } from "@/lib/db/schema/plans";
import { createRazorpayPlan } from "@/lib/billing/razorpay";

export const dynamic = "force-dynamic";

function parseInteger(val: unknown, fallback: number, min?: number): number {
  if (val === undefined || val === null || val === "") return fallback;
  const parsed = parseInt(String(val), 10);
  if (isNaN(parsed)) return fallback;
  return min !== undefined ? Math.max(min, parsed) : parsed;
}

function parseDecimal(val: unknown, fallback: string = "0.00"): string {
  if (val === undefined || val === null || val === "") return fallback;
  const parsed = parseFloat(String(val));
  if (isNaN(parsed) || parsed < 0) return fallback;
  return parsed.toFixed(2);
}

function parseMaxMessages(val: unknown): number | null {
  if (val === undefined || val === null || val === "") return null;
  const str = String(val).trim().toLowerCase();
  if (str === "unlimited" || str === "none" || str === "null") return null;
  const parsed = parseInt(str, 10);
  if (isNaN(parsed) || parsed <= 0) return null;
  return parsed;
}

/**
 * GET /api/admin/plans/[id]
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  const { id } = await params;
  const plan = await getPlanById(id);

  if (!plan) {
    return NextResponse.json(
      { success: false, error: "Plan not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ success: true, data: plan });
}

/**
 * PATCH /api/admin/plans/[id]
 * Updates any field of the plan matching the plans schema.
 */
export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  const { id } = await params;
  const existing = await getPlanById(id);
  if (!existing) {
    return NextResponse.json(
      { success: false, error: "Plan not found." },
      { status: 404 }
    );
  }

  try {
    const body = await request.json();
    const updateData: Record<string, unknown> = {};

    if (body.name !== undefined) {
      const name = body.name?.toString().trim();
      if (!name) {
        return NextResponse.json(
          { success: false, error: "Plan name cannot be empty." },
          { status: 400 }
        );
      }
      updateData.name = name;
    }

    if (body.slug !== undefined) {
      const slug = body.slug?.toString().trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
      if (!slug) {
        return NextResponse.json(
          { success: false, error: "Plan slug cannot be empty." },
          { status: 400 }
        );
      }
      if (slug !== existing.slug) {
        const conflict = await getPlanBySlug(slug);
        if (conflict && conflict.id !== id) {
          return NextResponse.json(
            { success: false, error: `Slug "${slug}" is already taken.` },
            { status: 400 }
          );
        }
      }
      updateData.slug = slug;
    }

    if (body.description !== undefined) {
      updateData.description = body.description ? body.description.toString().trim() : null;
    }

    if (body.price !== undefined) {
      updateData.price = parseDecimal(body.price, existing.price);
    }

    if (body.currency !== undefined) {
      updateData.currency = body.currency.toString().trim().toUpperCase();
    }

    if (body.billingCycle !== undefined) {
      const ALLOWED_CYCLES: BillingCycle[] = ["monthly", "yearly", "one_time"];
      if (!ALLOWED_CYCLES.includes(body.billingCycle)) {
        return NextResponse.json(
          { success: false, error: `Invalid billing cycle. Must be: ${ALLOWED_CYCLES.join(", ")}` },
          { status: 400 }
        );
      }
      updateData.billingCycle = body.billingCycle;
    }

    if (body.trialDays !== undefined) {
      updateData.trialDays = parseInteger(body.trialDays, existing.trialDays, 0);
    }

    if (body.maxWhatsappNumbers !== undefined) {
      updateData.maxWhatsappNumbers = parseInteger(body.maxWhatsappNumbers, existing.maxWhatsappNumbers, 1);
    }

    if (body.maxTeamMembers !== undefined) {
      updateData.maxTeamMembers = parseInteger(body.maxTeamMembers, existing.maxTeamMembers, 1);
    }

    if (body.maxContacts !== undefined) {
      updateData.maxContacts = parseInteger(body.maxContacts, existing.maxContacts, 1);
    }

    if (body.maxCampaigns !== undefined) {
      updateData.maxCampaigns = parseInteger(body.maxCampaigns, existing.maxCampaigns, 1);
    }

    if (body.maxMessages !== undefined) {
      updateData.maxMessages = parseMaxMessages(body.maxMessages);
    }

    if (body.features !== undefined && typeof body.features === "object" && body.features !== null) {
      updateData.features = body.features;
    }

    if (body.isActive !== undefined) {
      updateData.isActive = Boolean(body.isActive);
    }

    if (body.isPublic !== undefined) {
      updateData.isPublic = Boolean(body.isPublic);
    }

    if (body.sortOrder !== undefined) {
      updateData.sortOrder = parseInteger(body.sortOrder, existing.sortOrder);
    }

    if (body.isTrialEnabled !== undefined) {
      updateData.isTrialEnabled = Boolean(body.isTrialEnabled);
    }

    if (body.razorpayPlanId !== undefined) {
      updateData.razorpayPlanId = body.razorpayPlanId ? body.razorpayPlanId.toString().trim() : null;
    } else if (
      (body.price !== undefined || body.billingCycle !== undefined || body.name !== undefined) &&
      !existing.razorpayPlanId
    ) {
      const targetPrice = parseFloat(String(updateData.price ?? existing.price));
      if (targetPrice > 0) {
        const rzpPlan = await createRazorpayPlan({
          name: String(updateData.name ?? existing.name),
          description: String(updateData.description ?? existing.description),
          price: targetPrice,
          currency: String(updateData.currency ?? existing.currency),
          billingCycle: (updateData.billingCycle ?? existing.billingCycle) as any,
        });
        if (rzpPlan?.id) {
          updateData.razorpayPlanId = rzpPlan.id;
        }
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({
        success: true,
        message: "No changes detected.",
        data: existing,
      });
    }

    const updated = await updatePlan(id, updateData);

    return NextResponse.json({
      success: true,
      message: `Plan "${updated?.name || existing.name}" updated successfully.`,
      data: updated,
    });
  } catch (error: any) {
    console.error("Failed to update plan:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to update plan in database." },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/admin/plans/[id]
 */
export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  const { id } = await params;
  const existing = await getPlanById(id);
  if (!existing) {
    return NextResponse.json(
      { success: false, error: "Plan not found." },
      { status: 404 }
    );
  }

  try {
    // Check if any subscriptions are referencing this plan (foreign key protection)
    const { subscriptions } = await import("@/lib/db/schema/subscriptions");
    const { count: countFn, eq } = await import("drizzle-orm");
    const { db } = await import("@/lib/db");

    const [subCountRow] = await db
      .select({ count: countFn() })
      .from(subscriptions)
      .where(eq(subscriptions.planId, id));

    const subCount = Number(subCountRow?.count) || 0;
    if (subCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot delete plan "${existing.name}" because it is currently attached to ${subCount} subscription record(s). To retire this plan, please click "Disable" to deactivate it instead of deleting it.`,
        },
        { status: 400 }
      );
    }

    const success = await deletePlan(id);
    if (!success) {
      return NextResponse.json(
        { success: false, error: "Failed to delete plan record." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Plan "${existing.name}" deleted successfully.`,
    });
  } catch (error: any) {
    console.error("Failed to delete plan:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to delete plan in database." },
      { status: 500 }
    );
  }
}
