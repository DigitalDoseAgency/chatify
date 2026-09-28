"use client";

/**
 * Backward-compatible wrapper re-exporting BusinessSettingsTab.
 * Canonical component is located at "@/components/manage/BusinessSettingsTab".
 */
export {
  default,
  type BusinessSettingsTabProps as LiveChatSettingsTabProps,
  type DaySchedule,
  DEFAULT_DAYS,
} from "./BusinessSettingsTab";
