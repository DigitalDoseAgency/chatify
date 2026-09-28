import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserCampaignsWithStats } from "@/lib/db/queries/campaigns";

export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const user = await getCurrentUser();

  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  try {
    const { id } = await params;
    if (!id) {
      return NextResponse.json(
        { success: false, error: "User ID is required." },
        { status: 400 }
      );
    }

    const campaigns = await getUserCampaignsWithStats(id);
    return NextResponse.json({ success: true, data: campaigns });
  } catch (error) {
    console.error("Failed to fetch user campaigns for admin:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch user campaigns." },
      { status: 500 }
    );
  }
}
