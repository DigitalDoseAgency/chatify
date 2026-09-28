import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { updateFlowStatus } from "@/lib/db/queries";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const body = await req.json();

    if (!body.status || (body.status !== "active" && body.status !== "inactive")) {
      return NextResponse.json(
        { error: "Invalid status value. Must be 'active' or 'inactive'." },
        { status: 400 }
      );
    }

    const updated = await updateFlowStatus(id, user.id, body.status);

    if (!updated) {
      return NextResponse.json(
        { error: "Flow not found or access denied" },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: updated });
  } catch (err) {
    console.error("PATCH /api/flows/[id]/status error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal Server Error" },
      { status: 500 }
    );
  }
}
