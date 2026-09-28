import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getFlowsByUserId, createFlow } from "@/lib/db/queries";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tenantUserId = getEffectiveUserId(user);
    const searchParams = req.nextUrl?.searchParams ?? new URL(req.url, "http://localhost").searchParams;
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);
    const search = searchParams.get("search") || undefined;
    const status = (searchParams.get("status") as any) || undefined;

    const data = await getFlowsByUserId(tenantUserId, {
      page,
      limit,
      search,
      status,
    });

    return NextResponse.json(data);
  } catch (err) {
    console.error("GET /api/flows error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tenantUserId = getEffectiveUserId(user);
    const body = await req.json();
    if (!body.name) {
      return NextResponse.json(
        { error: "Flow name is required" },
        { status: 400 }
      );
    }

    const newFlow = await createFlow(tenantUserId, {
      name: body.name,
      description: body.description,
      status: body.status || "active",
    });

    return NextResponse.json(newFlow, { status: 201 });
  } catch (err) {
    console.error("POST /api/flows error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal Server Error" },
      { status: 500 }
    );
  }
}
