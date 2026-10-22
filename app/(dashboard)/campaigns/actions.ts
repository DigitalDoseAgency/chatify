"use server";

import { revalidatePath } from "next/cache";
import { requireAuth, getEffectiveUserId } from "@/lib/auth";
import {
  getCampaignsByUserId,
  getCampaignById,
  createCampaign,
  updateCampaign,
  updateCampaignStatus,
  deleteCampaign,
} from "@/lib/db/queries/campaigns";
import {
  enqueueCampaignMessages,
  retryFailedCampaignMessages,
  getQueueHealth,
} from "@/bullmq/queue";
import {
  getCampaignMessageStats,
  getCampaignMessages,
  type CampaignProgressStats,
} from "@/lib/db/queries/campaign-messages";
import { checkUserWhatsAppConnected } from "@/lib/db/queries/business-credentials";
import { type Campaign, type CampaignMessage } from "@/lib/db/schema";
import { assertCanDispatchCampaign } from "@/lib/billing/entitlements";
import {
  pauseCampaignDispatch,
  resumeCampaignDispatch,
} from "@/lib/campaigns/campaign-dispatcher";

export interface ActionResponse<T = unknown> {
  success: boolean;
  message?: string;
  error?: string;
  data?: T;
}

export interface CampaignInput {
  name: string;
  category?: string[] | null;
  ageRange?: string | null;
  gender?: "all" | "male" | "female" | "other";
  dailyLimit?: number;
  scheduledAt?: string | null;
  optOutKeywords?: string[];
  whatsappTemplateData?: Record<string, unknown>;
  whatsappTemplateVariables?: Record<string, unknown> | Array<Record<string, unknown>>;
  status?: "pending" | "active" | "inactive" | "failed" | "completed";
}

/**
 * Fetch all campaigns for the logged-in user
 */
export async function getCampaignsAction(): Promise<ActionResponse<Campaign[]>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);
    const list = await getCampaignsByUserId(effectiveUserId);
    return { success: true, data: list };
  } catch (err) {
    console.error("getCampaignsAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load campaigns.",
    };
  }
}

/**
 * Create a new broadcast campaign
 */
export async function createCampaignAction(
  input: CampaignInput
): Promise<ActionResponse<Campaign>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);

    if (!input.name || !input.name.trim()) {
      return { success: false, error: "Campaign name is required." };
    }

    const scheduledDate = input.scheduledAt
      ? new Date(input.scheduledAt)
      : null;

    const campaign = await createCampaign({
      userId: effectiveUserId,
      name: input.name.trim(),
      status: input.status || "pending",
      category: input.category && input.category.length > 0 ? input.category : null,
      ageRange: input.ageRange?.trim() || null,
      gender: input.gender || "all",
      dailyLimit: input.dailyLimit && input.dailyLimit > 0 ? input.dailyLimit : 250,
      scheduledAt: scheduledDate,
      optOutKeywords:
        input.optOutKeywords && input.optOutKeywords.length > 0
          ? input.optOutKeywords
          : ["STOP", "UNSUBSCRIBE"],
      whatsappTemplateData: input.whatsappTemplateData || null,
      whatsappTemplateVariables: input.whatsappTemplateVariables || null,
    });

    revalidatePath("/campaigns");
    revalidatePath("/agent/campaigns");
    return {
      success: true,
      message: "Campaign created successfully.",
      data: campaign,
    };
  } catch (err) {
    console.error("createCampaignAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create campaign.",
    };
  }
}

/**
 * Update an existing campaign
 */
export async function updateCampaignAction(
  id: string,
  input: Partial<CampaignInput>
): Promise<ActionResponse<Campaign>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);

    const existing = await getCampaignById(id);
    if (!existing || existing.userId !== effectiveUserId) {
      return { success: false, error: "Campaign not found." };
    }

    const scheduledDate =
      input.scheduledAt !== undefined
        ? input.scheduledAt
          ? new Date(input.scheduledAt)
          : null
        : existing.scheduledAt;

    const updated = await updateCampaign(id, {
      name: input.name !== undefined ? input.name.trim() : existing.name,
      status: input.status !== undefined ? input.status : existing.status,
      category:
        input.category !== undefined
          ? input.category && input.category.length > 0
            ? input.category
            : null
          : existing.category,
      ageRange:
        input.ageRange !== undefined
          ? input.ageRange?.trim() || null
          : existing.ageRange,
      gender: input.gender !== undefined ? input.gender : existing.gender,
      dailyLimit:
        input.dailyLimit !== undefined && input.dailyLimit > 0
          ? input.dailyLimit
          : existing.dailyLimit,
      scheduledAt: scheduledDate,
      optOutKeywords:
        input.optOutKeywords !== undefined
          ? input.optOutKeywords
          : existing.optOutKeywords,
      whatsappTemplateData:
        input.whatsappTemplateData !== undefined
          ? input.whatsappTemplateData
          : existing.whatsappTemplateData,
      whatsappTemplateVariables:
        input.whatsappTemplateVariables !== undefined
          ? input.whatsappTemplateVariables
          : existing.whatsappTemplateVariables,
    });

    revalidatePath("/campaigns");
    revalidatePath("/agent/campaigns");
    return {
      success: true,
      message: "Campaign updated successfully.",
      data: updated,
    };
  } catch (err) {
    console.error("updateCampaignAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update campaign.",
    };
  }
}

