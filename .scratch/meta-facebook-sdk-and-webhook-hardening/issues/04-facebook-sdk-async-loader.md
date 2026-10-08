# 04: Facebook JavaScript SDK Asynchronous Loader & Configuration Component

**What to build:** The official Meta Facebook JavaScript SDK (`connect.facebook.net/en_US/sdk.js`) is integrated cleanly into the Next.js client application without blocking page hydration. The SDK initializes `window.FB.init` with the configured Meta Application ID, cookie persistence, XFBML parsing, and Meta Graph API version `v26.0`, accompanied by complete TypeScript declarations for global `window.FB` access.

**Blocked by:** None (can start immediately in parallel with Ticket 01)

**Status:** resolved

- [x] Create a client-side Facebook SDK component/loader using Next.js script loading strategies (`strategy="afterInteractive"`) that injects `connect.facebook.net/en_US/sdk.js`.
- [x] Initialize `window.fbAsyncInit` with `appId` sourced from `NEXT_PUBLIC_META_APP_ID`, `cookie: true`, `xfbml: true`, and `version: "v26.0"`.
- [x] Add global TypeScript ambient declarations for `window.FB` and `window.fbAsyncInit` to prevent compile-time type errors across the project.
- [x] Provide graceful fallback logging when `NEXT_PUBLIC_META_APP_ID` is not yet configured, preventing client runtime crashes.
- [x] Mount the SDK loader into the dashboard layout so `window.FB` is globally available when interacting with Meta connection buttons.
- [x] Automated tests verify that the SDK component renders without hydration errors and cleanly invokes `FB.init` upon script load.
