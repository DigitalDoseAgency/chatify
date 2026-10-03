import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessCredentialsByUserId,
  deleteBusinessCredentials,
} from "@/lib/db/queries/business-credentials";
import { revalidatePath } from "next/cache";

export const dynamic = "force-dynamic";

/**
 * POST /api/whatsapp/disconnect
 * Disconnects the user's WhatsApp Business Account and clears all stored Meta credentials.
 */
export async function POST() {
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
    const credential = await getBusinessCredentialsByUserId(user.id);

    if (credential) {
      await deleteBusinessCredentials(credential.id);
    }

    try {
      revalidatePath("/");
      revalidatePath("/profile");
      revalidatePath("/whatsapp/profile");
      revalidatePath("/ads");
    } catch {
      // Best-effort cache invalidation
    }

    return NextResponse.json({
      success: true,
      message: "WhatsApp & Meta account disconnected successfully.",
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
