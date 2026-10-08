import { describe, it, expect, spyOn, beforeEach, afterEach } from "bun:test";
import {
  DEFAULT_META_CONFIG_ID,
  getMetaAppId,
  getMetaConfigId,
  META_API_VERSION,
} from "@/lib/meta/constants";
import {
  setupFacebookSdk,
  isFacebookSdkReady,
  getFacebookSdk,
  waitForFacebookSdk,
} from "@/lib/meta/facebook-sdk";
import type {} from "@/types/facebook-sdk";

describe("Ticket 04: Facebook JavaScript SDK Asynchronous Loader & Configuration Component", () => {
  let originalFB: any;
  let originalFbAsyncInit: any;
  let originalEnvAppId: string | undefined;
  let originalEnvConfigId: string | undefined;

  beforeEach(() => {
    // Preserve globals
    originalFB = (globalThis as any).window?.FB;
    originalFbAsyncInit = (globalThis as any).window?.fbAsyncInit;
    originalEnvAppId = process.env.NEXT_PUBLIC_META_APP_ID;
    originalEnvConfigId = process.env.NEXT_PUBLIC_META_CONFIG_ID;

    // Ensure mock window environment
    if (!(globalThis as any).window) {
      (globalThis as any).window = globalThis;
    }
  });

  afterEach(() => {
    (globalThis as any).window.FB = originalFB;
    (globalThis as any).window.fbAsyncInit = originalFbAsyncInit;
    process.env.NEXT_PUBLIC_META_APP_ID = originalEnvAppId;
    process.env.NEXT_PUBLIC_META_CONFIG_ID = originalEnvConfigId;
  });

  describe("Configuration & Environment Constants", () => {
    it("exports default Meta Config ID matching the configured Meta Login Configuration (1058126053726374)", () => {
      expect(DEFAULT_META_CONFIG_ID).toBe("1058126053726374");
      expect(getMetaConfigId()).toBe("1058126053726374");
    });

    it("resolves configured Meta App ID from environment variables", () => {
      process.env.NEXT_PUBLIC_META_APP_ID = "2143065663087974";
      expect(getMetaAppId()).toBe("2143065663087974");
    });

    it("uses Graph API version v26.0 for modern SDK parity", () => {
      expect(META_API_VERSION).toBe("v26.0");
    });
  });

  describe("setupFacebookSdk & FB.init Lifecycle", () => {
    it("attaches window.fbAsyncInit and invokes FB.init with required parameters upon SDK script load", () => {
      let initCalledWith: any = null;
      let logPageViewCalled = false;
      let sdkReadyEventFired = false;

      (globalThis as any).window.FB = {
        init: (params: any) => {
          initCalledWith = params;
        },
        AppEvents: {
          logPageView: () => {
            logPageViewCalled = true;
          },
          logEvent: () => {},
        },
        getLoginStatus: () => {},
        login: () => {},
        logout: () => {},
      };

      (globalThis as any).window.addEventListener("facebook-sdk:ready", () => {
        sdkReadyEventFired = true;
      });

      const success = setupFacebookSdk({
        appId: "2143065663087974",
        version: "v26.0",
        cookie: true,
        xfbml: true,
      });

      expect(success).toBe(true);
      expect(typeof (globalThis as any).window.fbAsyncInit).toBe("function");

      // Trigger the SDK callback
      (globalThis as any).window.fbAsyncInit();

      expect(initCalledWith).toBeDefined();
      expect(initCalledWith.appId).toBe("2143065663087974");
      expect(initCalledWith.version).toBe("v26.0");
      expect(initCalledWith.cookie).toBe(true);
      expect(initCalledWith.xfbml).toBe(true);
      expect(initCalledWith.autoLogAppEvents).toBe(true);
      expect(logPageViewCalled).toBe(true);
      expect(sdkReadyEventFired).toBe(true);
    });

    it("logs a graceful warning and suspends initialization when NEXT_PUBLIC_META_APP_ID is not configured", () => {
      const warnSpy = spyOn(console, "warn").mockImplementation(() => {});
      delete (globalThis as any).window.fbAsyncInit;

      // Call setup with empty appId
      const success = setupFacebookSdk({
        appId: "",
      });

      expect(success).toBe(false);
      expect((globalThis as any).window.fbAsyncInit).toBeUndefined();
      expect(warnSpy).toHaveBeenCalled();
      warnSpy.mockRestore();
    });

    it("supports custom props override for appId and version", () => {
      let initCalledWith: any = null;

      (globalThis as any).window.FB = {
        init: (params: any) => {
          initCalledWith = params;
        },
        AppEvents: {
          logPageView: () => {},
          logEvent: () => {},
        },
      };

      setupFacebookSdk({
        appId: "custom-app-777",
        version: "v26.0",
        cookie: false,
        xfbml: false,
      });

      (globalThis as any).window.fbAsyncInit();

      expect(initCalledWith).toBeDefined();
      expect(initCalledWith.appId).toBe("custom-app-777");
      expect(initCalledWith.version).toBe("v26.0");
      expect(initCalledWith.cookie).toBe(false);
      expect(initCalledWith.xfbml).toBe(false);
    });

    it("evaluates isFacebookSdkReady and getFacebookSdk correctly", () => {
      (globalThis as any).window.FB = undefined;
      expect(isFacebookSdkReady()).toBe(false);
      expect(getFacebookSdk()).toBeUndefined();

      const mockFb: any = { init: () => {} };
      (globalThis as any).window.FB = mockFb;
      expect(isFacebookSdkReady()).toBe(true);
      expect(getFacebookSdk()).toBe(mockFb);
    });

    it("waitForFacebookSdk resolves when SDK becomes ready", async () => {
      const mockFb: any = { init: () => {} };
      (globalThis as any).window.FB = undefined;

      const waitPromise = waitForFacebookSdk(500);

      // Simulate SDK loading asynchronously and firing event
      setTimeout(() => {
        (globalThis as any).window.FB = mockFb;
        (globalThis as any).window.dispatchEvent(new CustomEvent("facebook-sdk:ready"));
      }, 20);

      const resolvedFb = await waitPromise;
      expect(resolvedFb).toBe(mockFb);
    });
  });
});
