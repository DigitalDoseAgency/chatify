# Issue 02: Ad Creation Wizard UI Placements & Delivery Controls

Status: implemented
Type: task

## Description

Upgrade `components/ads/AdCreationWizard.tsx` with interactive controls for placements (Advantage+ vs Manual), platform and position checkboxes, device targeting, and audience mode selection.

## Requirements

1. **Placements Mode Toggle**:
   - Radio/Tab selector between `Advantage+ Placements (Automatic)` and `Manual Placements (Custom)`.
2. **Granular Manual Placement Checkboxes**:
   - When Manual Placements is active, render platform accordions/groups:
     - **Facebook**: Feed, Stories, Reels, Marketplace, Right Column, Search.
     - **Instagram**: Feed / Stream, Stories, Reels, Explore.
     - **Messenger**: Inbox / Home, Stories.
   - Enforce at least one valid placement is checked.
3. **Device Targeting Selector**:
   - Segmented buttons: `All Devices`, `Mobile Only`, `Desktop Only`.
4. **Audience Mode Toggle**:
   - Toggle: `Advantage+ Audience` vs `Strict Manual Audience`.
   - Dynamic explanation of age limits based on selected mode.
