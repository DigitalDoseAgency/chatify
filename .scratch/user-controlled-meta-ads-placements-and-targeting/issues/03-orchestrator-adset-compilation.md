# Issue 03: Orchestrator Ad Set Targeting Compilation

Status: implemented
Type: task

## Description

Refactor `lib/meta/ads-orchestrator.ts` to compile Meta Ad Set targeting and placements purely from user selections without imposing hardcoded internal platform or position defaults.

## Requirements

1. **Clean Targeting Assembly**:
   - In `createMarketingAdSet`:
     - If `placementType === "AUTOMATIC"`: omit position arrays, allowing Meta Advantage+ placement automation.
     - If `placementType === "MANUAL"`: pass strictly the user's `publisher_platforms`, `facebook_positions`, `instagram_positions`, `messenger_positions`, and `device_platforms`.
2. **Audience Automation & Age Safeguards**:
   - Set `targeting_automation: { advantage_audience: userSelectedFlag }`.
   - If `advantage_audience === 1`, ensure `age_max` is 65. If `advantage_audience === 0`, respect user's exact `age_max`.
3. **Budget & Optimization Goals**:
   - Honor `optimization_goal` and `bid_strategy` chosen by user.
