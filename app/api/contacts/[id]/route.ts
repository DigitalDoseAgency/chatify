import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  getContactById,
  getContactByUserAndPhone,
  updateContact,
  deleteContact,
} from "@/lib/db/queries/contacts";
import {
  updateContactSchema,
  normalizePhoneNumber,
} from "@/lib/validations/contacts";
import { emitContactUpdated, emitContactDeleted } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ id: string }>;
}

/**
 * GET /api/contacts/[id]
 * Fetch a single contact strictly scoped to authenticated user
 */
export async function GET(req: NextRequest, { params }: RouteParams) {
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
    const { id } = await params;
    const contact = await getContactById(tenantUserId, id);

    if (!contact) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Contact not found." },
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: contact,
    });
  } catch (err) {
    console.error("[GET /api/contacts/[id] Error]:", err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Failed to fetch contact details.",
        },
      },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/contacts/[id]
 * Update a contact strictly scoped to authenticated user
 */
export async function PATCH(req: NextRequest, { params }: RouteParams) {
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
    const { id } = await params;
    const existing = await getContactById(tenantUserId, id);

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Contact not found." },
        },
        { status: 404 }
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
            message: "Malformed JSON payload.",
          },
        },
        { status: 400 }
      );
    }

    const parsed = updateContactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: "VALIDATION_ERROR",
            message: "Validation failed on update payload.",
            details: parsed.error.format(),
          },
        },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const updateData: Record<string, unknown> = {};

    // If phone number is updated, validate and check for duplicate
    if (data.phoneNumber) {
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

      if (norm.digitsOnly !== existing.phoneNumber.replace(/\D/g, "")) {
        const duplicate = await getContactByUserAndPhone(tenantUserId, norm.digitsOnly);
        if (duplicate && duplicate.id !== id) {
          return NextResponse.json(
            {
              success: false,
              error: {
                code: "CONTACT_ALREADY_EXISTS",
                message: `Another contact already exists with phone number ${norm.e164}.`,
              },
            },
            { status: 409 }
          );
        }
      }

      updateData.phoneNumber = norm.e164 || data.phoneNumber;
    }

    if (data.name !== undefined) updateData.name = data.name;
    if (data.category !== undefined) updateData.category = data.category;
    if (data.company !== undefined) updateData.company = data.company;
    if (data.location !== undefined) updateData.location = data.location;
    if (data.gender !== undefined) updateData.gender = data.gender;
    if (data.age !== undefined) {
      updateData.age =
        data.age !== "" && data.age !== null ? Number(data.age) : null;
    }

    const updated = await updateContact(tenantUserId, id, updateData);

    if (updated) {
      emitContactUpdated(tenantUserId, updated as unknown as Record<string, unknown>);
    }

    return NextResponse.json({
      success: true,
      data: updated,
      message: "Contact updated successfully.",
    });
  } catch (err) {
    console.error("[PATCH /api/contacts/[id] Error]:", err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred while updating contact.",
        },
      },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/contacts/[id]
 * Delete a contact strictly scoped to authenticated user
 */
export async function DELETE(req: NextRequest, { params }: RouteParams) {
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
    const { id } = await params;
    const existing = await getContactById(tenantUserId, id);

    if (!existing) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "NOT_FOUND", message: "Contact not found." },
        },
        { status: 404 }
      );
    }

    await deleteContact(tenantUserId, id);

    emitContactDeleted(tenantUserId, id);

    return NextResponse.json({
      success: true,
      message: "Contact deleted successfully.",
    });
  } catch (err) {
    console.error("[DELETE /api/contacts/[id] Error]:", err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected error occurred while deleting contact.",
        },
      },
      { status: 500 }
    );
  }
}
