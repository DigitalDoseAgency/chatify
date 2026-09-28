import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getAllUsersWithDetails } from "@/lib/db/queries/users";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const user = await getCurrentUser();

  if (!user || user.role !== "admin") {
    return NextResponse.json(
      { success: false, error: "Unauthorized. Admin privileges required." },
      { status: 403 }
    );
  }

  try {
    const { searchParams } = new URL(request.url);
    const roleParam = searchParams.get("role");

    // In User Management, only fetch accounts whose role is 'business' or 'user'
    let roles: ("business" | "user")[] = ["business", "user"];
    if (roleParam === "business" || roleParam === "user") {
      roles = [roleParam];
    }

    const users = await getAllUsersWithDetails(roles);
    return NextResponse.json({ success: true, data: users });
  } catch (error) {
    console.error("Failed to fetch admin users:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch users list." },
      { status: 500 }
    );
  }
}
