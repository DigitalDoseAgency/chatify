import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  disconnectBusinessCredentials,
  deleteBusinessCredentials,
} from "@/lib/db/queries/business-credentials";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/disconnect
 * Temporarily disconnects the user's WhatsApp Business Account while preserving
 * saved WABA ID, Phone Number ID, display phone number, and Meta Ads configurations.
 * To permanently delete, provide ?permanent=true in the query.
 */
export async function POST(req: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    if (user.role === "agent") {
      return NextResponse.json(
        { success: false, error: "Forbidden. Business access required." },
        { status: 403 }
      );
    }

    const url = new URL(req.url);
    const isPermanent = url.searchParams.get("permanent") === "true";

    const credential = await getBusinessCredentialsByUserId(user.id);

    if (credential) {
      if (isPermanent) {
        await deleteBusinessCredentials(credential.id);
      } else {
        await disconnectBusinessCredentials(user.id);
      }
    }

    try {
      revalidatePath("/");
      revalidatePath("/profile");
      revalidatePath("/whatsapp/profile");
      revalidatePath("/ads");
      revalidatePath("/dashboard");
    } catch {
      // Best-effort cache invalidation
    }

    return NextResponse.json({
      success: true,
      message: isPermanent
        ? "WhatsApp credentials permanently removed."
        : "WhatsApp disconnected successfully. Account identifiers preserved for seamless reconnection.",
    });
  } catch (error: unknown) {
    const message =
      error instanceof Error ? error.message : "Failed to disconnect account.";
    console.error("[POST /api/whatsapp/disconnect Error]:", error);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
