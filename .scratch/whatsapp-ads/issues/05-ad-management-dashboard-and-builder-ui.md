# 05: Ad Management Dashboard and 4-Step Ad Builder UI

**What to build:**
Create a comprehensive Ads management dashboard at `/dashboard/ads` featuring a guided 4-step wizard to create Click to WhatsApp ads without touching Meta Ads Manager: Step 1 (Campaign Objective & Ad Account selector), Step 2 (Budget & Targeting - country, age, gender, placements), Step 3 (Media Upload & Copywriting - headline, description, banner), Step 4 (WhatsApp Greeting & Icebreakers configuration with live preview). Include an Ads Overview table displaying active and paused ads, inline one-click status toggle (`ACTIVE` / `PAUSED`), daily budget editor, and synchronization with Meta Insights API to display impressions, spend, conversations started, and cost per conversation.

**Blocked by:** 04: Click to WhatsApp Ad Creation Orchestrator

**Status:** resolved

- [x] New `/dashboard/ads` navigation route and dashboard layout matching the portal's design system.
- [x] 4-step interactive ad creation wizard with client-side form validation and WhatsApp conversation preview mockup.
- [x] Direct file uploader for ad media (images and videos) with live preview.
- [x] Configurator for WhatsApp welcome experience allowing users to toggle between Autofill text and up to 4 custom Icebreaker questions.
- [x] Ads Overview table listing created ads with status badge, daily budget, and total spend.
- [x] One-click toggle to pause or resume ad delivery on Meta with immediate UI state update.
- [x] Telemetry integration fetching and displaying real-time metrics from Meta Insights (Impressions, Spend, Conversations Started, Cost per Conversation).

