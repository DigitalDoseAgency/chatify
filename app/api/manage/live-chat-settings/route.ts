/**
 * Backward-compatible route proxying /api/manage/live-chat-settings
 * directly to the canonical /api/manage/business-settings route handler.
 */
export const dynamic = "force-dynamic";
export { GET, PUT } from "@/app/api/manage/business-settings/route";
