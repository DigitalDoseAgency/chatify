"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, getEffectiveUserId } from "@/lib/auth";
import { getBusinessCredentialsByUserId } from "@/lib/db/queries/business-credentials";
import {
  getWabaTemplates,
  getWabaTemplateById,
  createWabaTemplate,
  deleteWabaTemplate,
  type MetaTemplate,
  type CreateTemplatePayload,
  type CreateTemplateResponse,
} from "@/lib/meta/templates";

export interface ActionResponse<T = unknown> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}

/**
 * Fetch live WhatsApp message templates from Meta Cloud API
 */
export async function getTemplatesAction(
  limit: number = 100
): Promise<ActionResponse<MetaTemplate[]>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(effectiveUserId);

    if (!credential || !credential.wabaId || !credential.accessToken) {
      return {
        success: false,
        error:
          "WhatsApp Business Account is not connected. Please connect your account to load templates.",
      };
    }

    const templates = await getWabaTemplates(
      credential.wabaId,
      credential.accessToken,
      limit
    );

    revalidatePath("/templates");
    revalidatePath("/agent/templates");
    return {
      success: true,
      data: templates,
      message: `Successfully synchronized ${templates.length} template(s) from Meta.`,
    };
  } catch (err) {
    console.error("[getTemplatesAction Error]:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to fetch message templates from Meta Cloud API.",
    };
  }
}

/**
 * Fetch single template details by Template ID
 */
export async function getTemplateByIdAction(
  templateId: string
): Promise<ActionResponse<MetaTemplate>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(effectiveUserId);

    if (!credential || !credential.accessToken) {
      return {
        success: false,
        error: "WhatsApp Business Account is not connected.",
      };
    }

    const template = await getWabaTemplateById(
      templateId,
      credential.accessToken
    );

    return {
      success: true,
      data: template,
    };
  } catch (err) {
    console.error("[getTemplateByIdAction Error]:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : `Failed to fetch template #${templateId}.`,
    };
  }
}

/**
 * Create a new WhatsApp Message Template on Meta Cloud API
 */
export async function createTemplateAction(
  payload: CreateTemplatePayload
): Promise<ActionResponse<CreateTemplateResponse>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(effectiveUserId);

    if (!credential || !credential.wabaId || !credential.accessToken) {
      return {
        success: false,
        error:
          "WhatsApp Business Account is not connected. Please connect your account in Settings first.",
      };
    }

    const result = await createWabaTemplate(
      credential.wabaId,
      credential.accessToken,
      payload
    );

    revalidatePath("/templates");
    revalidatePath("/agent/templates");
    return {
      success: true,
      data: result,
      message: `Template "${payload.name}" was successfully submitted to Meta (Status: ${result.status}).`,
    };
  } catch (err) {
    console.error("[createTemplateAction Error]:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to create message template on Meta Cloud API.",
    };
  }
}

/**
 * Delete a message template from Meta Cloud API by name
 */
export async function deleteTemplateAction(
  templateName: string,
  hsmId?: string
): Promise<ActionResponse<boolean>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const credential = await getBusinessCredentialsByUserId(effectiveUserId);

    if (!credential || !credential.wabaId || !credential.accessToken) {
      return {
        success: false,
        error: "WhatsApp Business Account is not connected.",
      };
    }

    const deleted = await deleteWabaTemplate(
      credential.wabaId,
      credential.accessToken,
      templateName,
      hsmId
    );

    revalidatePath("/templates");
    revalidatePath("/agent/templates");
    return {
      success: true,
      data: deleted,
      message: `Template "${templateName}" deleted successfully from Meta.`,
    };
  } catch (err) {
    console.error("[deleteTemplateAction Error]:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to delete template from Meta Cloud API.",
    };
  }
}
