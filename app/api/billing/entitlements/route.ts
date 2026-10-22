import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getTenantEntitlements } from "@/lib/billing/entitlements";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
  }

  try {
    const entitlements = await getTenantEntitlements(user.id);
    return NextResponse.json({
      success: true,
      entitlements,
    });
  } catch (error: any) {
    console.error("[GET /api/billing/entitlements] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load entitlements." },
      { status: 500 }
    );
  }
}
