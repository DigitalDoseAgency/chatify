import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getUserWhatsAppConnectionStatus } from "@/lib/db/queries/business-credentials";
import { getMetaConfigId } from "@/lib/meta/constants";

export const dynamic = "force-dynamic";

/**
 * GET /api/whatsapp/status
 * Returns WhatsApp connection status and linked account details for the authenticated user.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        {
          success: false,
          error: "Unauthorized",
          isConnected: false,
          previouslyConnected: false,
          status: "not_connected",
        },
        { status: 401 }
      );
    }

    const { isConnected, previouslyConnected, status, credential } =
      await getUserWhatsAppConnectionStatus(user.id);

    return NextResponse.json({
      success: true,
      userId: user.id,
      isConnected,
      previouslyConnected,
      status,
      configId: getMetaConfigId(),
      businessCredential: credential
        ? {
            id: credential.id,
            wabaId: credential.wabaId,
            phoneNumberId: credential.phoneNumberId,
            displayPhoneNumber: credential.displayPhoneNumber,
            verifiedName: credential.verifiedName,
            status: credential.status || (isConnected ? "connected" : "disconnected"),
            disconnectedAt: credential.disconnectedAt,
            isCartEnabled: credential.isCartEnabled,
            isCatalogVisible: credential.isCatalogVisible,
            messageLimitByMeta: credential.messageLimitByMeta,
            updatedAt: credential.updatedAt,
          }
        : null,
    });
  } catch (error) {
    console.error("[WhatsApp Status API Error]:", error);
    return NextResponse.json(
      {
        success: false,
        error: error instanceof Error ? error.message : "Internal Server Error",
        isConnected: false,
        previouslyConnected: false,
        status: "not_connected",
      },
      { status: 500 }
    );
  }
}
