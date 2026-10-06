import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, getEffectiveUserId } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  getWabaTemplates,
  createWabaTemplate,
  CreateTemplatePayload,
} from "@/lib/meta/templates";

export const dynamic = "force-dynamic";

/**
 * GET /api/templates
 * Fetches approved WhatsApp message templates from Meta Cloud API.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const tenantUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(tenantUserId);

    if (!credential || !credential.wabaId || !credential.accessToken) {
      return NextResponse.json(
        { success: false, error: "WhatsApp Business Account not configured." },
        { status: 400 }
      );
    }

    const url = new URL(req.url);
    const limit = Math.min(parseInt(url.searchParams.get("limit") || "100", 10), 200);

    const templates = await getWabaTemplates(
      credential.wabaId,
      credential.accessToken,
      limit
    );

    return NextResponse.json({
      success: true,
      templates,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to fetch templates" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/templates
 * Submits a new WhatsApp message template to Meta Graph API v26.0,
 * with validation for MARKETING category and CATALOG button components.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized. Please log in." },
        { status: 401 }
      );
    }

    const tenantUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(tenantUserId);

    if (!credential || !credential.wabaId || !credential.accessToken) {
      return NextResponse.json(
        { success: false, error: "WhatsApp Business Account not configured." },
        { status: 400 }
      );
    }

    const body: CreateTemplatePayload = await req.json().catch(() => ({}));
    const { name, category, language, components } = body;

    if (!name?.trim()) {
      return NextResponse.json(
        { success: false, error: "Template name is required." },
        { status: 400 }
      );
    }

    if (!category?.trim()) {
      return NextResponse.json(
        { success: false, error: "Template category is required." },
        { status: 400 }
      );
    }

    if (!language?.trim()) {
      return NextResponse.json(
        { success: false, error: "Template language is required." },
        { status: 400 }
      );
    }

    // Validate CATALOG button constraints
    const buttonsComponent = components?.find((c) => c.type === "BUTTONS");
    if (buttonsComponent && Array.isArray(buttonsComponent.buttons)) {
      const catalogButtons = buttonsComponent.buttons.filter(
        (b) => b.type === "CATALOG"
      );

      if (catalogButtons.length > 1) {
        return NextResponse.json(
          {
            success: false,
            error: "Meta allows a maximum of 1 CATALOG button per template.",
          },
          { status: 400 }
        );
      }

      if (catalogButtons.length === 1) {
        if (category !== "MARKETING") {
          return NextResponse.json(
            {
              success: false,
              error:
                "Templates containing a CATALOG button must have category 'MARKETING'.",
            },
            { status: 400 }
          );
        }

        // Standardize button text to "View catalog"
        const catBtn = catalogButtons[0];
        if (!catBtn.text || catBtn.text !== "View catalog") {
          catBtn.text = "View catalog";
        }
      }
    }

    const result = await createWabaTemplate(
      credential.wabaId,
      credential.accessToken,
      body
    );

    return NextResponse.json({
      success: true,
      template: result,
      id: result.id,
      status: result.status,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message || "Failed to create message template" },
      { status: 500 }
    );
  }
}
