"use client";

import React, { useState, useEffect, useCallback } from "react";

interface DiagnosticData {
  success: boolean;
  wabaId?: string;
  phoneNumberId?: string;
  isSubscribed: boolean;
  phoneOverride?: {
    overrideCallbackUri?: string | null;
    error?: string;
  };
  phoneStatus?: {
    status?: string;
    codeVerificationStatus?: string;
    displayPhoneNumber?: string;
    error?: string;
  };
  appMode?: "live" | "development";
  appModeAdvisory?: string;
  subscriptions?: any[];
  error?: string;
}

interface WhatsAppWebhookDiagnosticCardProps {
  isConnected: boolean;
}

// Lightweight inline SVG icons
function RadioIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <circle cx="12" cy="12" r="2" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.24 7.76a6 6 0 010 8.49m-8.48-.01a6 6 0 010-8.49m11.31-2.82a10 10 0 010 14.14m-14.14 0a10 10 0 010-14.14" />
    </svg>
  );
}

function CheckCircleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function AlertTriangleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  );
}

function XCircleIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function RefreshIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  );
}

function WrenchIcon({ className = "w-3.5 h-3.5" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" />
    </svg>
  );
}

function ShieldCheckIcon({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  );
}

export default function WhatsAppWebhookDiagnosticCard({
  isConnected,
}: WhatsAppWebhookDiagnosticCardProps) {
  const [data, setData] = useState<DiagnosticData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isRepairing, setIsRepairing] = useState(false);
  const [isClearingOverride, setIsClearingOverride] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; message: string } | null>(
    null
  );

  const fetchDiagnostics = useCallback(async () => {
    if (!isConnected) return;
    setIsLoading(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/whatsapp/subscribe", {
        method: "GET",
        headers: { Accept: "application/json" },
      });
      const json: DiagnosticData = await res.json();
      if (res.ok && json.success) {
        setData(json);
      } else {
        setData(json);
        setFeedback({
          type: "error",
          message: json.error || "Failed to load webhook health diagnostics.",
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Network error fetching diagnostics";
      setFeedback({ type: "error", message: msg });
    } finally {
      setIsLoading(false);
    }
  }, [isConnected]);

  useEffect(() => {
    fetchDiagnostics();
  }, [fetchDiagnostics]);

  const handleRepairSubscription = async () => {
    setIsRepairing(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/whatsapp/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ action: "subscribe" }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setFeedback({
          type: "success",
          message: "WABA webhook subscription repaired successfully! Meta is now dispatching live messages.",
        });
        await fetchDiagnostics();
      } else {
        setFeedback({
          type: "error",
          message: json.error || "Failed to subscribe WABA to Meta App.",
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Network error repairing subscription";
      setFeedback({ type: "error", message: msg });
    } finally {
      setIsRepairing(false);
    }
  };

  const handleClearOverride = async () => {
    setIsClearingOverride(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/whatsapp/subscribe", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ action: "clear_overrides" }),
      });
      const json = await res.json();
      if (res.ok && json.success) {
        setFeedback({
          type: "success",
          message: "Phone-level webhook override cleared and WABA re-subscribed to this portal.",
        });
        await fetchDiagnostics();
      } else {
        setFeedback({
          type: "error",
          message: json.error || "Failed to clear webhook override.",
        });
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Network error clearing override";
      setFeedback({ type: "error", message: msg });
    } finally {
      setIsClearingOverride(false);
    }
  };

  if (!isConnected) {
    return null;
  }

  const isSubscribed = Boolean(data?.isSubscribed);
  const overrideUri = data?.phoneOverride?.overrideCallbackUri;
  const phoneStatus = data?.phoneStatus?.status || "UNKNOWN";
  const isPhoneConnected = phoneStatus === "CONNECTED";
  const isDevMode = data?.appMode === "development";

  return (
    <div className="rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 shadow-sm overflow-hidden">
      {/* Header */}
      <div className="px-6 py-5 border-b border-gray-200 dark:border-gray-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
            <RadioIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-gray-900 dark:text-white flex items-center gap-2">
              Inbound Webhook & Pipeline Health
              {isSubscribed && isPhoneConnected ? (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
                  Healthy
                </span>
              ) : (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400">
                  Action Required
                </span>
              )}
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400">
              Real-time diagnostic verification of Meta Cloud API incoming message routing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchDiagnostics}
            disabled={isLoading || isRepairing || isClearingOverride}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-gray-300 dark:border-gray-700 bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshIcon className={`w-3.5 h-3.5 ${isLoading ? "animate-spin" : ""}`} />
            Refresh
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
      {feedback && (
        <div
          className={`px-6 py-3 text-xs flex items-center gap-2 border-b ${
            feedback.type === "success"
              ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/50"
              : "bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-300 border-rose-200 dark:border-rose-900/50"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircleIcon className="w-4 h-4 flex-shrink-0" />
          ) : (
            <AlertTriangleIcon className="w-4 h-4 flex-shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* App Mode Advisory (Dev Mode Alert) */}
      {isDevMode && (
        <div className="px-6 py-3.5 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-200 dark:border-amber-900/50 flex items-start gap-3">
          <AlertTriangleIcon className="w-4 h-4 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 dark:text-amber-200">
            <p className="font-medium">Meta App is operating in Development Mode</p>
            <p className="mt-0.5 text-amber-800/90 dark:text-amber-300/80">
              Meta edge servers silently block inbound webhooks from external customers while in Development Mode. Only phone numbers registered as App Roles (Admin, Developer, Tester in Meta App Dashboard) will trigger message delivery. Switch your app to <strong>Live Mode</strong> in Meta Dashboard header to receive messages from real users.
            </p>
          </div>
        </div>
      )}

      {/* Diagnostic Metrics Grid */}
      <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Metric 1: WABA App Subscription */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-4 flex flex-col justify-between bg-gray-50/50 dark:bg-gray-800/30">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                WABA Subscription
              </span>
              {isSubscribed ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircleIcon className="w-4 h-4" />
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  <XCircleIcon className="w-4 h-4" />
                  Missing
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
              {isSubscribed
                ? "WABA is authorized to stream live customer messages to this app."
                : "Live messages cannot reach this portal until WABA is subscribed."}
            </p>
          </div>

          {!isSubscribed && (
            <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700">
              <button
                type="button"
                onClick={handleRepairSubscription}
                disabled={isRepairing}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-emerald-600 hover:bg-emerald-700 text-white transition disabled:opacity-50 shadow-sm cursor-pointer"
              >
                <WrenchIcon className={`w-3.5 h-3.5 ${isRepairing ? "animate-spin" : ""}`} />
                {isRepairing ? "Subscribing..." : "Repair Webhook Subscription"}
              </button>
            </div>
          )}
        </div>

        {/* Metric 2: Phone Cloud API Status */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-4 flex flex-col justify-between bg-gray-50/50 dark:bg-gray-800/30">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                Phone Number Status
              </span>
              {isPhoneConnected ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <CheckCircleIcon className="w-4 h-4" />
                  {phoneStatus}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-600 dark:text-amber-400">
                  <AlertTriangleIcon className="w-4 h-4" />
                  {phoneStatus}
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-gray-600 dark:text-gray-300">
              {data?.phoneStatus?.displayPhoneNumber
                ? `Active number: ${data.phoneStatus.displayPhoneNumber}`
                : "Connected to Meta Cloud API stack."}
            </p>
          </div>

          <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 dark:text-gray-400">
            PIN Verification: {data?.phoneStatus?.codeVerificationStatus || "VERIFIED"}
          </div>
        </div>

        {/* Metric 3: Webhook Routing Overrides */}
        <div className="rounded-lg border border-gray-200 dark:border-gray-800 p-4 flex flex-col justify-between bg-gray-50/50 dark:bg-gray-800/30">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-gray-500 dark:text-gray-400">
                Routing Destination
              </span>
              {!overrideUri ? (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                  <ShieldCheckIcon className="w-4 h-4" />
                  Direct
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 dark:text-rose-400">
                  <AlertTriangleIcon className="w-4 h-4" />
                  Override Detected
                </span>
              )}
            </div>
            <p className="mt-2 text-xs text-gray-600 dark:text-gray-300 break-all">
              {overrideUri
                ? `Redirected to external endpoint: ${overrideUri}`
                : "Receiving events via standard app webhook URL."}
            </p>
          </div>

          {overrideUri && (
            <div className="mt-4 pt-3 border-t border-gray-200 dark:border-gray-700">
              <button
                type="button"
                onClick={handleClearOverride}
                disabled={isClearingOverride}
                className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-rose-600 hover:bg-rose-700 text-white transition disabled:opacity-50 shadow-sm cursor-pointer"
              >
                <WrenchIcon className={`w-3.5 h-3.5 ${isClearingOverride ? "animate-spin" : ""}`} />
                {isClearingOverride ? "Clearing..." : "Clear Override & Route Here"}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Footer Diagnostic Metadata */}
      <div className="px-6 py-3.5 bg-gray-50/80 dark:bg-gray-800/40 border-t border-gray-200 dark:border-gray-800 text-[11px] text-gray-500 dark:text-gray-400 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-4">
          <span>WABA ID: <code className="font-mono text-gray-700 dark:text-gray-300">{data?.wabaId || "N/A"}</code></span>
          <span>Phone ID: <code className="font-mono text-gray-700 dark:text-gray-300">{data?.phoneNumberId || "N/A"}</code></span>
        </div>
        <div className="flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400 font-medium">
          <CheckCircleIcon className="w-3.5 h-3.5" />
          Endpoint: <code className="font-mono">/api/whatsapp/webhook</code> (20s SLA Guard Active)
        </div>
      </div>
    </div>
  );
}
