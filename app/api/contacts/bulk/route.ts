import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  deleteContactsBulk,
  bulkUpdateContacts,
} from "@/lib/db/queries/contacts";
import { bulkDeleteSchema, bulkUpdateSchema } from "@/lib/validations/contacts";
import { emitContactDeleted } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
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

    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        {
          success: false,
          error: { code: "INVALID_JSON", message: "Malformed JSON payload." },
        },
        { status: 400 }
      );
    }

    const action = body.action || "delete";

    if (action === "delete") {
      const parsed = bulkDeleteSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "VALIDATION_ERROR",
              message: "Invalid bulk delete request.",
              details: parsed.error.format(),
            },
          },
          { status: 400 }
        );
      }

      const count = await deleteContactsBulk(tenantUserId, parsed.data.ids);

      // Emit deletion events
      for (const id of parsed.data.ids) {
        emitContactDeleted(tenantUserId, id);
      }

      return NextResponse.json({
        success: true,
        data: { count },
        message: `${count} contact${count === 1 ? "" : "s"} deleted successfully.`,
      });
    }

    if (action === "update") {
      const parsed = bulkUpdateSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json(
          {
            success: false,
            error: {
              code: "VALIDATION_ERROR",
              message: "Invalid bulk update request.",
              details: parsed.error.format(),
            },
          },
          { status: 400 }
        );
      }

      const count = await bulkUpdateContacts(tenantUserId, parsed.data.ids, {
        category: parsed.data.category,
      });

      return NextResponse.json({
        success: true,
        data: { count },
        message: `${count} contact${count === 1 ? "" : "s"} updated successfully.`,
      });
    }

    return NextResponse.json(
      {
        success: false,
        error: { code: "INVALID_ACTION", message: `Unknown bulk action '${action}'.` },
      },
      { status: 400 }
    );
  } catch (err) {
    console.error("[POST /api/contacts/bulk Error]:", err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred during bulk operation.",
        },
      },
      { status: 500 }
    );
  }
}
