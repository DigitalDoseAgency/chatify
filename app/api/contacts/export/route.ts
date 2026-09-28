import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getContactsByUserId } from "@/lib/db/queries/contacts";
import { sanitizeCsvField } from "@/lib/validations/contacts";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/**
 * GET /api/contacts/export
 * Exports contacts to CSV, strictly scoped to authenticated user with formula injection protection
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "UNAUTHORIZED", message: "Authentication required." },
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
            error: { code: "UNAUTHORIZED", message: "Agent account is inactive or not found." },
          },
          { status: 401 }
        );
      }
      const perms = Array.isArray(dbAgent.permissions) ? (dbAgent.permissions as string[]) : [];
      if (!perms.includes("contacts")) {
        return NextResponse.json(
          {
            success: false,
            error: { code: "FORBIDDEN", message: "You do not have permission to access contacts." },
          },
          { status: 403 }
        );
      }
    }

    const tenantUserId = getEffectiveUserId(user);

    // Rate Limiting: 10 export requests per minute
    const rateCheck = checkRateLimit(`export_contacts:${tenantUserId}`, {
      limit: 10,
      windowMs: 60 * 1000,
    });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "RATE_LIMITED",
            message: "Too many export requests. Please try again in a minute.",
          },
        },
        { status: 429 }
      );
    }

    const contactsList = await getContactsByUserId(tenantUserId);

    const headers = [
      "Phone Number",
      "Name",
      "Category",
      "Company",
      "Location",
      "Age",
      "Gender",
      "Created At",
    ];

    const escapeCsv = (val: unknown): string => {
      const sanitized = sanitizeCsvField(val);
      return `"${sanitized.replace(/"/g, '""')}"`;
    };

    const csvRows = contactsList.map((c) => [
      escapeCsv(c.phoneNumber),
      escapeCsv(c.name),
      escapeCsv(c.category),
      escapeCsv(c.company),
      escapeCsv(c.location),
      escapeCsv(c.age !== null && c.age !== undefined ? c.age : ""),
      escapeCsv(c.gender),
      escapeCsv(c.createdAt ? new Date(c.createdAt).toISOString() : ""),
    ]);

    const csvBody = [
      headers.join(","),
      ...csvRows.map((r) => r.join(",")),
    ].join("\r\n");

    const filename = `contacts_export_${new Date().toISOString().slice(0, 10)}.csv`;

    return new Response(csvBody, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  } catch (err) {
    console.error("[GET /api/contacts/export Error]:", err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to generate contacts export.",
        },
      },
      { status: 500 }
    );
  }
}
