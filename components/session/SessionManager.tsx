"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { cleanupSessionData } from "@/lib/store";
import { disconnectSocketClient } from "@/lib/socket/client";

/**
 * 30 minutes of inactivity timeout in milliseconds:
 * 30 minutes = 1,800 seconds = 1,800,000 milliseconds.
 */
export const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

/**
 * Interval between inactivity checks: 5 seconds.
 */
const CHECK_INTERVAL_MS = 5 * 1000;

/**
 * Throttle interval for server keepalive refresh: 2 minutes.
 * If user is actively interacting, the session cookie is refreshed at most once every 2 minutes.
 */
const KEEPALIVE_INTERVAL_MS = 2 * 60 * 1000;

const STORAGE_LAST_ACTIVITY = "whatsapp_portal_last_activity";
const STORAGE_SESSION_EVENT = "whatsapp_portal_session_event";

function isPublicRoute(pathname: string | null): boolean {
  if (!pathname) return false;
  return (
    pathname.startsWith("/login") ||
    pathname.startsWith("/register") ||
    pathname.startsWith("/privacy-policy")
  );
}

function hasSessionActiveCookie(): boolean {
  if (typeof document === "undefined") return false;
  return document.cookie.split(";").some((c) => c.trim().startsWith("session_active="));
}

export default function SessionManager() {
  const pathname = usePathname();
  const router = useRouter();

  const [isExpiredAlertOpen, setIsExpiredAlertOpen] = useState(false);
  const lastActivityRef = useRef<number>(Date.now());
  const lastKeepaliveRef = useRef<number>(Date.now());
  const isLoggingOutRef = useRef<boolean>(false);

  // Perform full cleanup across client storage, sockets, and server cookies
  const handleSessionExpired = useCallback(
    async (broadcast: boolean = true) => {
      if (isLoggingOutRef.current) return;
      isLoggingOutRef.current = true;

      setIsExpiredAlertOpen(true);

      // 1. Clean up client auth store and storage
      cleanupSessionData();

      // 2. Disconnect any active real-time socket
      try {
        disconnectSocketClient();
      } catch {}

      // 3. Clear server session cookie
      try {
        await fetch("/api/auth/session", { method: "DELETE" });
      } catch {}

      // 4. Broadcast logout to all other open tabs
      if (broadcast && typeof window !== "undefined") {
        try {
          localStorage.setItem(
            STORAGE_SESSION_EVENT,
            JSON.stringify({ type: "EXPIRED", timestamp: Date.now() })
          );
        } catch {}
      }

      // 5. Automatically redirect to login after a brief alert display
      setTimeout(() => {
        router.replace("/login?expired=true");
      }, 2500);
    },
    [router]
  );

  // Manual redirect button click
  const handleAcknowledgeExpired = () => {
    setIsExpiredAlertOpen(false);
    router.replace("/login?expired=true");
  };

  // Activity handler: updates timestamp and throttles server keepalive
  const recordUserActivity = useCallback(() => {
    if (isLoggingOutRef.current) return;

    const now = Date.now();
    lastActivityRef.current = now;

    try {
      localStorage.setItem(STORAGE_LAST_ACTIVITY, String(now));
    } catch {}

    // Send keepalive to extend server session if user is active
    if (now - lastKeepaliveRef.current > KEEPALIVE_INTERVAL_MS) {
      lastKeepaliveRef.current = now;
      fetch("/api/auth/session", { method: "POST" })
        .then((res) => {
          if (res.status === 401) {
            handleSessionExpired(true);
          }
        })
        .catch(() => {});
    }
  }, [handleSessionExpired]);

  useEffect(() => {
    // Skip on unauthenticated/public pages
    if (isPublicRoute(pathname)) {
      return;
    }

    // Check if session marker exists
    const hasActiveCookie = hasSessionActiveCookie();
    // On landing page "/", only track if user is logged in
    if (pathname === "/" && !hasActiveCookie) {
      return;
    }

    const now = Date.now();
    lastActivityRef.current = now;
    lastKeepaliveRef.current = now;
    try {
      localStorage.setItem(STORAGE_LAST_ACTIVITY, String(now));
    } catch {}

    // Event listeners to detect real user activity on the page
    const activityEvents = [
      "mousedown",
      "keydown",
      "scroll",
      "touchstart",
      "click",
    ];

    // Throttled event listener to prevent excessive event loop overhead
    let throttleTimeout: NodeJS.Timeout | null = null;
    const onUserAction = () => {
      if (!throttleTimeout) {
        throttleTimeout = setTimeout(() => {
          throttleTimeout = null;
          recordUserActivity();
        }, 1000);
      }
    };

    activityEvents.forEach((event) => {
      window.addEventListener(event, onUserAction, { passive: true });
    });

    // Cross-tab synchronization via storage events
    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key === STORAGE_LAST_ACTIVITY && event.newValue) {
        const remoteTime = Number(event.newValue);
        if (!isNaN(remoteTime) && remoteTime > lastActivityRef.current) {
          lastActivityRef.current = remoteTime;
        }
      } else if (event.key === STORAGE_SESSION_EVENT && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue);
          if (parsed?.type === "EXPIRED") {
            handleSessionExpired(false);
          }
        } catch {}
      }
    };
    window.addEventListener("storage", handleStorageEvent);

    // Periodic timer checking if 30 minutes of inactivity have elapsed
    const intervalTimer = setInterval(() => {
      if (isLoggingOutRef.current) return;

      const idleTime = Date.now() - lastActivityRef.current;
      if (idleTime >= INACTIVITY_TIMEOUT_MS) {
        handleSessionExpired(true);
      }
    }, CHECK_INTERVAL_MS);

    // Cleanup on window close or tab exit
    const handlePageHide = () => {
      try {
        disconnectSocketClient();
      } catch {}
    };
    window.addEventListener("pagehide", handlePageHide);

    return () => {
      if (throttleTimeout) clearTimeout(throttleTimeout);
      clearInterval(intervalTimer);
      activityEvents.forEach((event) => {
        window.removeEventListener(event, onUserAction);
      });
      window.removeEventListener("storage", handleStorageEvent);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [pathname, recordUserActivity, handleSessionExpired]);

  if (!isExpiredAlertOpen) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="session-expired-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4 animate-in fade-in duration-200"
    >
      <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl border border-slate-200 text-center animate-in zoom-in-95 duration-200">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-600">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="h-6 w-6"
          >
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        </div>

        <h3
          id="session-expired-title"
          className="text-lg font-bold text-slate-900 mb-1.5"
        >
          Session Expired
        </h3>

        <p className="text-sm text-slate-600 mb-5 leading-relaxed">
          Session expired. Please login again.
        </p>

        <button
          type="button"
          onClick={handleAcknowledgeExpired}
          className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors cursor-pointer"
        >
          Log In
        </button>
      </div>
    </div>
  );
}
