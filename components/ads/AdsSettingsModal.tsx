"use client";

import React, { useState, useTransition } from "react";

interface AdsSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  adAccountId?: string | null;
  facebookPageId?: string | null;
  onSwitchAccount: () => void;
  onDisconnected: () => void;
}

export default function AdsSettingsModal({
  isOpen,
  onClose,
  adAccountId,
  facebookPageId,
  onSwitchAccount,
  onDisconnected,
}: AdsSettingsModalProps) {
  const [isDisconnecting, startDisconnect] = useTransition();
  const [showConfirm, setShowConfirm] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDisconnect = () => {
    setErrorMessage(null);
    startDisconnect(async () => {
      try {
        const res = await fetch("/api/ads/disconnect", {
          method: "POST",
        });
        const contentType = res.headers.get("content-type") || "";
        const data = contentType.includes("application/json")
          ? await res.json().catch(() => null)
          : null;

        if (res.ok && data?.success) {
          onDisconnected();
          onClose();
        } else {
          setErrorMessage(data?.error || `Failed to disconnect Meta Ads (${res.status}).`);
        }
      } catch (err: unknown) {
        setErrorMessage(
          err instanceof Error ? err.message : "Network error disconnecting."
        );
      }
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-xs animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-xl border border-slate-200 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
          <div>
            <h3 className="text-base sm:text-lg font-bold text-slate-900">
              Meta Ads Settings
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Manage your connected Meta Ad Account and Facebook Page.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 transition-colors"
          >
            ✕
          </button>
        </div>

        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
            {errorMessage}
          </div>
        )}

        {/* Current Info Cards */}
        <div className="space-y-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/60 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Connected Ad Account ID
            </span>
            <span className="text-xs font-mono font-bold text-slate-900 block">
              {adAccountId || "None configured"}
            </span>
          </div>

          {facebookPageId && (
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/60 space-y-1">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                Linked Facebook Page ID
              </span>
              <span className="text-xs font-mono font-bold text-slate-900 block">
                {facebookPageId}
              </span>
            </div>
          )}

          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/60 space-y-1">
            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 block">
              Token Authorization
            </span>
            <span className="text-xs font-semibold text-emerald-900 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              Dedicated Meta Marketing Access Token Active
            </span>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2 pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => {
              onClose();
              onSwitchAccount();
            }}
            className="w-full py-2.5 px-4 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition-all text-center cursor-pointer shadow-2xs"
          >
            Switch Ad Account or Page
          </button>

          {!showConfirm ? (
            <button
              type="button"
              onClick={() => setShowConfirm(true)}
              className="w-full py-2.5 px-4 rounded-xl text-red-600 hover:bg-red-50 text-xs font-bold transition-all text-center cursor-pointer"
            >
              Disconnect Meta Ads Integration
            </button>
          ) : (
            <div className="p-3 rounded-2xl bg-red-50 border border-red-200 space-y-2 text-center animate-in fade-in duration-150">
              <p className="text-xs font-bold text-red-800">
                Are you sure you want to disconnect?
              </p>
              <p className="text-[11px] text-red-600 leading-relaxed">
                Your WhatsApp messaging and live conversations will remain active.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowConfirm(false)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleDisconnect}
                  disabled={isDisconnecting}
                  className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {isDisconnecting ? "Disconnecting..." : "Yes, Disconnect"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
