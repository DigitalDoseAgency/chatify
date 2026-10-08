"use client";

import Script from "next/script";
import React, { useEffect, useState } from "react";
import type {} from "@/types/facebook-sdk";
import {
  getMetaAppId,
  getMetaConfigId,
  META_API_VERSION,
} from "@/lib/meta/constants";
import {
  setupFacebookSdk,
  isFacebookSdkReady,
  getFacebookSdk,
  type FacebookSdkInitOptions,
} from "@/lib/meta/facebook-sdk";

export interface FacebookSdkProps extends FacebookSdkInitOptions {}

/**
 * Initializes and manages the official Meta Facebook JavaScript SDK (v26.0)
 * Asynchronously loads connect.facebook.net/en_US/sdk.js without blocking initial hydration.
 */
export default function FacebookSdk({
  appId: customAppId,
  version = META_API_VERSION,
  cookie = true,
  xfbml = true,
  autoLogAppEvents = true,
}: FacebookSdkProps) {
  const appId = customAppId !== undefined ? customAppId : getMetaAppId();

  useEffect(() => {
    setupFacebookSdk({
      appId,
      version,
      cookie,
      xfbml,
      autoLogAppEvents,
    });
  }, [appId, version, cookie, xfbml, autoLogAppEvents]);

  // If no appId configured, skip injecting external script
  if (!appId) {
    return null;
  }

  return (
    <Script
      id="facebook-jssdk"
      src="https://connect.facebook.net/en_US/sdk.js"
      strategy="afterInteractive"
      crossOrigin="anonymous"
      onLoad={() => {
        // Run setup again in case script loaded after render
        setupFacebookSdk({
          appId,
          version,
          cookie,
          xfbml,
          autoLogAppEvents,
        });
      }}
      onError={(e) => {
        console.error(
          "[Facebook SDK]: Failed to load connect.facebook.net/en_US/sdk.js:",
          e
        );
      }}
    />
  );
}

/**
 * Custom React Hook for components to query SDK readiness and configuration
 */
export function useFacebookSdk() {
  const [isReady, setIsReady] = useState(() => isFacebookSdkReady());
  const appId = getMetaAppId();
  const configId = getMetaConfigId();

  useEffect(() => {
    if (isFacebookSdkReady()) {
      setIsReady(true);
      return;
    }

    const onReady = () => setIsReady(true);
    window.addEventListener("facebook-sdk:ready", onReady);
    return () => {
      window.removeEventListener("facebook-sdk:ready", onReady);
    };
  }, []);

  return {
    isReady,
    appId,
    configId,
    fb: getFacebookSdk(),
  };
}
