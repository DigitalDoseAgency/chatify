# 03: UI navigation, tab realignment, and BusinessSettingsTab component

**What to build:**
A business tenant visiting the Manage dashboard sees a dedicated "Business Settings" tab with an intuitive business icon and descriptive copy. The settings tab pre-hydrates from the database on initial page load with zero layout shift. Business tenants can configure Welcome and Off-Hours messages, update their timezone, toggle days of the week, and save their schedule with instant optimistic feedback and toast notifications. Visiting bookmarked URLs with `?tab=live-chat-settings` automatically routes seamlessly to the new Business Settings tab.

**Blocked by:** 02: Business Settings query module and REST API endpoints

**Status:** resolved

- [x] Manage dashboard pre-hydrates initial business settings during server-side page render.
- [x] Manage workspace navigation registers tab ID `"business-settings"` with label `"Business Settings"` and updated business icon.
- [x] Navigation automatically normalizes query parameter `tab=live-chat-settings` to `"business-settings"`.
- [x] Business Settings tab component displays updated header and descriptive copy for company availability and auto-replies.
- [x] Toggles, message editors, and schedule controls send mutations to the business settings API with optimistic updates and error rollback.
- [x] Legacy component exports remain intact to prevent import breakage across dependent views.

## Answer
Implemented UI navigation, tab realignment, and BusinessSettingsTab component:
1. Updated `app/(dashboard)/manage/page.tsx` to pre-hydrate `initialBusinessSettings` via `getBusinessSettingsByUserId` on the server, forward props through `ManageClient`, and update page subtitle to `"Business Settings & Operational Availability"`.
2. Created `components/manage/BusinessSettingsTab.tsx` with updated headers, company availability descriptions, and API mutations pointing to `/api/manage/business-settings`.
3. Converted `components/manage/LiveChatSettingsTab.tsx` into a backward-compatible wrapper re-exporting `BusinessSettingsTab`.
4. Updated `components/manage/ManageClient.tsx` to register `business-settings` tab, normalize legacy `?tab=live-chat-settings` URL query parameter, render updated building/store icon, and mount `BusinessSettingsTab`.
5. TypeScript compiler verified clean with 0 errors.
