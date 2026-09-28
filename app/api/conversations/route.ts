import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getConversationsByUserId, getTotalUnreadCount } from "@/lib/db/queries";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const tenantUserId = getEffectiveUserId(user);

    const searchParams = req.nextUrl?.searchParams ?? new URL(req.url, "http://localhost").searchParams;
    const search = searchParams.get("search") || undefined;
    const status = (searchParams.get("status") as "open" | "closed") || undefined;
    const unreadOnly = searchParams.get("unread") === "true";
    const limit = Math.min(parseInt(searchParams.get("limit") || "50", 10), 100);
    const offset = parseInt(searchParams.get("offset") || "0", 10);

    const [conversationsList, totalUnread] = await Promise.all([
      getConversationsByUserId(tenantUserId, {
        search,
        status,
        unreadOnly,
        limit,
        offset,
      }),
      getTotalUnreadCount(tenantUserId),
    ]);

    return NextResponse.json({
      success: true,
      data: conversationsList,
      meta: {
        totalUnread,
        limit,
        offset,
      },
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to fetch conversations.";
    console.error("[GET /api/conversations Error]:", err);
    return NextResponse.json(
      { success: false, error: errorMsg },
      { status: 500 }
    );
  }
}
