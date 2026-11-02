"use client";

import React, { useState, useEffect } from "react";
import { type AdminSubscriptionDetail } from "@/lib/db/queries/subscriptions";

interface CancelSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: AdminSubscriptionDetail | null;
  onConfirm: (immediately: boolean) => Promise<void>;
  isLoading: boolean;
}

export function CancelSubscriptionModal({
  isOpen,
  onClose,
  subscription,
  onConfirm,
  isLoading,
}: CancelSubscriptionModalProps) {
  const [cancelImmediately, setCancelImmediately] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setCancelImmediately(false);
    }
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !subscription) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;
    await onConfirm(cancelImmediately);
  };

  const periodEndDate = subscription.subscription.currentPeriodEnd
    ? new Date(subscription.subscription.currentPeriodEnd).toLocaleDateString()
    : "current period end";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-sub-title"
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-xs animate-in fade-in-50 duration-150"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
              </svg>
            </div>
            <div>
              <h3 id="cancel-sub-title" className="text-sm font-bold text-slate-900">
                Cancel Subscription
              </h3>
              <p className="text-xs text-slate-500">
                Select the cancellation mode for {subscription.user?.username || "this tenant"}.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            title="Close"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2.5">
            {/* Mode 1: Cancel at end of cycle */}
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border transition cursor-pointer bg-white ${
                !cancelImmediately
                  ? "border-[#008069] ring-2 ring-[#008069]/20 shadow-xs"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <input
                type="radio"
                name="cancelMode"
                checked={!cancelImmediately}
                onChange={() => setCancelImmediately(false)}
                className="mt-0.5 text-[#008069] focus:ring-[#008069]"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-900 block">
                  Cancel at End of Cycle (Recommended)
                </span>
                <span className="text-slate-500 text-[11px] block mt-0.5">
                  Preserves platform access until {periodEndDate}, then halts recurring auto-renewals with Razorpay.
                </span>
              </div>
            </label>

            {/* Mode 2: Cancel immediately */}
            <label
              className={`flex items-start gap-3 p-3.5 rounded-xl border transition cursor-pointer bg-white ${
                cancelImmediately
                  ? "border-rose-500 ring-2 ring-rose-500/20 shadow-xs"
                  : "border-slate-200 hover:border-slate-300"
              }`}
            >
              <input
                type="radio"
                name="cancelMode"
                checked={cancelImmediately}
                onChange={() => setCancelImmediately(true)}
                className="mt-0.5 text-rose-600 focus:ring-rose-500"
              />
              <div className="text-xs">
                <span className="font-bold text-slate-900 block">
                  Cancel Immediately
                </span>
                <span className="text-slate-500 text-[11px] block mt-0.5">
                  Immediately revokes platform entitlements and cancels the active payment mandate with the bank.
                </span>
              </div>
            </label>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              Keep Active
            </button>
            <button
              type="submit"
              disabled={isLoading}
              className="px-5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Processing...</span>
                </>
              ) : (
                <span>Confirm Cancellation</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
