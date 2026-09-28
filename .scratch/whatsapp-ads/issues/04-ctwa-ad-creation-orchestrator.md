# 04: Click to WhatsApp Ad Creation Orchestrator

**What to build:**
Build the backend Marketing API orchestrator that creates complete Click to WhatsApp ad campaigns across Meta platforms. Expose an API endpoint and service pipeline that handles image/video asset uploads (`/adimages`, `/advideos`), campaign creation with ODAX objectives (`OUTCOME_ENGAGEMENT`, `OUTCOME_LEADS`, `OUTCOME_SALES`), ad set creation with `destination_type: WHATSAPP`, `optimization_goal: CONVERSATIONS`, budget, and targeting, and ad creative with call to action `WHATSAPP_MESSAGE`. Provide robust formatting for `page_welcome_message` supporting both Autofill greetings and up to 4 interactive Icebreakers. Persist the generated ad entity in the database and translate Meta Graph API errors into clear, actionable messages.

**Blocked by:** 01: Meta Ads Credentials and Schema Foundation

**Status:** resolved

- [x] Media upload pipeline uploads image or video binaries to `act_{AD_ACCOUNT_ID}/adimages` or `/advideos` and retrieves hashes/IDs.
- [x] Campaign creation endpoint instantiates campaigns under ODAX objectives with `buying_type: "AUCTION"`.
- [x] Ad set creation endpoint properly formats `promoted_object` with `page_id` and `whatsapp_phone_number`, daily budget, schedule, and targeting geo/demographics.
- [x] Ad creative builder structures `page_welcome_message` JSON with validated character constraints for Autofill content or Icebreaker pill buttons.
- [x] Final Ad is instantiated with creative linking and saved in the `meta_ads` database table.
- [x] Common Meta error subcodes (e.g. unlinked phone number 1487246, invalid page permissions 1349125) are intercepted and translated into user-friendly error messages.

