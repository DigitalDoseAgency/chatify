import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  getBusinessSettingsByUserId,
  getDefaultBusinessSettings,
  upsertBusinessSettings,
} from "@/lib/db/queries/business-settings";
import { DaySchedule } from "@/lib/db/schema/business-settings";

export const dynamic = "force-dynamic";

/**
 * GET /api/manage/business-settings
 * Retrieve the authenticated tenant's business settings, or standard defaults if not yet customized.
 */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const settings = await getBusinessSettingsByUserId(user.id);

    if (!settings) {
      return NextResponse.json({
        success: true,
        settings: getDefaultBusinessSettings(user.id),
        isCustomized: false,
      });
    }

    return NextResponse.json({
      success: true,
      settings,
      isCustomized: true,
    });
  } catch (error: any) {
    console.error("[BusinessSettings GET Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to fetch business settings" },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/manage/business-settings
 * Idempotently create or update business operational settings for the authenticated tenant.
 */
export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { success: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const updateData: {
      welcomeEnabled?: boolean;
      welcomeMessage?: string;
      offHoursEnabled?: boolean;
      offHoursMessage?: string;
      timezone?: string;
      schedules?: DaySchedule[];
    } = {};

    if (typeof body.welcomeEnabled === "boolean") {
      updateData.welcomeEnabled = body.welcomeEnabled;
    }
    if (typeof body.welcomeMessage === "string") {
      updateData.welcomeMessage = body.welcomeMessage.trim();
    }
    if (typeof body.offHoursEnabled === "boolean") {
      updateData.offHoursEnabled = body.offHoursEnabled;
    }
    if (typeof body.offHoursMessage === "string") {
      updateData.offHoursMessage = body.offHoursMessage.trim();
    }
    if (typeof body.timezone === "string" && body.timezone.trim()) {
      updateData.timezone = body.timezone.trim();
    }
    if (Array.isArray(body.schedules)) {
      const validSchedules: DaySchedule[] = body.schedules.map((s: any) => ({
        day: String(s.day || ""),
        enabled: Boolean(s.enabled),
        startTime: String(s.startTime || "09:30"),
        endTime: String(s.endTime || "18:30"),
      }));
      updateData.schedules = validSchedules;
    }

    const updated = await upsertBusinessSettings(user.id, updateData);

    return NextResponse.json({
      success: true,
      settings: updated,
      message: "Business settings saved successfully",
    });
  } catch (error: any) {
    console.error("[BusinessSettings PUT Error]:", error);
    return NextResponse.json(
      { success: false, error: error.message || "Failed to save business settings" },
      { status: 500 }
    );
  }
}
