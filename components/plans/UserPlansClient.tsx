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

  // Calculate quota percentages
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

  // Open plan switch confirmation modal
  const handleOpenSwitchModal = (plan: Plan) => {
    if (plan.id === activePlan.id) return;
    setSelectedPlanForSwitch(plan);
    setIsSwitchingModalOpen(true);
  };

  // Confirm plan switch via API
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

  // Helper for progress bar color
  const getProgressColor = (pct: number) => {
    if (pct >= 90) return "bg-rose-500";
    if (pct >= 75) return "bg-amber-500";
    return "bg-emerald-500";
  };

  const featureLabels: Record<string, string> = {
    flow_builder: "Interactive Flows Builder",
    catalog_sync: "Meta Catalog Commerce Sync",
    ai_copilot: "AI Smart Assistant",
    click_to_whatsapp_ads: "Click-to-WhatsApp Ads Integration",
    adaptive_throttling: "Adaptive Rate-Limit Throttling",
    dedicated_webhook: "Dedicated Webhook Cluster",
    priority_support: "Priority 24/7 SLA Support",
    meta_dataset_sync: "Meta Conversions CAPI Dataset",
    broadcasts: "High-Throughput Broadcasts",
  };

  return (
    <div className="space-y-8 animate-in fade-in-50 duration-200 pb-16">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 animate-in fade-in slide-in-from-bottom-3 duration-200">
          <div
            className={`flex items-center gap-2.5 px-4 py-3 rounded-xl shadow-xl border text-xs font-semibold backdrop-blur-md ${
              toastMessage.type === "success"
                ? "bg-emerald-950/90 border-emerald-500/40 text-emerald-100"
                : "bg-rose-950/90 border-rose-500/40 text-rose-100"
            }`}
          >
            {toastMessage.type === "success" ? (
              <svg className="w-4 h-4 text-emerald-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
              </svg>
            ) : (
              <svg className="w-4 h-4 text-rose-400 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.28 7.22a.75.75 0 00-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 101.06 1.06L10 11.06l1.72 1.72a.75.75 0 101.06-1.06L11.06 10l1.72-1.72a.75.75 0 00-1.06-1.06L10 8.94 8.28 7.22z" clipRule="evenodd" />
              </svg>
            )}
            <span>{toastMessage.text}</span>
          </div>
        </div>
      )}

      {/* 1. HERO: CURRENT ACTIVE PLAN & USAGE METRICS */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-slate-900 via-slate-900 to-emerald-950 text-white border border-slate-800 shadow-2xl p-6 sm:p-8">
        {/* Glow ambient background elements */}
        <div className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 bg-emerald-500/15 rounded-full blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 bg-teal-500/10 rounded-full blur-3xl" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-white/10">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Current Active Subscription
              </span>
              {activePlan.trialDays > 0 && (
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-500/20 text-blue-300 border border-blue-500/30">
                  {activePlan.trialDays}-Day Trial Period
                </span>
              )}
            </div>

            <div className="flex items-baseline gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {activePlan.name}
              </h1>
              <span className="text-xs font-mono text-slate-400">
                slug: {activePlan.slug}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              {activePlan.description || "Active subscription tier granting high-speed WhatsApp Cloud API throughput, broadcast campaigns, and automated flows."}
            </p>
          </div>

          {/* Pricing Display */}
          <div className="flex flex-col sm:items-end bg-white/5 border border-white/10 rounded-xl p-4 sm:p-5 backdrop-blur-xs shrink-0">
            <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
              Current Billing Rate
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-3xl sm:text-4xl font-extrabold text-white">
                {parseFloat(activePlan.price) === 0 ? "Free" : `₹${parseFloat(activePlan.price).toLocaleString("en-IN")}`}
              </span>
              <span className="text-xs text-emerald-400 font-medium">
                / {activePlan.billingCycle}
              </span>
            </div>
            <span className="text-[10px] text-slate-400 mt-1">
              Currency: {activePlan.currency} • Status: Active
            </span>
          </div>
        </div>

        {/* 2. REAL-TIME QUOTA & CAPACITY PROGRESS GAUGES */}
        <div className="relative z-10 pt-6">
          <div className="flex items-center justify-between gap-4 mb-4">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Live Capacity Quotas & Utilization
            </h2>
            <span className="text-[11px] text-slate-400">
              Reset cycle: {activePlan.billingCycle}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Meter 1: Contacts */}
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 backdrop-blur-xs space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">Contacts Quota</span>
                <span className="font-mono font-semibold text-emerald-400">
                  {usage.contactsCount.toLocaleString()} / {activePlan.maxContacts.toLocaleString()}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getProgressColor(contactsPct)}`}
                  style={{ width: `${contactsPct}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-400">
                <span>{contactsPct}% consumed</span>
                <span>{(activePlan.maxContacts - usage.contactsCount).toLocaleString()} remaining</span>
              </div>
            </div>

            {/* Meter 2: Campaigns */}
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 backdrop-blur-xs space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">Broadcast Campaigns</span>
                <span className="font-mono font-semibold text-emerald-400">
                  {usage.campaignsCount} / {activePlan.maxCampaigns}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getProgressColor(campaignsPct)}`}
                  style={{ width: `${campaignsPct}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-400">
                <span>{campaignsPct}% capacity</span>
                <span>{Math.max(0, activePlan.maxCampaigns - usage.campaignsCount)} slots left</span>
              </div>
            </div>

            {/* Meter 3: Team Members */}
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 backdrop-blur-xs space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">Agent Team Seats</span>
                <span className="font-mono font-semibold text-emerald-400">
                  {usage.agentsCount} / {activePlan.maxTeamMembers}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getProgressColor(agentsPct)}`}
                  style={{ width: `${agentsPct}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-400">
                <span>{agentsPct}% assigned</span>
                <span>{Math.max(0, activePlan.maxTeamMembers - usage.agentsCount)} available</span>
              </div>
            </div>

            {/* Meter 4: WhatsApp Numbers & Messages */}
            <div className="bg-white/5 border border-white/10 rounded-xl p-4 backdrop-blur-xs space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-medium">WhatsApp Numbers</span>
                <span className="font-mono font-semibold text-emerald-400">
                  {usage.whatsappNumbersCount} / {activePlan.maxWhatsappNumbers}
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ${getProgressColor(numbersPct)}`}
                  style={{ width: `${numbersPct}%` }}
                />
              </div>
              <div className="flex justify-between items-center text-[10px] text-slate-400">
                <span>Max Messages:</span>
                <span className="font-semibold text-white">
                  {activePlan.maxMessages !== null ? `${activePlan.maxMessages.toLocaleString()} / mo` : "Unlimited"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. INCLUDED FEATURES TAGS */}
        {activePlan.features && Object.keys(activePlan.features).length > 0 && (
          <div className="relative z-10 pt-6 mt-6 border-t border-white/10">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2.5">
              Included Entitlements & Platform Features
            </span>
            <div className="flex flex-wrap gap-2">
              {Object.entries(activePlan.features).map(([key, val]) => {
                if (!val) return null;
                const label = featureLabels[key] || key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
                return (
                  <span
                    key={key}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs bg-emerald-500/10 border border-emerald-500/20 text-emerald-300 font-medium"
                  >
                    <svg className="w-3.5 h-3.5 text-emerald-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Explore All Subscription Plans
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Switch or upgrade your plan to unlock higher contact thresholds, larger broadcast limits, and enterprise features.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-500 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            <span>Instant Provisioning on Switch</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {availablePlans.map((plan) => {
            const isCurrent = plan.id === activePlan.id;
            const isEnterprise = plan.slug.includes("enterprise");
            const isPro = plan.slug.includes("pro");

            return (
              <div
                key={plan.id}
                className={`relative flex flex-col justify-between rounded-2xl p-6 transition-all duration-200 ${
                  isCurrent
                    ? "bg-white border-2 border-emerald-500 shadow-xl shadow-emerald-500/10 ring-4 ring-emerald-500/10"
                    : "bg-white border border-slate-200 hover:border-slate-300 hover:shadow-lg shadow-sm"
                }`}
              >
                {/* Header Badge */}
                {isCurrent ? (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-emerald-600 text-white shadow-sm">
                      <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      Active Plan
                    </span>
                  </div>
                ) : isPro ? (
                  <div className="absolute -top-3 left-1/2 -translate-x-1/2">
                    <span className="inline-flex items-center px-3 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-[#075e54] text-white shadow-sm">
                      Most Popular
                    </span>
                  </div>
                ) : null}

                <div>
                  <div className="space-y-1">
                    <h3 className="text-lg font-bold text-slate-900">
                      {plan.name}
                    </h3>
                    <p className="text-xs text-slate-500 line-clamp-2 min-h-[32px]">
                      {plan.description || "Full WhatsApp Business Cloud API integration"}
                    </p>
                  </div>

                  {/* Price */}
                  <div className="mt-4 pt-4 border-t border-slate-100 flex items-baseline gap-1">
                    <span className="text-2xl sm:text-3xl font-extrabold text-slate-900">
                      {parseFloat(plan.price) === 0 ? "Free" : `₹${parseFloat(plan.price).toLocaleString("en-IN")}`}
                    </span>
                    <span className="text-xs text-slate-500 font-medium">
                      / {plan.billingCycle}
                    </span>
                  </div>

                  {/* Quotas List */}
                  <div className="mt-5 space-y-2.5 text-xs text-slate-700">
                    <div className="flex items-center justify-between py-1 border-b border-slate-50">
                      <span className="text-slate-500">Max Contacts</span>
                      <span className="font-semibold">{plan.maxContacts.toLocaleString()}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-50">
                      <span className="text-slate-500">Campaigns Limit</span>
                      <span className="font-semibold">{plan.maxCampaigns}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-50">
                      <span className="text-slate-500">WhatsApp Numbers</span>
                      <span className="font-semibold">{plan.maxWhatsappNumbers}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-50">
                      <span className="text-slate-500">Team Seats</span>
                      <span className="font-semibold">{plan.maxTeamMembers}</span>
                    </div>
                    <div className="flex items-center justify-between py-1 border-b border-slate-50">
                      <span className="text-slate-500">Messages Quota</span>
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
                            <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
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
                      className="w-full py-2 px-3 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold text-center cursor-default"
                    >
                      Current Plan
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleOpenSwitchModal(plan)}
                      className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition shadow-xs cursor-pointer ${
                        isEnterprise
                          ? "bg-[#075e54] hover:bg-[#064e46] text-white"
                          : "bg-emerald-600 hover:bg-emerald-500 text-white"
                      }`}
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

      {/* 5. CUSTOM ENTERPRISE CTA BANNER */}
      <div className="p-6 sm:p-8 rounded-2xl bg-gradient-to-r from-[#075e54] via-[#0b6b60] to-[#128c7e] text-white border border-emerald-600/40 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5 max-w-xl">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-white/10 text-white border border-white/20">
            Enterprise Solutions
          </span>
          <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Need Custom Volume, Multi-WABA Clusters, or Dedicated SLA?
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Our engineering team provisions dedicated webhook infrastructure, custom Meta Conversions CAPI pipelines, and nationwide high-throughput numbers.
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <Link
            href="/tickets"
            className="px-4 py-2 rounded-xl bg-white hover:bg-slate-100 text-slate-900 text-xs font-bold transition shadow-md inline-flex items-center gap-2"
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
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md animate-in fade-in-50 zoom-in-95 duration-150 overflow-hidden">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="space-y-0.5">
                  <h3 className="text-base font-bold text-slate-900">
                    Confirm Subscription Change
                  </h3>
                  <p className="text-xs text-slate-500">
                    Review the new tier parameters before confirming.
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
              <div className="grid grid-cols-2 gap-3 p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                <div>
                  <span className="text-[10px] text-slate-400 font-semibold uppercase block">Current Tier</span>
                  <p className="font-bold text-slate-700 mt-0.5">{activePlan.name}</p>
                  <p className="font-mono text-slate-500 text-[11px]">
                    {parseFloat(activePlan.price) === 0 ? "Free" : `₹${activePlan.price}`} / {activePlan.billingCycle}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-emerald-600 font-semibold uppercase block">New Target Tier</span>
                  <p className="font-bold text-emerald-700 mt-0.5">{selectedPlanForSwitch.name}</p>
                  <p className="font-mono text-emerald-600 text-[11px]">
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
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold transition cursor-pointer shadow-xs disabled:opacity-50 inline-flex items-center gap-1.5"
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
