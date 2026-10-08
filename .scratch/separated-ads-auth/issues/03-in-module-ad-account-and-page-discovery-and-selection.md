# 03: In-Module Ad Account & Facebook Page Discovery and Selection

**What to build:**
Service logic and an interactive in-module selection interface that enables a business tenant to discover and link their Meta Ad Account and Facebook Page directly within the Ads module after authenticating with Meta. The system queries Meta Graph API for all accessible Ad Accounts and Facebook Pages using the newly acquired Ads token. If multiple accounts exist, the tenant is prompted with an intuitive selector displaying account names, currencies, and status labels; if only one active account exists, the system pre-selects it. Selecting an account updates the tenant's workspace configuration immediately.

**Blocked by:** 02: Dedicated Meta Ads OAuth Initiation & Token Exchange Flow

**Status:** resolved

- [x] A dedicated API endpoint retrieves the authenticated tenant's accessible Meta Ad Accounts and linked Facebook Pages using the dedicated Meta Ads access token.
- [x] Raw Meta account status codes (Active, Disabled, Unsettled, Pending Review) are translated into clear, human-readable status labels.
- [x] An in-module dialog or setup view allows the business tenant to choose their target Ad Account and associated Facebook Page.
- [x] If the authenticated user has exactly one active Ad Account, the system can auto-select it while providing confirmation to the user.
- [x] Confirming the selection saves the Ad Account ID, Facebook Page ID, and any auto-detected Meta Dataset ID to the tenant's credentials.
- [x] Appropriate empty states are handled if the authenticated Meta user has no accessible ad accounts, providing guidance on creating or requesting access to an ad account in Meta Business Manager.
- [x] Integration tests verify the account discovery endpoint and the persistence of the selected Ad Account.
