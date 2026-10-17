"use client";

import React, { useState } from "react";
import Link from "next/link";
import { type Plan } from "@/lib/db/schema/plans";
import { type UserPlanUsage } from "@/lib/db/queries/plans";

interface UserPlansClientProps {
  initialActivePlan: Plan;
  initialUsage: UserPlanUsage;
  availablePlans: Plan[];
}

export default function UserPlansClient({
  initialActivePlan,
  initialUsage,
  availablePlans,
}: UserPlansClientProps) {
  const [activePlan, setActivePlan] = useState<Plan>(initialActivePlan);
  const [usage] = useState<UserPlanUsage>(initialUsage);
  const [isSwitchingModalOpen, setIsSwitchingModalOpen] = useState(false);
  const [selectedPlanForSwitch, setSelectedPlanForSwitch] = useState<Plan | null>(null);
  const [isSubmittingSwitch, setIsSubmittingSwitch] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Quota percentages
  const contactsPct = activePlan.maxContacts > 0
    ? Math.min(100, Math.round((usage.contactsCount / activePlan.maxContacts) * 100))
    : 0;

  const campaignsPct = activePlan.maxCampaigns > 0
    ? Math.min(100, Math.round((usage.campaignsCount / activePlan.maxCampaigns) * 100))
    : 0;

  const agentsPct = activePlan.maxTeamMembers > 0
    ? Math.min(100, Math.round((usage.agentsCount / activePlan.maxTeamMembers) * 100))
    : 0;

  const numbersPct = activePlan.maxWhatsappNumbers > 0
    ? Math.min(100, Math.round((usage.whatsappNumbersCount / activePlan.maxWhatsappNumbers) * 100))
    : 0;

  const handleOpenSwitchModal = (plan: Plan) => {
    if (plan.id === activePlan.id) return;
    setSelectedPlanForSwitch(plan);
    setIsSwitchingModalOpen(true);
  };

  const handleConfirmSwitch = async () => {
    if (!selectedPlanForSwitch) return;
    setIsSubmittingSwitch(true);

    try {
      const res = await fetch("/api/user/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: selectedPlanForSwitch.id }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to switch plan.");
      }

      setActivePlan(selectedPlanForSwitch);
      setIsSwitchingModalOpen(false);
      showToast(json.message || `Successfully switched to "${selectedPlanForSwitch.name}"!`);
    } catch (err: any) {
      showToast(err.message || "Could not complete plan switch.", "error");
    } finally {
      setIsSubmittingSwitch(false);
    }
  };

  const getProgressColor = (pct: number) => {
    if (pct >= 90) return "bg-rose-500";
    if (pct >= 75) return "bg-amber-500";
    return "bg-[#008069]";
  };

  // Clean, professional feature names without technical API jargon
  const featureLabels: Record<string, string> = {
    flow_builder: "Interactive Flows Builder",
    catalog_sync: "Catalog Commerce Sync",
    ai_copilot: "Smart Assistant",
    click_to_whatsapp_ads: "WhatsApp Ads Integration",
    adaptive_throttling: "Rate-Limit Protection",
    dedicated_webhook: "Dedicated Webhook Routing",
    priority_support: "Priority 24/7 Support",
    meta_dataset_sync: "Conversions Dataset Sync",
    broadcasts: "High-Speed Broadcasts",
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-200 pb-16">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-lg border text-xs font-semibold ${
              toastMessage.type === "success"
                ? "bg-[#008069] border-emerald-400/30 text-white"
                : "bg-rose-700 border-rose-500/30 text-white"
            }`}
          >
            {toastMessage.type === "success" ? (
              <svg className="w-4 h-4 text-emerald-200 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-4 h-4 text-rose-200 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
              </svg>
            )}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* 1. HERO: CURRENT ACTIVE PLAN & USAGE METRICS (CLEAN LIGHT DESIGN) */}
      <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-100">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-50 text-[#008069] border border-emerald-200">
                <span className="w-2 h-2 rounded-full bg-[#008069]" />
                Active Subscription
              </span>
              {activePlan.trialDays > 0 && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                  {activePlan.trialDays}-Day Trial Period
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-800">
                {activePlan.name}
              </h1>
            </div>

            <p className="text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
              {activePlan.description || "Active subscription tier with high-speed WhatsApp messaging, broadcast campaigns, and automated flows."}
            </p>
          </div>

          {/* Pricing Display */}
          <div className="flex flex-col sm:items-end bg-slate-50 border border-slate-200/80 rounded-xl p-4 sm:p-5 shrink-0">
            <span className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">
              Current Billing Rate
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-3xl sm:text-4xl font-extrabold text-slate-800">
                {parseFloat(activePlan.price) === 0 ? "Free" : `₹${parseFloat(activePlan.price).toLocaleString("en-IN")}`}
              </span>
              <span className="text-xs text-[#008069] font-medium">
                / {activePlan.billingCycle}
              </span>
            </div>
            <span className="text-[10px] text-slate-500 mt-1">
              Currency: {activePlan.currency} • Status: Active
            </span>
          </div>
        </div>

        {/* 2. REAL-TIME QUOTA & CAPACITY PROGRESS GAUGES */}
        <div className="pt-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-600">
              Live Capacity Quotas & Utilization
            </h2>
            <span className="text-[11px] text-slate-500">
              Reset cycle: {activePlan.billingCycle}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Meter 1: Contacts */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">Contacts Quota</span>
                <span className="font-mono font-semibold text-slate-800">
                  {usage.contactsCount.toLocaleString()} / {activePlan.maxContacts.toLocaleString()}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${getProgressColor(contactsPct)}`}
                  style={{ width: `${contactsPct}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-500">
                <span>{contactsPct}% consumed</span>
                <span>{(activePlan.maxContacts - usage.contactsCount).toLocaleString()} remaining</span>
              </div>
            </div>

            {/* Meter 2: Campaigns */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">Broadcast Campaigns</span>
                <span className="font-mono font-semibold text-slate-800">
                  {usage.campaignsCount} / {activePlan.maxCampaigns}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${getProgressColor(campaignsPct)}`}
                  style={{ width: `${campaignsPct}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-500">
                <span>{campaignsPct}% capacity</span>
                <span>{Math.max(0, activePlan.maxCampaigns - usage.campaignsCount)} slots left</span>
              </div>
            </div>

            {/* Meter 3: Team Members */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">Agent Team Seats</span>
                <span className="font-mono font-semibold text-slate-800">
                  {usage.agentsCount} / {activePlan.maxTeamMembers}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${getProgressColor(agentsPct)}`}
                  style={{ width: `${agentsPct}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-500">
                <span>{agentsPct}% assigned</span>
                <span>{Math.max(0, activePlan.maxTeamMembers - usage.agentsCount)} available</span>
              </div>
            </div>

            {/* Meter 4: WhatsApp Numbers & Messages */}
            <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">WhatsApp Numbers</span>
                <span className="font-mono font-semibold text-slate-800">
                  {usage.whatsappNumbersCount} / {activePlan.maxWhatsappNumbers}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${getProgressColor(numbersPct)}`}
                  style={{ width: `${numbersPct}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-500">
                <span>Max Messages:</span>
                <span className="font-semibold text-slate-800">
                  {activePlan.maxMessages !== null ? `${activePlan.maxMessages.toLocaleString()} / mo` : "Unlimited"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. INCLUDED FEATURES TAGS */}
        {activePlan.features && Object.keys(activePlan.features).length > 0 && (
          <div className="pt-6 mt-6 border-t border-slate-100">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-2.5">
              Included Entitlements & Features
            </span>
            <div className="flex flex-wrap gap-2">
              {Object.entries(activePlan.features).map(([key, val]) => {
                if (!val) return null;
                const label = featureLabels[key] || key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
                return (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs bg-emerald-50 border border-emerald-200 text-emerald-800 font-medium"
                  >
                    <svg className="w-3.5 h-3.5 text-[#008069] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                    </svg>
                    <span>{typeof val === "string" ? `${label} (${val})` : label}</span>
                  </span>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 4. ALL AVAILABLE TIERS MATRIX */}
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-800">
              Subscription Plans
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Select a plan to adjust contacts capacity, monthly broadcast limits, and agent seats.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
            <span className="w-2 h-2 rounded-full bg-[#008069]" />
            <span>Instant Activation</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {availablePlans.map((plan) => {
            const isCurrent = plan.id === activePlan.id;
            const isPro = plan.slug.includes("pro") || plan.slug.includes("scale");

            return (
              <div
                key={plan.id}
                className={`relative flex flex-col justify-between rounded-xl p-6 transition-all duration-200 ${
                  isCurrent
                    ? "bg-white border-2 border-[#008069] shadow-md ring-2 ring-[#008069]/10"
                    : "bg-white border border-slate-200 hover:border-slate-300 shadow-xs"
                }`}
              >
                {/* Header Badge */}
                {isCurrent ? (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#008069] text-white shadow-xs">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      Active Plan
                    </span>
                  </div>
                ) : isPro ? (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#008069] text-white shadow-xs">
                      Most Popular
                    </span>
                  </div>
                ) : null}

                <div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-slate-800">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 min-h-[32px]">
                      {plan.description || "Full WhatsApp Business messaging integration"}
                    </p>
                  </div>

                  {/* Price */}
                  <div className="mt-4 pt-4 border-t border-slate-100 flex items-baseline gap-1">
                    <span className="text-2xl sm:text-3xl font-extrabold text-slate-800">
                      {parseFloat(plan.price) === 0 ? "Free" : `₹${parseFloat(plan.price).toLocaleString("en-IN")}`}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      / {plan.billingCycle}
                    </span>
                  </div>

                  {/* Quotas List */}
                  <div className="mt-5 space-y-2.5 text-xs text-slate-700">
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Contacts Limit</span>
                      <span className="font-semibold">{plan.maxContacts.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Broadcast Limit</span>
                      <span className="font-semibold">{plan.maxCampaigns}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">WhatsApp Numbers</span>
                      <span className="font-semibold">{plan.maxWhatsappNumbers}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Team Seats</span>
                      <span className="font-semibold">{plan.maxTeamMembers}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-100">
                      <span className="text-slate-500">Monthly Messages</span>
                      <span className="font-semibold">
                        {plan.maxMessages !== null ? `${plan.maxMessages.toLocaleString()} / mo` : "Unlimited"}
                      </span>
                    </div>
                  </div>

                  {/* Features Checklist */}
                  {plan.features && Object.keys(plan.features).length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-100 space-y-2">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                        Included Features
                      </span>
                      {Object.entries(plan.features).slice(0, 4).map(([fKey, fVal]) => {
                        if (!fVal) return null;
                        const label = featureLabels[fKey] || fKey.replace(/_/g, " ");
                        return (
                          <div key={fKey} className="flex items-center gap-2 text-[11px] text-slate-600">
                            <svg className="w-3.5 h-3.5 text-[#008069] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M5 13l4 4L19 7" />
                            </svg>
                            <span className="truncate">{typeof fVal === "string" ? `${label}: ${fVal}` : label}</span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Switch / Upgrade Action Button */}
                <div className="mt-6 pt-4 border-t border-slate-100">
                  {isCurrent ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 px-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold text-center cursor-default"
                    >
                      Current Plan
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenSwitchModal(plan)}
                      className="w-full py-2 px-3 rounded-lg text-xs font-bold transition shadow-xs cursor-pointer bg-[#008069] hover:bg-[#00725c] text-white"
                    >
                      Switch to {plan.name}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. CUSTOM ENTERPRISE CTA BANNER (CLEAN LIGHT DESIGN) */}
      <div className="p-6 sm:p-7 rounded-xl bg-white border border-slate-200/90 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-50 text-[#008069] border border-emerald-200">
            Enterprise Solutions
          </span>
          <h3 className="text-lg sm:text-xl font-bold text-slate-800 tracking-tight">
            Need Custom Capacity or Dedicated SLA?
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Our engineering team provisions dedicated webhook infrastructure, custom conversion tracking, and high-throughput phone numbers.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/tickets"
            className="px-4 py-2 rounded-lg bg-[#008069] hover:bg-[#00725c] text-white text-xs font-bold transition shadow-xs inline-flex items-center gap-2"
          >
            <span>Contact Support / Sales</span>
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </Link>
        </div>
      </div>

      {/* 6. SWITCH PLAN CONFIRMATION MODAL */}
      {isSwitchingModalOpen && selectedPlanForSwitch && (
        <div className="fixed inset-0 z-50 bg-emerald-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="space-y-0.5">
                  <h3 className="text-base font-bold text-slate-800">
                    Confirm Subscription Change
                  </h3>
                  <p className="text-xs text-slate-500">
                    Review your new plan parameters before activating.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsSwitchingModalOpen(false)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Comparison Box */}
              <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase block">Current Tier</span>
                  <p className="font-bold text-slate-700 mt-0.5">{activePlan.name}</p>
                  <p className="font-mono text-slate-500 text-[11px]">
                    {parseFloat(activePlan.price) === 0 ? "Free" : `₹${activePlan.price}`} / {activePlan.billingCycle}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-[#008069] font-semibold uppercase block">New Target Tier</span>
                  <p className="font-bold text-[#008069] mt-0.5">{selectedPlanForSwitch.name}</p>
                  <p className="font-mono text-[#008069] text-[11px]">
                    {parseFloat(selectedPlanForSwitch.price) === 0 ? "Free" : `₹${selectedPlanForSwitch.price}`} / {selectedPlanForSwitch.billingCycle}
                  </p>
                </div>
              </div>

              {/* New Quotas Summary */}
              <div className="space-y-2 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">New Capacity Limits:</p>
                <ul className="space-y-1 text-[11px] list-disc list-inside text-slate-600 pl-1">
                  <li>Contacts limit: <strong>{selectedPlanForSwitch.maxContacts.toLocaleString()}</strong> contacts</li>
                  <li>Campaigns limit: <strong>{selectedPlanForSwitch.maxCampaigns}</strong> broadcasts</li>
                  <li>Team member seats: <strong>{selectedPlanForSwitch.maxTeamMembers}</strong> agents</li>
                  <li>WhatsApp numbers: <strong>{selectedPlanForSwitch.maxWhatsappNumbers}</strong> phone</li>
                  <li>Monthly messages: <strong>{selectedPlanForSwitch.maxMessages !== null ? `${selectedPlanForSwitch.maxMessages.toLocaleString()} msgs` : "Unlimited"}</strong></li>
                </ul>
              </div>

              {/* Buttons */}
              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsSwitchingModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSwitch}
                  disabled={isSubmittingSwitch}
                  className="px-4 py-1.5 rounded-lg bg-[#008069] hover:bg-[#00725c] text-white text-xs font-semibold transition cursor-pointer shadow-xs disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {isSubmittingSwitch ? (
                    <>
                      <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      <span>Switching Plan...</span>
                    </>
                  ) : (
                    <span>Confirm & Activate Plan</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
