# 02: Dedicated Meta Ads OAuth Initiation & Token Exchange Flow

**What to build:**
A dedicated backend authentication pipeline that handles Meta OAuth for advertising specifically. When triggered, the initiation endpoint generates a Facebook OAuth dialog URL requesting strictly advertising and page management scopes (`ads_management`, `ads_read`, `pages_manage_ads`, `pages_read_engagement`), omitting all WhatsApp-specific scopes and embedded signup parameters. The dedicated callback endpoint validates the cryptographically signed CSRF state cookie, exchanges the authorization code for a short-lived token, immediately trades it for a long-lived access token, and stores it as the tenant's dedicated Meta Ads token before redirecting back to the Ads module.

**Blocked by:** 01: Credential Schema Decoupling & OAuth Scope Partitioning

**Status:** resolved

- [x] A dedicated Ads OAuth connect endpoint produces a valid Meta authorization URL containing only advertising and page engagement scopes with no WhatsApp parameters.
- [x] Initiation sets a secure, HTTP-only, short-lived CSRF state cookie and encodes the tenant ID in a cryptographically signed state token.
- [x] A dedicated Ads OAuth callback endpoint validates the state token against the cookie, rejecting expired or mismatched requests with HTTP 400.
- [x] The callback exchanges the temporary authorization code for an access token and upgrades it to a long-lived User Access Token.
- [x] The long-lived token is saved to the business tenant's credentials as the dedicated Meta Ads access token without overwriting WhatsApp credentials.
- [x] If Meta returns an authorization error or user cancels the dialog, the user is redirected gracefully to the Ads module with a descriptive error notification.
- [x] Integration tests verify the end-to-end OAuth flow with simulated Meta authorization codes and token responses.
