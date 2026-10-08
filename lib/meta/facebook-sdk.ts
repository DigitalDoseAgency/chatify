/**
 * Meta Facebook JavaScript SDK Manager & Utilities
 * Official Meta Docs: https://developers.facebook.com/docs/javascript/quickstart
 */

import {
  getMetaAppId,
  getMetaConfigId,
  DEFAULT_META_CONFIG_ID,
  META_API_VERSION,
} from "./constants";
import type { FacebookSDK, FbInitParams } from "@/types/facebook-sdk";

export interface FacebookSdkInitOptions {
  appId?: string;
  version?: string;
  cookie?: boolean;
  xfbml?: boolean;
  autoLogAppEvents?: boolean;
}

/**
 * Perform initial setup of window.fbAsyncInit and window.FB.init
 */
export function setupFacebookSdk(options: FacebookSdkInitOptions = {}): boolean {
  if (typeof window === "undefined") {
    return false;
  }

  const appId = options.appId !== undefined ? options.appId : getMetaAppId();
  const version = options.version || META_API_VERSION;
  const cookie = options.cookie ?? true;
  const xfbml = options.xfbml ?? true;
  const autoLogAppEvents = options.autoLogAppEvents ?? true;

  if (!appId) {
    console.warn(
      "[Facebook SDK]: NEXT_PUBLIC_META_APP_ID is not configured in environment. Facebook SDK initialization is suspended until configured."
    );
    return false;
  }

  const executeInit = () => {
    if (!window.FB) return;
    try {
      window.FB.init({
        appId,
        cookie,
        xfbml,
        version,
        autoLogAppEvents,
      });

      if (autoLogAppEvents && window.FB.AppEvents?.logPageView) {
        window.FB.AppEvents.logPageView();
      }

      window.dispatchEvent(
        new CustomEvent("facebook-sdk:ready", {
          detail: { appId, version },
        })
      );
    } catch (err) {
      console.error("[Facebook SDK]: Error initializing FB SDK instance:", err);
    }
  };

  // Register window.fbAsyncInit callback that the Meta SDK script executes upon loading
  window.fbAsyncInit = function () {
    executeInit();
  };

  // If the script was already downloaded & window.FB is already available
  if (window.FB) {
    executeInit();
  }

  return true;
}

/**
 * Check if the Facebook SDK is loaded and ready
 */
export function isFacebookSdkReady(): boolean {
  return typeof window !== "undefined" && typeof window.FB !== "undefined";
}

/**
 * Get the current Facebook SDK instance, or undefined if not loaded
 */
export function getFacebookSdk(): FacebookSDK | undefined {
  if (typeof window === "undefined") return undefined;
  return window.FB;
}

/**
 * Await Facebook SDK availability with configurable timeout
 */
export async function waitForFacebookSdk(timeoutMs = 10000): Promise<FacebookSDK> {
  if (typeof window === "undefined") {
    throw new Error("[Facebook SDK]: Cannot wait for Facebook SDK in non-browser environment.");
  }

  if (window.FB) {
    return window.FB;
  }

  return new Promise((resolve, reject) => {
    let interval: ReturnType<typeof setInterval> | null = null;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      if (interval) clearInterval(interval);
      window.removeEventListener("facebook-sdk:ready", onReady);
    };

    const timer = setTimeout(() => {
      cleanup();
      reject(new Error(`[Facebook SDK]: Timed out after ${timeoutMs}ms waiting for Facebook SDK.`));
    }, timeoutMs);

    const onReady = () => {
      cleanup();
      if (window.FB) {
        resolve(window.FB);
      } else {
        reject(new Error("[Facebook SDK]: SDK ready event fired but window.FB was not found."));
      }
    };

    window.addEventListener("facebook-sdk:ready", onReady);

    interval = setInterval(() => {
      if (window.FB) {
        cleanup();
        resolve(window.FB);
      }
    }, 100);
  });
}
