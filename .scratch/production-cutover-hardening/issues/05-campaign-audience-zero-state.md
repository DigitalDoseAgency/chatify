# 05: Campaign Audience Zero-State Safety Guard

**What to build:** In the broadcast campaign creator wizard, replace fallback mock contacts with an explicit empty-state view when a tenant has zero matching contacts, ensuring marketing managers are never misled into thinking preview records will receive live broadcasts.

**Blocked by:** 03 (Database Schema Alignment)

**Status:** resolved

- [x] When `matchedContactsCount === 0`, the audience preview table displays a clean, informative empty-state ("No matching contacts found") instead of hardcoded mock records.
- [x] Campaign submission is disabled with a helpful validation message if no valid recipient contacts exist for the campaign.
- [x] Existing campaigns with valid contacts continue to display live audience previews seamlessly.
