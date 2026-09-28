import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  getContactsPaginated,
  getContactByUserAndPhone,
  createContact,
} from "@/lib/db/queries/contacts";
import { getOrCreateConversation } from "@/lib/db/queries/conversations";
import {
  contactsQuerySchema,
  createContactSchema,
  normalizePhoneNumber,
} from "@/lib/validations/contacts";
import { emitContactCreated } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

/**
 * GET /api/contacts
 * Returns paginated, searchable, filtered contacts list for authenticated user
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required.",
          },
        },
        { status: 401 }
      );
    }


    if (user.role === "agent") {
      const { getAgentById } = await import("@/lib/db/queries/agents");
      const dbAgent = await getAgentById(user.id);
      if (!dbAgent || dbAgent.status !== "active") {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "UNAUTHORIZED",
              message: "Agent account is inactive or not found.",
            },
          },
          { status: 401 }
        );
      }
      const perms = Array.isArray(dbAgent.permissions)
        ? (dbAgent.permissions as string[])
        : [];
      if (!perms.includes("contacts")) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "FORBIDDEN",
              message: "You do not have permission to access contacts.",
            },
          },
          { status: 403 }
        );
      }
    }

    const searchParams = req.nextUrl?.searchParams ?? new URL(req.url, "http://localhost").searchParams;
    const queryObj: Record<string, string> = {};
    searchParams.forEach((val, key) => {
      queryObj[key] = val;
    });

    const parsed = contactsQuerySchema.safeParse(queryObj);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Invalid query parameters.",
            details: parsed.error.format(),
          },
        },
        { status: 400 }
      );
    }

    const tenantUserId = getEffectiveUserId(user);
    const result = await getContactsPaginated(tenantUserId, parsed.data);

    return NextResponse.json({
      success: true,
      data: result.contacts,
      pagination: result.pagination,
      metrics: result.metrics,
    });
  } catch (err) {
    console.error("[GET /api/contacts Error]:", err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred while fetching contacts.",
        },
      },
      { status: 500 }
    );
  }
}

/**
 * POST /api/contacts
 * Creates a new contact with phone validation and duplicate check
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required.",
          },
        },
        { status: 401 }
      );
    }

    if (user.role === "agent") {
      const { getAgentById } = await import("@/lib/db/queries/agents");
      const dbAgent = await getAgentById(user.id);
      if (!dbAgent || dbAgent.status !== "active") {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "UNAUTHORIZED",
              message: "Agent account is inactive or not found.",
            },
          },
          { status: 401 }
        );
      }
      const perms = Array.isArray(dbAgent.permissions)
        ? (dbAgent.permissions as string[])
        : [];
      if (!perms.includes("contacts")) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "FORBIDDEN",
              message: "You do not have permission to access contacts.",
            },
          },
          { status: 403 }
        );
      }
    }

    const tenantUserId = getEffectiveUserId(user);

    // Rate Limiting: 30 creates per minute per tenant
    const rateCheck = checkRateLimit(`contact_create:${tenantUserId}`, {
      limit: 30,
      windowMs: 60 * 1000,
    });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RATE_LIMITED",
            message: "Too many contact creation requests. Please wait a moment.",
          },
        },
        { status: 429 }
      );
    }

    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_JSON",
            message: "Malformed JSON payload in request body.",
          },
        },
        { status: 400 }
      );
    }

    const parsed = createContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Validation failed on contact input.",
            details: parsed.error.format(),
          },
        },
        { status: 400 }
      );
    }

    const data = parsed.data;

    // Normalize phone number
    const norm = normalizePhoneNumber(data.phoneNumber);
    if (!norm.isValid) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "INVALID_PHONE_NUMBER",
            message: "Please enter a valid phone number.",
          },
        },
        { status: 400 }
      );
    }

    // Check Duplicate for this tenant
    const existing = await getContactByUserAndPhone(tenantUserId, norm.digitsOnly || data.phoneNumber);
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "CONTACT_ALREADY_EXISTS",
            message: `A contact with phone number ${norm.e164 || data.phoneNumber} already exists.`,
          },
        },
        { status: 409 }
      );
    }

    const contact = await createContact({
      userId: tenantUserId,
      name: data.name?.trim() || null,
      phoneNumber: norm.e164 || data.phoneNumber,
      category: data.category || null,
      age: data.age !== undefined && data.age !== "" && data.age !== null ? Number(data.age) : null,
      gender: data.gender || null,
      location: data.location || null,
      company: data.company || null,
    });

    // Immediately initialize conversation thread for live-chats
    await getOrCreateConversation(tenantUserId, contact.phoneNumber, "");

    // Real-time broadcast
    emitContactCreated(tenantUserId, contact as unknown as Record<string, unknown>);

    return NextResponse.json(
      {
        success: true,
        data: contact,
        message: "Contact created successfully.",
      },
      { status: 201 }
    );
  } catch (err) {
    console.error("[POST /api/contacts Error]:", err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred while creating contact.",
        },
      },
      { status: 500 }
    );
  }
}
