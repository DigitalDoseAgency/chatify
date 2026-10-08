# Issue 05: Ad Account Selector & Config Card UI

Status: implemented
Type: task

## Description

Upgrade `components/ads/SelectAdAccountAndPageModal.tsx` and `components/whatsapp/MetaAdsConfigCard.tsx` to display rich account details, status badges, linked WABA details (when returned by Meta Graph API), and enforce single-account selection.

## Requirements

1. **Rich Ad Account Cards**:
   - Display Account Name, Account ID (`act_...`), Currency badge, Timezone, and Account Status (Active, Disabled, Pending Settlement).
   - If Meta Graph API returns linked WhatsApp Business Accounts under the owning business, display the connected WABA Name / Phone number. If not returned, display clean neutral status without adding heuristic guessing.

2. **Single Selection Enforcement**:
   - Radio selection interface ensuring exactly one Ad Account can be selected.
   - Save selection to business credentials via `/api/whatsapp/ads/verify` or `/api/whatsapp/ads/accounts/save`.
