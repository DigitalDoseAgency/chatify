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

export const dynamic = "force-dynamic";

const INITIAL_DEFAULT_PLANS: NewPlan[] = [
  {
    name: "Free Trial",
    slug: "free-trial",
    description: "Introductory tier for businesses evaluating WhatsApp Cloud API integration.",
    price: "0.00",
    currency: "INR",
    billingCycle: "monthly",
    trialDays: 14,
    maxWhatsappNumbers: 1,
    maxTeamMembers: 1,
    maxContacts: 500,
    maxCampaigns: 5,
    maxMessages: 250,
    features: {
      broadcasts: "250 Daily Messages",
      flow_builder: true,
      community_support: true,
    },
    isActive: true,
    isPublic: true,
    sortOrder: 1,
  },
  {
    name: "Starter Growth",
    slug: "starter-growth",
    description: "Designed for small businesses launching transactional and marketing alerts.",
    price: "999.00",
    currency: "INR",
    billingCycle: "monthly",
    trialDays: 0,
    maxWhatsappNumbers: 1,
    maxTeamMembers: 3,
    maxContacts: 2500,
    maxCampaigns: 25,
    maxMessages: 25000,
    features: {
      broadcasts: "1,000 Daily Messages",
      flow_builder: true,
      click_to_whatsapp_ads: true,
      email_support: true,
    },
    isActive: true,
    isPublic: true,
    sortOrder: 2,
  },
  {
    name: "Professional Pro",
    slug: "professional-pro",
    description: "High-throughput messaging with advanced Meta Catalog commerce and AI assistant.",
    price: "2499.00",
    currency: "INR",
    billingCycle: "monthly",
    trialDays: 0,
    maxWhatsappNumbers: 2,
    maxTeamMembers: 10,
    maxContacts: 25000,
    maxCampaigns: 100,
    maxMessages: 100000,
    features: {
      broadcasts: "10,000 Daily Messages",
      catalog_sync: true,
      ai_copilot: true,
      adaptive_throttling: true,
      priority_support: true,
    },
    isActive: true,
    isPublic: true,
    sortOrder: 3,
  },
  {
    name: "Enterprise Custom",
    slug: "enterprise-custom",
    description: "Mission-critical scale for nationwide retailers, franchises, and enterprise brands.",
    price: "7999.00",
    currency: "INR",
    billingCycle: "monthly",
    trialDays: 0,
    maxWhatsappNumbers: 10,
    maxTeamMembers: 50,
    maxContacts: 100000,
    maxCampaigns: 500,
    maxMessages: null, // Unlimited
    features: {
      broadcasts: "100,000+ Daily Messages",
      dedicated_webhook: true,
      meta_dataset_sync: true,
      custom_sla: true,
      dedicated_csm: true,
    },
    isActive: true,
    isPublic: true,
    sortOrder: 4,
  },
];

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
 * Fetches all plans from database.
 * If no plans exist yet, seeds initial default plans matching the schema.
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
    let plansList = await getAllPlans();

    // Auto-seed defaults if table is empty
    if (plansList.length === 0) {
      try {
        await ensurePlansTableExists();
        for (const defaultPlan of INITIAL_DEFAULT_PLANS) {
          const existing = await getPlanBySlug(defaultPlan.slug);
          if (!existing) {
            await createPlan(defaultPlan);
          }
        }
        plansList = await getAllPlans();
      } catch (seedErr) {
        console.warn("[GET /api/admin/plans] Auto-seed failed:", seedErr);
      }
    }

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
    const trialDays = parseInteger(body.trialDays, 0, 0);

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

    const newPlanData: NewPlan = {
      name,
      slug,
      description,
      price,
      currency,
      billingCycle,
      trialDays,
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
