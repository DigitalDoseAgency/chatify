"use client";

import React, { useState, useEffect } from "react";
import { type AdminSubscriptionDetail } from "@/lib/db/queries/subscriptions";

interface ExtendTrialModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: AdminSubscriptionDetail | null;
  initialDays?: number;
  onConfirm: (additionalDays: number) => Promise<void>;
  isLoading: boolean;
}

export function ExtendTrialModal({
  isOpen,
  onClose,
  subscription,
  initialDays = 7,
  onConfirm,
  isLoading,
}: ExtendTrialModalProps) {
  const [customDaysInput, setCustomDaysInput] = useState<string>(String(initialDays));

  useEffect(() => {
    if (isOpen) {
      setCustomDaysInput(String(initialDays));
    }
  }, [isOpen, initialDays]);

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

  const parsedDays = parseInt(customDaysInput, 10);
  const isValidDays = !isNaN(parsedDays) && parsedDays > 0 && parsedDays <= 365;

  // Base date calculation: if current trial is still in the future, extend from that date; else extend from now
  const currentTrialDate = subscription.subscription.trialEndsAt
    ? new Date(subscription.subscription.trialEndsAt)
    : null;
  const isCurrentlyActive = currentTrialDate && currentTrialDate.getTime() > Date.now();
  const baseDate = isCurrentlyActive && currentTrialDate ? currentTrialDate : new Date();
  const projectedExpiry = isValidDays
    ? new Date(baseDate.getTime() + parsedDays * 86400 * 1000)
    : null;

  const presets = [3, 7, 14, 21, 30, 45, 60];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidDays || isLoading) return;
    await onConfirm(parsedDays);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="extend-trial-title"
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-xs animate-in fade-in-50 duration-150"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <h3 id="extend-trial-title" className="text-sm font-bold text-slate-900">
                Extend Free Trial
              </h3>
              <p className="text-xs text-slate-500">
                Grant custom trial evaluation days without fixed restrictions.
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

        {/* Tenant & Current Status Info */}
        <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Tenant</span>
            <span className="font-semibold text-slate-900 truncate max-w-[200px]">
              {subscription.user?.username || "Tenant"} ({subscription.user?.email || "No email"})
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Plan</span>
            <span className="font-bold text-[#008069]">{subscription.plan?.name || "Free Trial"}</span>
          </div>
          <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
            <span className="text-slate-500 font-medium">Current Status</span>
            {isCurrentlyActive && currentTrialDate ? (
              <span className="font-medium text-blue-700 inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-blue-600" />
                Expires {currentTrialDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
              </span>
            ) : (
              <span className="font-medium text-amber-700 inline-flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-600" />
                {currentTrialDate ? "Trial Over (starts from today)" : "Not set (starts from today)"}
              </span>
            )}
          </div>
        </div>

        {/* Custom Days Input Section */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="custom-trial-days" className="text-xs font-bold text-slate-700">
                Additional Days to Add
              </label>
              <span className="text-[11px] text-slate-400">1 to 365 days</span>
            </div>

            {/* Stepper Input */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const cur = parseInt(customDaysInput, 10) || 1;
                  const next = Math.max(1, cur - 1);
                  setCustomDaysInput(String(next));
                }}
                className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-base flex items-center justify-center transition select-none cursor-pointer"
                title="Decrease 1 day"
              >
                -
              </button>

              <div className="relative flex-1">
                <input
                  id="custom-trial-days"
                  type="number"
                  min="1"
                  max="365"
                  step="1"
                  value={customDaysInput}
                  onChange={(e) => setCustomDaysInput(e.target.value)}
                  placeholder="e.g. 5, 10, 30"
                  className="w-full h-10 px-3.5 pr-14 rounded-xl border border-slate-300 focus:border-[#008069] focus:ring-1 focus:ring-[#008069] text-sm font-bold text-slate-900 bg-white outline-none transition"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400 select-none">
                  Days
                </span>
              </div>

              <button
                type="button"
                onClick={() => {
                  const cur = parseInt(customDaysInput, 10) || 0;
                  const next = Math.min(365, cur + 1);
                  setCustomDaysInput(String(next));
                }}
                className="w-10 h-10 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold text-base flex items-center justify-center transition select-none cursor-pointer"
                title="Increase 1 day"
              >
                +
              </button>
            </div>

            {/* Quick Preset Chips */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Quick Presets
              </span>
              <div className="flex items-center flex-wrap gap-1.5">
                {presets.map((d) => {
                  const isSelected = parsedDays === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setCustomDaysInput(String(d))}
                      className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition cursor-pointer ${
                        isSelected
                          ? "bg-[#008069] text-white border-[#008069] shadow-2xs"
                          : "bg-slate-50 hover:bg-slate-100 text-slate-700 border-slate-200"
                      }`}
                    >
                      +{d}d
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Real-time Projected Expiry Calculation */}
          {isValidDays && projectedExpiry ? (
            <div className="p-3.5 rounded-xl border border-slate-200 bg-white space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-900 font-semibold flex items-center gap-1.5">
                  <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  Projected New Expiry
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">
                  +{parsedDays} {parsedDays === 1 ? "day" : "days"} added
                </span>
              </div>
              <div className="text-sm font-bold text-slate-900 font-mono">
                {projectedExpiry.toLocaleDateString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
                <span className="text-xs font-normal text-slate-500 ml-1.5 font-sans">
                  ({projectedExpiry.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })})
                </span>
              </div>
              <p className="text-[11px] text-slate-500">
                Tenant will maintain platform access until this date. Status set to &quot;trialing&quot;.
              </p>
            </div>
          ) : (
            <div className="p-3 rounded-xl border border-rose-200 bg-white text-rose-700 text-xs flex items-center gap-2">
              <svg className="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>Please enter a valid positive number between 1 and 365 days.</span>
            </div>
          )}

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isLoading}
              className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isValidDays || isLoading}
              className="px-5 py-2 rounded-xl bg-[#008069] hover:bg-[#00725c] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Extending...</span>
                </>
              ) : (
                <span>
                  Confirm Extension {isValidDays ? `(+${parsedDays} ${parsedDays === 1 ? "Day" : "Days"})` : ""}
                </span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