/**
 * Toggle or update campaign status (e.g. pause, resume, cancel)
 */
export async function toggleCampaignStatusAction(
  id: string,
  status: Campaign["status"]
): Promise<ActionResponse<Campaign>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);

    const existing = await getCampaignById(id);
    if (!existing || existing.userId !== effectiveUserId) {
      return { success: false, error: "Campaign not found." };
    }

    let updated: Campaign | undefined;

    if (status === "inactive") {
      // Pause active dispatching immediately and reset any in-flight messages
      await pauseCampaignDispatch(id);
      updated = await getCampaignById(id);
    } else if (status === "active") {
      // Resume dispatching remaining pending/retrying messages
      await resumeCampaignDispatch(id, effectiveUserId);
      updated = await getCampaignById(id);
    } else {
      updated = await updateCampaignStatus(id, status);
    }

    revalidatePath("/campaigns");
    revalidatePath("/agent/campaigns");
    return {
      success: true,
      message: `Campaign status updated to ${status}.`,
      data: updated,
    };
  } catch (err) {
    console.error("toggleCampaignStatusAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update campaign status.",
    };
  }
}

/**
 * Delete a campaign by ID
 */
export async function deleteCampaignAction(
  id: string
): Promise<ActionResponse<null>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);

    const existing = await getCampaignById(id);
    if (!existing || existing.userId !== effectiveUserId) {
      return { success: false, error: "Campaign not found." };
    }

    // Stop active dispatch before deleting
    await pauseCampaignDispatch(id);

    await deleteCampaign(id);
    revalidatePath("/campaigns");
    revalidatePath("/agent/campaigns");
    return { success: true, message: "Campaign deleted successfully." };
  } catch (err) {
    console.error("deleteCampaignAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete campaign.",
    };
  }
}

/**
 * Launch WhatsApp Campaign Bulk Broadcast via BullMQ Queue
 */
export async function launchCampaignAction(
  campaignId: string
): Promise<
  ActionResponse<{
    totalRecipients: number;
    enqueuedJobs: number;
  }>
> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);

    // Verify WhatsApp Business API is connected
    const isConnected = await checkUserWhatsAppConnected(effectiveUserId);
    if (!isConnected) {
      return {
        success: false,
        error:
          "WhatsApp Business account is not connected. Please connect your WhatsApp API credentials before launching broadcasts.",
      };
    }

    // Verify billing entitlements & monthly campaign quota
    await assertCanDispatchCampaign(effectiveUserId);

    const result = await enqueueCampaignMessages(campaignId, effectiveUserId);
    revalidatePath("/campaigns");
    revalidatePath("/agent/campaigns");

    return {
      success: true,
      message: result.message || "Campaign queued for asynchronous broadcast.",
      data: {
        totalRecipients: result.totalRecipients,
        enqueuedJobs: result.enqueuedJobs,
      },
    };
  } catch (err) {
    console.error("launchCampaignAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to launch campaign broadcast.",
    };
  }
}

/**
 * Get real-time campaign message delivery statistics and progress
 */
export async function getCampaignProgressAction(
  campaignId: string
): Promise<ActionResponse<CampaignProgressStats>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);

    const campaign = await getCampaignById(campaignId);
    if (!campaign || campaign.userId !== effectiveUserId) {
      return { success: false, error: "Campaign not found." };
    }

    const stats = await getCampaignMessageStats(campaignId);
    return { success: true, data: stats };
  } catch (err) {
    console.error("getCampaignProgressAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load campaign progress.",
    };
  }
}

/**
 * Fetch paginated recipient message logs for a campaign
 */
export async function getCampaignMessagesAction(
  campaignId: string,
  limit = 50,
  offset = 0
): Promise<ActionResponse<CampaignMessage[]>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);

    const campaign = await getCampaignById(campaignId);
    if (!campaign || campaign.userId !== effectiveUserId) {
      return { success: false, error: "Campaign not found." };
    }

    const messages = await getCampaignMessages(campaignId, limit, offset);
    return { success: true, data: messages };
  } catch (err) {
    console.error("getCampaignMessagesAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load campaign messages.",
    };
  }
}

/**
 * Retry all failed messages for a campaign
 */
export async function retryFailedCampaignMessagesAction(
  campaignId: string
): Promise<ActionResponse<{ retriedCount: number }>> {
  try {
    const user = await requireAuth();
    const effectiveUserId = getEffectiveUserId(user);

    const isConnected = await checkUserWhatsAppConnected(effectiveUserId);
    if (!isConnected) {
      return {
        success: false,
        error: "WhatsApp Business account is not connected.",
      };
    }

    const result = await retryFailedCampaignMessages(campaignId, effectiveUserId);
    revalidatePath("/campaigns");
    revalidatePath("/agent/campaigns");

    return {
      success: true,
      message: result.message || `Re-enqueued ${result.retriedCount} failed messages.`,
      data: { retriedCount: result.retriedCount },
    };
  } catch (err) {
    console.error("retryFailedCampaignMessagesAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "Failed to retry failed campaign messages.",
    };
  }
}

/**
 * Get Queue Health and Redis Connectivity
 */
export async function getQueueHealthAction() {
  try {
    await requireAuth();
    const health = await getQueueHealth();
    return { success: true, data: health };
  } catch (err) {
    console.error("getQueueHealthAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to fetch queue health.",
    };
  }
}

