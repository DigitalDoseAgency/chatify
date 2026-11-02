"use client";

import React, { useState, useEffect } from "react";
import { type Plan } from "@/lib/db/schema/plans";
import { type AdminSubscriptionDetail } from "@/lib/db/queries/subscriptions";

interface OverridePlanModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: AdminSubscriptionDetail | null;
  availablePlans: Plan[];
  onConfirm: (targetPlanId: string) => Promise<void>;
  isLoading: boolean;
}

export function OverridePlanModal({
  isOpen,
  onClose,
  subscription,
  availablePlans,
  onConfirm,
  isLoading,
}: OverridePlanModalProps) {
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");

  useEffect(() => {
    if (isOpen && availablePlans.length > 0) {
      setSelectedPlanId(subscription?.plan?.id || availablePlans[0].id);
    }
  }, [isOpen, subscription, availablePlans]);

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
    if (!selectedPlanId || isLoading) return;
    await onConfirm(selectedPlanId);
  };

  const currentPlan = availablePlans.find((p) => p.id === selectedPlanId);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="override-plan-title"
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-xs animate-in fade-in-50 duration-150"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-5">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-200 flex items-center justify-center text-indigo-600 shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
              </svg>
            </div>
            <div>
              <h3 id="override-plan-title" className="text-sm font-bold text-slate-900">
                Administrator Plan Override
              </h3>
              <p className="text-xs text-slate-500">
                Immediately assign a plan tier to this tenant account.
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

        {/* Target Tenant Info */}
        <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Tenant</span>
            <span className="font-semibold text-slate-900">
              {subscription.user?.username || "Tenant"}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-medium">Current Plan</span>
            <span className="font-bold text-slate-700">
              {subscription.plan?.name || "Unassigned"} (₹{subscription.plan?.price || "0"})
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="target-plan-select" className="text-xs font-bold text-slate-700 block">
              Target Plan Tier
            </label>
            <select
              id="target-plan-select"
              value={selectedPlanId}
              onChange={(e) => setSelectedPlanId(e.target.value)}
              className="w-full text-xs p-3 rounded-xl border border-slate-200 bg-white font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-indigo-600"
            >
              {availablePlans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} &mdash; ₹{p.price} / {p.billingCycle}
                </option>
              ))}
            </select>
          </div>

          {currentPlan && (
            <div className="p-3 rounded-xl bg-white border border-slate-200 text-xs text-slate-900 space-y-1">
              <span className="font-bold block text-[11px] uppercase tracking-wider text-slate-500">
                Plan Limits Summary
              </span>
              <div className="grid grid-cols-2 gap-1.5 text-[11px] pt-1 text-slate-700">
                <div>WhatsApp Numbers: <strong className="font-bold text-slate-900">{currentPlan.maxWhatsappNumbers}</strong></div>
                <div>Team Members: <strong className="font-bold text-slate-900">{currentPlan.maxTeamMembers}</strong></div>
                <div>Contacts: <strong className="font-bold text-slate-900">{currentPlan.maxContacts.toLocaleString()}</strong></div>
                <div>Messages: <strong className="font-bold text-slate-900">{currentPlan.maxMessages ? currentPlan.maxMessages.toLocaleString() : "Unlimited"}</strong></div>
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-500">
            Note: Overriding the plan updates the user&apos;s quotas immediately and sets subscription status to &quot;active&quot;.
          </p>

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
              disabled={!selectedPlanId || isLoading}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-bold shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
            >
              {isLoading ? (
                <>
                  <svg className="w-3.5 h-3.5 animate-spin" viewBox="0 0 24 24" fill="none">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                  </svg>
                  <span>Applying...</span>
                </>
              ) : (
                <span>Apply Plan Override</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
