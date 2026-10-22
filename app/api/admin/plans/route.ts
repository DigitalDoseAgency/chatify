import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getAllPlans,
  getPlanBySlug,
  createPlan,
  generateUniqueSlug,
  ensurePlansTableExists,
} from "@/lib/db/queries/plans";
import { type NewPlan, type BillingCycle } from "@/lib/db/schema/plans";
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
 * GET /api/admin/plans
 * Fetches all plans directly from the database.
 */
export async function GET() {
  const user = await getCurrentUser();

  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  try {
    await ensurePlansTableExists();
    const plansList = await getAllPlans();
    return NextResponse.json({ success: true, data: plansList });
  } catch (error: any) {
    console.error("Failed to fetch admin plans:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to fetch plans list." },
      { status: 500 }
    );
  }
}

/**
 * POST /api/admin/plans
 * Validates and creates a new plan matching the plans schema.
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();

  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  try {
    const body = await request.json();

    const name = body.name?.toString().trim();
    if (!name) {
      return NextResponse.json(
        { success: false, error: "Plan name is required." },
        { status: 400 }
      );
    }

    const rawSlug = body.slug?.toString().trim();
    const hasCustomSlug = Boolean(rawSlug);
    let slug = (rawSlug || name.toLowerCase().replace(/[^a-z0-9]+/g, "-")).replace(/^-+|-+$/g, "");

    if (!slug) {
      slug = `plan-${Date.now().toString().slice(-4)}`;
    }

    const description = body.description ? body.description.toString().trim() : null;
    const price = parseDecimal(body.price, "0.00");
    const currency = body.currency ? body.currency.toString().trim().toUpperCase() : "INR";
    const billingCycle = (body.billingCycle || "monthly") as BillingCycle;
    const isTrialEnabled = body.isTrialEnabled !== undefined ? Boolean(body.isTrialEnabled) : true;
    const trialDays = parseInteger(body.trialDays, 7, 0);
    const maxWhatsappNumbers = parseInteger(body.maxWhatsappNumbers, 1, 1);
    const maxTeamMembers = parseInteger(body.maxTeamMembers, 1, 1);
    const maxContacts = parseInteger(body.maxContacts, 1000, 1);
    const maxCampaigns = parseInteger(body.maxCampaigns, 10, 1);
    const maxMessages = parseMaxMessages(body.maxMessages);

    const features = typeof body.features === "object" && body.features !== null ? body.features : {};
    const isActive = body.isActive !== undefined ? Boolean(body.isActive) : true;
    const isPublic = body.isPublic !== undefined ? Boolean(body.isPublic) : true;
    const sortOrder = parseInteger(body.sortOrder, 0);

    const ALLOWED_CYCLES: BillingCycle[] = ["monthly", "yearly", "one_time"];
    if (!ALLOWED_CYCLES.includes(billingCycle)) {
      return NextResponse.json(
        { success: false, error: `Invalid billing cycle. Must be one of: ${ALLOWED_CYCLES.join(", ")}` },
        { status: 400 }
      );
    }

    // Check slug uniqueness
    const existingPlan = await getPlanBySlug(slug);
    if (existingPlan) {
      if (hasCustomSlug) {
        return NextResponse.json(
          { success: false, error: `A plan with slug "${slug}" already exists. Please choose a different slug.` },
          { status: 400 }
        );
      }
      // If user did not provide a custom slug, auto-generate a unique slug
      slug = await generateUniqueSlug(slug);
    }

    // Sync or manual override for Razorpay Plan ID
    let razorpayPlanId = body.razorpayPlanId ? body.razorpayPlanId.toString().trim() : null;
    if (!razorpayPlanId && parseFloat(price) > 0) {
      const rzpPlan = await createRazorpayPlan({
        name,
        description,
        price: parseFloat(price),
        currency,
        billingCycle,
      });
      if (rzpPlan?.id) {
        razorpayPlanId = rzpPlan.id;
      }
    }

    const newPlanData: NewPlan = {
      name,
      slug,
      description,
      price,
      currency,
      billingCycle,
      isTrialEnabled,
      trialDays,
      razorpayPlanId,
      maxWhatsappNumbers,
      maxTeamMembers,
      maxContacts,
      maxCampaigns,
      maxMessages,
      features,
      isActive,
      isPublic,
      sortOrder,
    };

    const created = await createPlan(newPlanData);

    return NextResponse.json({
      success: true,
      message: `Plan "${created.name}" created successfully.`,
      data: created,
    });
  } catch (error: any) {
    console.error("Failed to create plan:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to create plan in database." },
      { status: 500 }
    );
  }
}
