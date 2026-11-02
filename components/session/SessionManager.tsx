"use client";

import React, { useEffect, useRef, useState, useCallback } from "react";
import { usePathname, useRouter } from "next/navigation";
import { cleanupSessionData } from "@/lib/store";
import { disconnectSocketClient } from "@/lib/socket/client";

/**
 * Exactly 30 minutes of inactivity timeout in milliseconds:
 * 30 minutes = 1,800 seconds = 1,800,000 milliseconds.
 */
export const INACTIVITY_TIMEOUT_MS = 30 * 60 * 1000;

/**
 * 1 minute warning window before logout in milliseconds:
 * 1 minute = 60 seconds = 60,000 milliseconds.
 */
export const WARN_BEFORE_TIMEOUT_MS = 1 * 60 * 1000;

/**
 * Inactivity threshold when the warning prompt appears:
 * 29 minutes = 1,740,000 milliseconds.
 */
export const WARN_THRESHOLD_MS = INACTIVITY_TIMEOUT_MS - WARN_BEFORE_TIMEOUT_MS;

/**
 * Interval between inactivity checks: 1 second.
 * Ensures the 60-second warning countdown ticks down smoothly and accurately.
 */
const CHECK_INTERVAL_MS = 1000;

/**
 * Throttle interval for server keepalive refresh during active interaction: 2 minutes.
 * If user is actively typing or clicking, the session cookie is refreshed at most once every 2 minutes.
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

  // Modal visibility states
  const [isWarningOpen, setIsWarningOpen] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(60);
  const [isExpiredAlertOpen, setIsExpiredAlertOpen] = useState(false);
  const [isExtending, setIsExtending] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());
  const lastKeepaliveRef = useRef<number>(Date.now());
  const isLoggingOutRef = useRef<boolean>(false);
  const isWarningOpenRef = useRef<boolean>(false);

  // Keep ref synchronized with state for event listeners
  useEffect(() => {
    isWarningOpenRef.current = isWarningOpen;
  }, [isWarningOpen]);

  // Perform full cleanup across client storage, sockets, and server cookies
  const handleSessionExpired = useCallback(
    async (broadcast: boolean = true) => {
      if (isLoggingOutRef.current) return;
      isLoggingOutRef.current = true;

      setIsWarningOpen(false);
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
        setIsExpiredAlertOpen(false);
        router.replace("/login?expired=true");
      }, 2500);
    },
    [router]
  );

  // Extend session: refreshed via POST /api/auth/session and resets timers
  const handleExtendSession = useCallback(async () => {
    if (isLoggingOutRef.current || isExtending) return;
    setIsExtending(true);

    try {
      const res = await fetch("/api/auth/session", { method: "POST" });
      if (res.status === 401) {
        handleSessionExpired(true);
        return;
      }

      const now = Date.now();
      lastActivityRef.current = now;
      lastKeepaliveRef.current = now;

      try {
        localStorage.setItem(STORAGE_LAST_ACTIVITY, String(now));
        localStorage.setItem(
          STORAGE_SESSION_EVENT,
          JSON.stringify({ type: "EXTEND", timestamp: now })
        );
      } catch {}

      setIsWarningOpen(false);
      setSecondsRemaining(60);
    } catch (err) {
      console.error("[SessionManager] Failed to extend session:", err);
    } finally {
      setIsExtending(false);
    }
  }, [handleSessionExpired, isExtending]);

  // Manual redirect button click on expired modal
  const handleAcknowledgeExpired = () => {
    setIsExpiredAlertOpen(false);
    router.replace("/login?expired=true");
  };

  // Activity handler: updates timestamp and throttles server keepalive
  const recordUserActivity = useCallback(() => {
    if (isLoggingOutRef.current) return;

    // If the warning dialog is actively displaying, user action is handled via explicit buttons
    if (isWarningOpenRef.current) return;

    const now = Date.now();
    lastActivityRef.current = now;

    try {
      localStorage.setItem(STORAGE_LAST_ACTIVITY, String(now));
    } catch {}

    // Send keepalive to extend server session if user is actively interacting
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
    // 1. Skip on unauthenticated/public pages and ensure alerts are closed
    if (isPublicRoute(pathname)) {
      setIsWarningOpen(false);
      setIsExpiredAlertOpen(false);
      return;
    }

    // 2. Check if session marker exists: If not logged in, never track inactivity or trigger popups
    const hasActiveCookie = hasSessionActiveCookie();
    if (!hasActiveCookie) {
      setIsWarningOpen(false);
      setIsExpiredAlertOpen(false);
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
          // If remote tab had activity within 29 minutes, dismiss warning modal
          if (Date.now() - remoteTime < WARN_THRESHOLD_MS) {
            setIsWarningOpen(false);
          }
        }
      } else if (event.key === STORAGE_SESSION_EVENT && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue);
          if (parsed?.type === "EXPIRED") {
            setIsWarningOpen(false);
            handleSessionExpired(false);
          } else if (parsed?.type === "EXTEND") {
            lastActivityRef.current = parsed.timestamp || Date.now();
            setIsWarningOpen(false);
            setSecondsRemaining(60);
          }
        } catch {}
      }
    };
    window.addEventListener("storage", handleStorageEvent);

    // Periodic timer checking if 29 minutes (warning) or 30 minutes (logout) have elapsed
    const intervalTimer = setInterval(() => {
      if (isLoggingOutRef.current) return;

      const idleTime = Date.now() - lastActivityRef.current;

      // 1. Total 30 minutes expired: logout session
      if (idleTime >= INACTIVITY_TIMEOUT_MS) {
        setIsWarningOpen(false);
        handleSessionExpired(true);
      }
      // 2. In 1-minute warning window (between 29 and 30 minutes)
      else if (idleTime >= WARN_THRESHOLD_MS) {
        const remainingSec = Math.max(
          0,
          Math.ceil((INACTIVITY_TIMEOUT_MS - idleTime) / 1000)
        );
        setIsWarningOpen(true);
        setSecondsRemaining(remainingSec);
      }
      // 3. Normal active state (< 29 minutes)
      else {
        setIsWarningOpen(false);
      }
    }, CHECK_INTERVAL_MS);

    // Keyboard shortcut for warning dialog: Enter extends session, Escape logs out
    const handleKeyDown = (e: KeyboardEvent) => {
      if (isWarningOpenRef.current) {
        if (e.key === "Enter") {
          e.preventDefault();
          handleExtendSession();
        } else if (e.key === "Escape") {
          e.preventDefault();
          handleSessionExpired(true);
        }
      }
    };
    window.addEventListener("keydown", handleKeyDown);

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
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pagehide", handlePageHide);
    };
  }, [pathname, recordUserActivity, handleSessionExpired, handleExtendSession]);

  return (
    <>
      {/* 1-Minute Inactivity Warning Prompt (At 29m Inactivity) */}
      {isWarningOpen && (
        <div
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="session-warning-title"
          aria-describedby="session-warning-desc"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-200"
        >
          <div className="w-full max-w-md rounded-3xl bg-white p-6 sm:p-8 shadow-2xl border border-slate-100 text-center animate-in zoom-in-95 duration-200 space-y-4">
            {/* Animated Circular Countdown Badge */}
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-amber-50 border-4 border-amber-200 relative shadow-inner">
              <span
                className={`text-2xl font-black font-mono tracking-tight transition-colors ${
                  secondsRemaining <= 15 ? "text-rose-600 animate-pulse" : "text-amber-600"
                }`}
              >
                {secondsRemaining}s
              </span>
            </div>

            <div className="space-y-2">
              <h3
                id="session-warning-title"
                className="text-xl font-bold text-slate-900 tracking-tight"
              >
                Session Expiring Soon
              </h3>

              <p
                id="session-warning-desc"
                className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto"
              >
                You have been inactive for 29 minutes. For your security, you will be automatically logged out in{" "}
                <strong
                  className={`font-semibold ${
                    secondsRemaining <= 15 ? "text-rose-600" : "text-amber-700"
                  }`}
                >
                  {secondsRemaining} second{secondsRemaining !== 1 ? "s" : ""}
                </strong>{" "}
                unless you extend your session.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={handleExtendSession}
                disabled={isExtending}
                className="w-full rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold py-3 px-4 shadow-md transition-all active:scale-[0.98] cursor-pointer flex items-center justify-center gap-2 text-sm disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isExtending ? (
                  <>
                    <svg
                      className="w-4 h-4 animate-spin text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                    >
                      <circle
                        className="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        strokeWidth="4"
                      />
                      <path
                        className="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8H4z"
                      />
                    </svg>
                    <span>Extending Session...</span>
                  </>
                ) : (
                  <>
                    <svg
                      className="w-4 h-4 text-emerald-100"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2.5}
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                    <span>Extend Session (Stay Logged In)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSessionExpired(true)}
                disabled={isExtending}
                className="w-full rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 hover:text-slate-800 font-medium py-2 px-4 transition-colors cursor-pointer text-xs"
              >
                Log Out Now
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Session Expired Alert Modal (After 30m Total Inactivity or 1m with No Action) */}
      {isExpiredAlertOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="session-expired-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4 animate-in fade-in duration-200"
        >
          <div className="w-full max-w-sm rounded-3xl bg-white p-6 shadow-2xl border border-slate-200 text-center animate-in zoom-in-95 duration-200">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-rose-50 text-rose-600 border border-rose-100 shadow-inner">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="h-7 w-7"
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
              Your session expired due to 30 minutes of inactivity. Please log in again to continue.
            </p>

            <button
              type="button"
              onClick={handleAcknowledgeExpired}
              className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-700 transition-colors cursor-pointer active:scale-[0.98]"
            >
              Log In
            </button>
          </div>
        </div>
      )}
    </>
  );
}
