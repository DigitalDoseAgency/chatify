import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import {
  getConversationById,
  updateConversationLastMessage,
} from "@/lib/db/queries/conversations";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import { createMessage } from "@/lib/db/queries/messages";
import { getActiveWabaCatalog } from "@/lib/db/queries/catalogs";
import {
  sendWhatsAppInteractiveMessage,
  buildSingleProductMessage,
  buildMultiProductMessage,
  buildCatalogMessage,
  cleanPhoneNumber,
} from "@/lib/meta/whatsapp-messaging";
import { emitNewMessage, emitConversationUpdated } from "@/lib/socket/server";

export const dynamic = "force-dynamic";

/**
 * POST /api/conversations/[id]/messages/product
 * Dispatches an interactive WhatsApp product message (Single Product, Multi-Product, or Storefront Catalog)
 * to a customer in an active conversation thread.
 */
export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const tenantUserId = getEffectiveUserId(user);
    const resolvedParams = await Promise.resolve(context.params);
    const convId = parseInt(resolvedParams.id, 10);

    if (isNaN(convId)) {
      return NextResponse.json(
        { success: false, error: "Invalid conversation ID" },
        { status: 400 }
      );
    }

    const conversation = await getConversationById(convId, tenantUserId);
    if (!conversation) {
      return NextResponse.json(
        { success: false, error: "Conversation not found or unauthorized." },
        { status: 404 }
      );
    }

    const credential = await getBusinessCredentialsByUserId(tenantUserId);
    if (!credential || !credential.phoneNumberId || !credential.accessToken) {
      return NextResponse.json(
        { success: false, error: "WhatsApp credentials not configured." },
        { status: 400 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const {
      type = "product", // "product" | "product_list" | "catalog_message"
      catalogId: explicitCatalogId,
      productRetailerId,
      headerText = "Catalog Items",
      bodyText = "Check out our products:",
      footerText,
      sections,
      thumbnailProductRetailerId,
      replyToMessageId,
    } = body;

    // Resolve active catalog ID if not explicitly provided
    let catalogId = explicitCatalogId?.trim();
    if (!catalogId) {
      const activeCatalog = await getActiveWabaCatalog(tenantUserId);
      if (!activeCatalog) {
        return NextResponse.json(
          {
            success: false,
            error: "No active catalog connected to your WhatsApp Business Account. Please link a catalog first.",
          },
          { status: 400 }
        );
      }
      catalogId = activeCatalog.id;
    }

    // Build interactive payload based on product message type
    let interactivePayload: Record<string, unknown>;

    if (type === "product") {
      if (!productRetailerId?.trim()) {
        return NextResponse.json(
          { success: false, error: "Missing productRetailerId for Single-Product Message." },
          { status: 400 }
        );
      }
      interactivePayload = buildSingleProductMessage(
        catalogId,
        productRetailerId.trim(),
        bodyText,
        footerText
      );
    } else if (type === "product_list") {
      if (!Array.isArray(sections) || sections.length === 0) {
        return NextResponse.json(
          { success: false, error: "Sections array with products is required for Multi-Product Message." },
          { status: 400 }
        );
      }
      interactivePayload = buildMultiProductMessage(
        catalogId,
        headerText,
        bodyText,
        sections,
        footerText
      );
    } else if (type === "catalog_message") {
      interactivePayload = buildCatalogMessage(
        bodyText,
        footerText,
        thumbnailProductRetailerId?.trim()
      );
    } else {
      return NextResponse.json(
        { success: false, error: `Invalid product message type: "${type}". Expected 'product', 'product_list', or 'catalog_message'.` },
        { status: 400 }
      );
    }

    const cleanPhone = cleanPhoneNumber((conversation as any).customerPhone || (conversation as any).phone);
    if (!cleanPhone) {
      return NextResponse.json(
        { success: false, error: "Customer phone number not available." },
        { status: 400 }
      );
    }

    // Dispatch interactive message to Meta Cloud API v26.0
    const metaResult = await sendWhatsAppInteractiveMessage({
      phoneNumberId: credential.phoneNumberId,
      accessToken: credential.accessToken,
      to: cleanPhone,
      interactive: interactivePayload,
      replyToMessageId,
    });

    const messageStatus = metaResult.success ? "sent" : "failed";
    const displayContent =
      type === "product"
        ? `[Product: ${productRetailerId}] ${bodyText}`
        : type === "product_list"
        ? `[Products List] ${bodyText}`
        : `[Catalog Storefront] ${bodyText}`;

    // Persist outbound message in database
    const savedMessage = await createMessage({
      conversationId: convId,
      contactId: (conversation as any).contactId || null,
      businessId: tenantUserId,
      direction: "outbound",
      messageType: "interactive",
      content: displayContent,
      metaMessageId: metaResult.metaMessageId || null,
      status: messageStatus,
      errorCode: metaResult.errorCode ? String(metaResult.errorCode) : null,
      errorMessage: metaResult.error || null,
      metadata: {
        interactiveType: type,
        catalogId,
        interactive: interactivePayload,
      },
    });

    // Update conversation last message timestamp
    await updateConversationLastMessage(
      convId,
      displayContent,
      false,
      "interactive",
      metaResult.metaMessageId || undefined
    );

    // Broadcast real-time Socket.IO event
    try {
      emitNewMessage(tenantUserId, convId, savedMessage);
      emitConversationUpdated(tenantUserId, {
        id: convId,
        lastMessage: displayContent,
        lastMessageAt: new Date(),
      });
    } catch (socketErr) {
      console.warn("[Socket emit error on product message]:", socketErr);
    }

    return NextResponse.json({
      success: metaResult.success,
      message: savedMessage,
      metaMessageId: metaResult.metaMessageId,
      warning: metaResult.error,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to dispatch product message" },
      { status: 500 }
    );
  }
}
