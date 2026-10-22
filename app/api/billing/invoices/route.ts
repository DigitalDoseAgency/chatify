import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserInvoices } from "@/lib/db/queries/subscriptions";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ success: false, error: "Unauthorized." }, { status: 401 });
  }

  try {
    const invoices = await getUserInvoices(user.id);
    return NextResponse.json({
      success: true,
      invoices,
    });
  } catch (error: any) {
    console.error("[GET /api/billing/invoices] Error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "Failed to load invoices." },
      { status: 500 }
    );
  }
}
