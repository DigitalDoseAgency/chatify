import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { startFlowForConversation } from "@/lib/flows/flow-engine";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { conversationId, flowId } = body;

    const convId = parseInt(conversationId, 10);
    if (isNaN(convId) || !flowId) {
      return NextResponse.json(
        { error: "Valid conversationId and flowId are required" },
        { status: 400 }
      );
    }

    const result = await startFlowForConversation({
      conversationId: convId,
      flowId,
      userId: user.id,
    });

    if (!result.success) {
      return NextResponse.json(
        { error: result.error || "Failed to start flow" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        session: result.session,
        message: result.message,
      },
    });
  } catch (err) {
    console.error("POST /api/flows/start error:", err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal Server Error" },
      { status: 500 }
    );
  }
}
