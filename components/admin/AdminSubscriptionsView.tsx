"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { type Plan } from "@/lib/db/schema/plans";
import { type AdminSubscriptionDetail } from "@/lib/db/queries/subscriptions";

interface AdminSubscriptionsViewProps {
  availablePlans: Plan[];
  showToast: (msg: string, type?: "success" | "error") => void;
}

export function AdminSubscriptionsView({
  availablePlans,
  showToast,
}: AdminSubscriptionsViewProps) {
  const [subscriptionsList, setSubscriptionsList] = useState<AdminSubscriptionDetail[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [planFilter, setPlanFilter] = useState<string>("all");

  // Selected subscription for deep inspect drawer/modal
  const [selectedSub, setSelectedSub] = useState<AdminSubscriptionDetail | null>(null);
  const [actionInProgress, setActionInProgress] = useState<string | null>(null);

  // Extend Trial Modal State
  const [isExtendTrialModalOpen, setIsExtendTrialModalOpen] = useState(false);
  const [customDaysInput, setCustomDaysInput] = useState<string>("7");

  // Override Plan Modal State
  const [isOverridePlanModalOpen, setIsOverridePlanModalOpen] = useState(false);
  const [targetOverridePlanId, setTargetOverridePlanId] = useState("");

  // Cancel Modal State
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelImmediately, setCancelImmediately] = useState(false);

  // Fetch all subscriptions
  const fetchSubscriptions = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/subscriptions");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setSubscriptionsList(json.data);
      } else {
        showToast(json.error || "Failed to load subscriptions list.", "error");
      }
    } catch (err) {
      console.error("[AdminSubscriptionsView] Fetch error:", err);
      showToast("Network error loading subscriptions.", "error");
    } finally {
      setIsLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchSubscriptions();
  }, [fetchSubscriptions]);

  // Read search URL param if navigated from user accounts or alerts
  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      const query = params.get("search");
      if (query) {
        setSearchQuery(query);
      }
    }
  }, []);

  // Copy helper
  const copyToClipboard = (text: string, label: string = "ID") => {
    navigator.clipboard.writeText(text);
    showToast(`${label} copied to clipboard.`);
  };

  // Perform administrative action
  const handlePerformAction = async (payload: Record<string, unknown>, actionName: string) => {
    setActionInProgress(actionName);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || `Failed to perform ${actionName}`);
      }
      showToast(json.message || "Action executed successfully.");
      await fetchSubscriptions();

      // Refresh currently inspected subscription if open
      if (selectedSub && payload.subscriptionId === selectedSub.subscription.id) {
        const updated = subscriptionsList.find((s) => s.subscription.id === selectedSub.subscription.id);
        if (updated) setSelectedSub(updated);
      }
    } catch (err: any) {
      console.error(`[AdminSubscriptionsView] Error performing ${actionName}:`, err);
      showToast(err.message || "Action failed.", "error");
    } finally {
      setActionInProgress(null);
    }
  };

  // Live Sync with Razorpay Gateway
  const handleSyncWithGateway = async (sub: AdminSubscriptionDetail) => {
    await handlePerformAction(
      { action: "sync_gateway", subscriptionId: sub.subscription.id },
      "sync_gateway"
    );
  };

  // Open Extend Trial Modal helper
  const openExtendTrialModal = (sub: AdminSubscriptionDetail, initialDays: number = 7) => {
    setSelectedSub(sub);
    setCustomDaysInput(String(initialDays));
    setIsExtendTrialModalOpen(true);
  };

  // Extend Trial Submit
  const handleExtendTrialSubmit = async () => {
    if (!selectedSub) return;
    const parsedDays = parseInt(customDaysInput, 10);
    if (isNaN(parsedDays) || parsedDays <= 0) {
      showToast("Please enter a valid positive number of days (at least 1 day).", "error");
      return;
    }
    await handlePerformAction(
      {
        action: "extend_trial",
        subscriptionId: selectedSub.subscription.id,
        additionalDays: parsedDays,
      },
      "extend_trial"
    );
    setIsExtendTrialModalOpen(false);
  };

  // Override Plan Submit
  const handleOverridePlanSubmit = async () => {
    if (!selectedSub || !targetOverridePlanId) return;
    await handlePerformAction(
      {
        action: "override_plan",
        userId: selectedSub.subscription.userId,
        subscriptionId: selectedSub.subscription.id,
        targetPlanId: targetOverridePlanId,
      },
      "override_plan"
    );
    setIsOverridePlanModalOpen(false);
  };

  // Cancel Submit
  const handleCancelSubmit = async () => {
    if (!selectedSub) return;
    await handlePerformAction(
      {
        action: "cancel",
        subscriptionId: selectedSub.subscription.id,
        immediately: cancelImmediately,
      },
      "cancel"
    );
    setIsCancelModalOpen(false);
  };

  // Reactivate Submit
  const handleReactivateSubmit = async (sub: AdminSubscriptionDetail) => {
    await handlePerformAction(
      { action: "reactivate", subscriptionId: sub.subscription.id },
      "reactivate"
    );
  };

  // Reset Dunning Grace Submit
  const handleResetDunningSubmit = async (sub: AdminSubscriptionDetail) => {
    await handlePerformAction(
      { action: "reset_dunning", subscriptionId: sub.subscription.id, graceDays: 7 },
      "reset_dunning"
    );
  };

  // Summary Metrics
  const metrics = useMemo(() => {
    let active = 0;
    let trialing = 0;
    let pastDue = 0;
    let canceled = 0;
    let mrrInPaise = 0;

    subscriptionsList.forEach((s) => {
      const st = s.subscription.status;
      if (st === "active") {
        active++;
        if (s.plan && parseFloat(s.plan.price) > 0) {
          const price = parseFloat(s.plan.price);
          mrrInPaise += s.plan.billingCycle === "yearly" ? (price / 12) * 100 : price * 100;
        }
      } else if (st === "trialing") {
        trialing++;
      } else if (st === "past_due") {
        pastDue++;
      } else if (st === "canceled") {
        canceled++;
      }
    });

    return {
      total: subscriptionsList.length,
      active,
      trialing,
      pastDue,
      canceled,
      mrr: Math.round(mrrInPaise / 100),
    };
  }, [subscriptionsList]);

  // Filtered List
  const filteredSubscriptions = useMemo(() => {
    return subscriptionsList.filter((item) => {
      if (statusFilter !== "all" && item.subscription.status !== statusFilter) return false;
      if (planFilter !== "all" && item.plan?.id !== planFilter) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesName = item.user?.username?.toLowerCase().includes(q);
        const matchesEmail = item.user?.email?.toLowerCase().includes(q);
        const matchesPhone = item.user?.phoneNumber?.toLowerCase().includes(q);
        const matchesSubId = item.subscription.providerSubscriptionId.toLowerCase().includes(q);
        const matchesCustId = item.customer?.providerCustomerId.toLowerCase().includes(q);
        return matchesName || matchesEmail || matchesPhone || matchesSubId || matchesCustId;
      }

      return true;
    });
  }, [subscriptionsList, statusFilter, planFilter, searchQuery]);

  return (
    <div className="space-y-6">
      {/* 5 Real-Time KPI Cards (Clean Enterprise Light Theme) */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {/* Total Subscriptions */}
        <div className="p-4 sm:p-5 rounded-lg bg-white border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Subscriptions</span>
            <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.total}
            </span>
            <span className="text-xs text-slate-400">records</span>
          </div>
        </div>

        {/* Active Paying */}
        <div className="p-4 sm:p-5 rounded-lg bg-white border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Active Paying</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.active}
            </span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/60">
              Auto-renewing
            </span>
          </div>
        </div>

        {/* Free Trials */}
        <div className="p-4 sm:p-5 rounded-lg bg-white border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>In Free Trial</span>
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.trialing}
            </span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-blue-50 text-blue-700 border border-blue-200/60">
              Evaluating
            </span>
          </div>
        </div>

        {/* Past Due / Risk */}
        <div className="p-4 sm:p-5 rounded-lg bg-white border border-slate-200/90 shadow-2xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Past Due / Dunning</span>
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.pastDue}
            </span>
            <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200/60">
              Failed debit
            </span>
          </div>
        </div>

        {/* Monthly Run Rate (MRR) */}
        <div className="p-4 sm:p-5 rounded-lg bg-white border border-slate-200/90 shadow-2xs col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Estimated MRR</span>
            <span className="w-1.5 h-1.5 rounded-full bg-[#008069]" />
          </div>
          <div className="mt-2.5 flex items-baseline gap-1">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              ₹{metrics.mrr.toLocaleString("en-IN")}
            </span>
            <span className="text-xs text-slate-400 font-medium">/mo</span>
          </div>
        </div>
      </div>

      {/* Search & Filters Toolbar */}
      <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tenant name, email, phone, sub_id, or cust_id..."
            className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#008069] focus:border-[#008069] transition"
          />
        </div>

        {/* Filters & Actions */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="text-xs py-2 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#008069]"
          >
            <option value="all">All Statuses ({subscriptionsList.length})</option>
            <option value="active">Active ({metrics.active})</option>
            <option value="trialing">In Free Trial ({metrics.trialing})</option>
            <option value="past_due">Past Due ({metrics.pastDue})</option>
            <option value="canceled">Canceled ({metrics.canceled})</option>
            <option value="unpaid">Unpaid / Halted</option>
            <option value="incomplete">Incomplete Mandate</option>
          </select>

          {/* Plan Filter */}
          <select
            value={planFilter}
            onChange={(e) => setPlanFilter(e.target.value)}
            className="text-xs py-2 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#008069]"
          >
            <option value="all">All Plans ({availablePlans.length})</option>
            {availablePlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.billingCycle})
              </option>
            ))}
          </select>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={fetchSubscriptions}
            disabled={isLoading}
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition"
            title="Refresh Live Data"
          >
            <svg className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-[#008069]" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>

      {/* Subscriptions Table */}
      <div className="rounded-xl bg-white border border-slate-200/90 shadow-2xs overflow-hidden">
        {isLoading ? (
          <div className="p-16 text-center">
            <span className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#008069] animate-spin inline-block" />
            <p className="mt-2 text-xs font-medium text-slate-500">Loading subscriptions from database...</p>
          </div>
        ) : filteredSubscriptions.length === 0 ? (
          <div className="p-16 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </div>
            <p className="font-bold text-sm text-slate-800">No Subscriptions Found</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchQuery || statusFilter !== "all" || planFilter !== "all"
                ? "No subscriptions match the applied search filters."
                : "No customer accounts have initialized a subscription session yet."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/80 border-b border-slate-200 text-slate-500 font-bold text-[11px] uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Business Tenant</th>
                  <th className="py-3 px-4">Plan & Cadence</th>
                  <th className="py-3 px-4">Subscribed Date</th>
                  <th className="py-3 px-4">Subscription & Mandate</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Billing Timeline</th>
                  <th className="py-3 px-4">Total Paid & Invoices</th>
                  <th className="py-3 px-4 text-right">Admin Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubscriptions.map((item) => {
                  const sub = item.subscription;
                  const plan = item.plan;
                  const user = item.user;

                  const isTrial = sub.status === "trialing";
                  const isPastDue = sub.status === "past_due";
                  const isCanceled = sub.status === "canceled" || sub.cancelAtPeriodEnd;
                  const isActive = sub.status === "active";

                  const subscribedDate = new Date(item.subscribedAt);
                  const formattedSubDate = !isNaN(subscribedDate.getTime())
                    ? subscribedDate.toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "—";
                  const formattedSubTime = !isNaN(subscribedDate.getTime())
                    ? subscribedDate.toLocaleTimeString(undefined, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "";

                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/60 transition-colors">
                      {/* Tenant */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">
                          {user?.username || "Unknown Tenant"}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                          {user?.email || "No email"}
                        </div>
                        {user?.phoneNumber && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            {user.phoneNumber}
                          </div>
                        )}
                      </td>

                      {/* Plan */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-800">
                          {plan?.name || "Unassigned Plan"}
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono">
                          {plan ? (parseFloat(plan.price) === 0 ? "Free" : `₹${plan.price} / ${plan.billingCycle}`) : "—"}
                        </div>
                        {item.scheduledPlan && (
                          <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold bg-amber-100 text-amber-800">
                            Downgrade staged: {item.scheduledPlan.name}
                          </span>
                        )}
                      </td>

                      {/* Subscribed Date */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 text-xs">
                          {formattedSubDate}
                        </div>
                        {formattedSubTime && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            {formattedSubTime}
                          </div>
                        )}
                      </td>

                      {/* Subscription & Mandate ID */}
                      <td className="py-3.5 px-4 font-mono text-[11px]">
                        <div className="flex items-center gap-1.5">
                          <span className="text-slate-700 select-all truncate max-w-[140px] block" title={sub.providerSubscriptionId}>
                            {sub.providerSubscriptionId}
                          </span>
                          <button
                            type="button"
                            onClick={() => copyToClipboard(sub.providerSubscriptionId, "Subscription ID")}
                            className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100"
                            title="Copy ID"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </button>
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] text-slate-400 uppercase tracking-wider">
                            {sub.provider}
                          </span>
                        </div>
                        {item.fullPayment ? (
                          <div className="mt-1 flex flex-col gap-0.5">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-900 border border-emerald-300">
                              <svg className="w-2.5 h-2.5 text-emerald-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                              </svg>
                              <span>₹{item.fullPayment.amount.toFixed(2)} Full Payment Paid</span>
                            </span>
                            {item.mandatePayment && (
                              <span className="text-[9px] text-emerald-700 font-medium">
                                + ₹2.00 mandate auth
                              </span>
                            )}
                          </div>
                        ) : item.mandatePayment ? (
                          <div className="mt-1">
                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-blue-50 text-blue-700 border border-blue-200/80">
                              <svg className="w-2.5 h-2.5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                              </svg>
                              <span>₹2.00 Mandate Authorized</span>
                            </span>
                          </div>
                        ) : null}
                      </td>

                      {/* Status Badge */}
                      <td className="py-3.5 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            isActive
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                              : isTrial
                              ? "bg-blue-100 text-blue-800 border border-blue-200"
                              : isPastDue
                              ? "bg-amber-100 text-amber-900 border border-amber-300 animate-pulse"
                              : isCanceled
                              ? "bg-slate-100 text-slate-700 border border-slate-200"
                              : "bg-rose-100 text-rose-800 border border-rose-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive
                                ? "bg-emerald-600"
                                : isTrial
                                ? "bg-blue-600"
                                : isPastDue
                                ? "bg-amber-600"
                                : isCanceled
                                ? "bg-slate-500"
                                : "bg-rose-600"
                            }`}
                          />
                          <span>{sub.status}</span>
                        </span>
                        {sub.cancelAtPeriodEnd && (
                          <div className="text-[10px] text-rose-600 font-semibold mt-1">
                            Cancels at cycle end
                          </div>
                        )}
                      </td>

                      {/* Timeline */}
                      <td className="py-3.5 px-4 text-slate-600">
                        {isTrial && sub.trialEndsAt ? (
                          <div>
                            <span className="text-[10px] font-bold text-blue-700 uppercase block">Trial Ends</span>
                            <span className="font-semibold text-slate-900">
                              {new Date(sub.trialEndsAt).toLocaleDateString()}
                            </span>
                          </div>
                        ) : (
                          <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Next Renewal</span>
                            <span className="font-semibold text-slate-900">
                              {new Date(sub.currentPeriodEnd).toLocaleDateString()}
                            </span>
                          </div>
                        )}
                        {isPastDue && sub.dunningGracePeriodEndsAt && (
                          <div className="text-[10px] text-amber-700 font-medium mt-0.5">
                            Grace ends: {new Date(sub.dunningGracePeriodEndsAt).toLocaleDateString()}
                          </div>
                        )}
                      </td>

                      {/* Total Paid & Invoices */}
                      <td className="py-3.5 px-4">
                        <div className="font-bold text-slate-900 text-xs tabular-nums">
                          ₹{item.totalPaid.toFixed(2)}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-100 text-slate-600">
                            {item.invoicesCount} {item.invoicesCount === 1 ? "invoice" : "invoices"}
                          </span>
                        </div>
                        {item.fullPayment ? (
                          <div className="text-[10px] text-emerald-700 font-bold mt-0.5">
                            Full plan settled
                          </div>
                        ) : item.mandatePayment ? (
                          <div className="text-[10px] text-blue-700 font-medium mt-0.5">
                            Trial auth active
                          </div>
                        ) : null}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {(item.subscription.status === "trialing" || !!item.subscription.trialEndsAt) && (
                            <button
                              type="button"
                              onClick={() => openExtendTrialModal(item, 7)}
                              className="px-2 py-1.5 rounded-lg border border-blue-200 bg-blue-50 hover:bg-blue-100 text-blue-800 font-semibold text-[11px] transition cursor-pointer shadow-2xs inline-flex items-center gap-1"
                              title="Extend free trial with custom days"
                            >
                              <svg className="w-3 h-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                              </svg>
                              <span>Extend Trial</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => setSelectedSub(item)}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-[11px] transition cursor-pointer shadow-2xs"
                          >
                            Details & Actions
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSyncWithGateway(item)}
                            disabled={actionInProgress === "sync_gateway"}
                            className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-500 hover:text-[#008069] transition cursor-pointer"
                            title="Sync live status from Razorpay"
                          >
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* FULL SUBSCRIPTION INSPECTION & ACTION MODAL */}
      {selectedSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="relative w-full max-w-3xl bg-white rounded-xl shadow-xl border border-slate-200 overflow-hidden text-slate-800 max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between shrink-0">
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200">
                    {selectedSub.subscription.provider} Subscription
                  </span>
                  <span className="text-xs text-slate-500 font-mono">
                    {selectedSub.subscription.providerSubscriptionId}
                  </span>
                </div>
                <h3 className="text-base font-semibold text-slate-900 mt-1">
                  {selectedSub.user?.username || "Tenant"} &mdash; {selectedSub.plan?.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSub(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                title="Close"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-6 overflow-y-auto space-y-6">
              {/* Status & Billing Overview Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {/* Active Plan & Status */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Plan & Status
                  </span>
                  <p className="font-bold text-slate-900 text-xs mt-0.5 truncate">
                    {selectedSub.plan?.name || "Unassigned"}
                  </p>
                  <span className="inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-800">
                    {selectedSub.subscription.status}
                  </span>
                </div>

                {/* Subscribed Date */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Subscribed On
                  </span>
                  <p className="font-bold text-slate-900 text-xs mt-0.5">
                    {new Date(selectedSub.subscribedAt).toLocaleDateString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                  <span className="text-[10px] text-slate-500 font-mono block mt-0.5">
                    {new Date(selectedSub.subscribedAt).toLocaleTimeString(undefined, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>

                {/* Total Paid */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Total Revenue Paid
                  </span>
                  <p className="font-bold text-emerald-700 text-sm mt-0.5 tabular-nums">
                    ₹{selectedSub.totalPaid.toFixed(2)}
                  </p>
                  <span className="text-[10px] text-slate-500 block mt-0.5">
                    {selectedSub.invoicesCount} {selectedSub.invoicesCount === 1 ? "payment" : "payments"} recorded
                  </span>
                </div>

                {/* Next Billing / Auto-Renew */}
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Next Debit / Renewal
                  </span>
                  <p className="font-bold text-slate-900 text-xs mt-0.5">
                    {new Date(selectedSub.subscription.currentPeriodEnd).toLocaleDateString()}
                  </p>
                  <span className={`text-[10px] font-medium block mt-0.5 ${selectedSub.subscription.cancelAtPeriodEnd ? "text-rose-600" : "text-slate-500"}`}>
                    {selectedSub.subscription.cancelAtPeriodEnd ? "Cancels at period end" : `₹${selectedSub.plan?.price || "0"} auto-debit`}
                  </span>
                </div>
              </div>

              {/* FULL PLAN SUBSCRIPTION PAYMENT SETTLED CARD */}
              {selectedSub.fullPayment && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50/70 p-4 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-emerald-950 uppercase tracking-wider">
                          Full Plan Subscription Payment (₹{selectedSub.fullPayment.amount.toFixed(2)} Paid)
                        </h4>
                        <p className="text-[11px] text-emerald-800">
                          Direct subscription payment settled via Razorpay for {selectedSub.plan?.name || "assigned plan"}. Entitlements active.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-600 text-white shadow-2xs">
                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Full Payment Settled</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-emerald-200 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-emerald-800 block">Total Amount Settled</span>
                      <span className="font-bold text-emerald-950 text-sm">₹{selectedSub.fullPayment.amount.toFixed(2)} {selectedSub.fullPayment.currency}</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-emerald-800 block">Payment Reference ID</span>
                      <div className="flex items-center gap-1 font-mono text-[11px] text-emerald-950 font-semibold">
                        <span className="truncate max-w-[130px] select-all">
                          {selectedSub.fullPayment.paymentId || "Auto-debit Settled"}
                        </span>
                        {selectedSub.fullPayment.paymentId && (
                          <button
                            type="button"
                            onClick={() => copyToClipboard(selectedSub.fullPayment!.paymentId!, "Payment ID")}
                            className="p-0.5 rounded hover:bg-emerald-200 text-emerald-800"
                            title="Copy Payment ID"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-emerald-800 block">Settled At</span>
                      <span className="text-[11px] text-emerald-950 font-medium">
                        {new Date(selectedSub.fullPayment.paidAt || selectedSub.subscribedAt).toLocaleString(undefined, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-emerald-800 block">Payment Mode</span>
                      <span className="text-[11px] text-emerald-950 font-medium">
                        UPI AutoPay / e-Mandate
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* DEDICATED ₹2.00 MANDATE AUTHORIZATION & VERIFICATION CARD */}
              {selectedSub.mandatePayment && (
                <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 space-y-3">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                        </svg>
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-blue-950 uppercase tracking-wider">
                          Mandate Verification Charge (₹2.00 Paid)
                        </h4>
                        <p className="text-[11px] text-blue-800">
                          Refundable verification fee debited to establish recurring auto-debit consent with bank.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-100 text-blue-800 border border-blue-300">
                      <svg className="w-3 h-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Verified & Authorized</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-blue-200/70 text-xs">
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-blue-700 block">Amount Paid</span>
                      <span className="font-bold text-blue-950 text-sm">₹2.00 INR</span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-blue-700 block">Payment Reference ID</span>
                      <div className="flex items-center gap-1 font-mono text-[11px] text-blue-950 font-semibold">
                        <span className="truncate max-w-[120px] select-all">
                          {selectedSub.mandatePayment?.paymentId || "Auto-mandate verified"}
                        </span>
                        {selectedSub.mandatePayment?.paymentId && (
                          <button
                            type="button"
                            onClick={() => copyToClipboard(selectedSub.mandatePayment!.paymentId!, "Payment ID")}
                            className="p-0.5 rounded hover:bg-blue-200/60 text-blue-700"
                            title="Copy Payment ID"
                          >
                            <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          </button>
                        )}
                      </div>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-blue-700 block">Authorized At</span>
                      <span className="text-[11px] text-blue-950 font-medium">
                        {new Date(selectedSub.mandatePayment?.authorizedAt || selectedSub.subscribedAt).toLocaleString(undefined, {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-semibold text-blue-700 block">Auth Method</span>
                      <span className="text-[11px] text-blue-950 font-medium">
                        UPI Autopay / e-Mandate
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Free Trial Banner if in Trial */}
              {selectedSub.subscription.status === "trialing" && selectedSub.subscription.trialEndsAt && (
                <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <span className="font-bold block">Active Free Trial Window</span>
                    <span>
                      Evaluation period active through {new Date(selectedSub.subscription.trialEndsAt).toLocaleString()}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => openExtendTrialModal(selectedSub, 7)}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs transition cursor-pointer"
                  >
                    + Extend Free Trial
                  </button>
                </div>
              )}

              {/* Dunning Alert if past_due */}
              {selectedSub.subscription.status === "past_due" && (
                <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <span className="font-bold block">Past Due: Payment Failed</span>
                    <span>
                      {selectedSub.subscription.dunningGracePeriodEndsAt
                        ? `Grace period ends on ${new Date(selectedSub.subscription.dunningGracePeriodEndsAt).toLocaleDateString()}`
                        : "Grace period in effect."}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleResetDunningSubmit(selectedSub)}
                    className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition cursor-pointer"
                  >
                    Reset Grace (7 Days)
                  </button>
                </div>
              )}

              {/* INVOICES & PAYMENT TRANSACTIONS LEDGER */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                    Payment Transactions & Invoices Ledger ({selectedSub.invoices?.length || 0})
                  </h4>
                  <span className="text-[11px] font-semibold text-slate-600">
                    Total: ₹{selectedSub.totalPaid.toFixed(2)}
                  </span>
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white text-xs">
                  {(!selectedSub.invoices || selectedSub.invoices.length === 0) ? (
                    <div className="p-6 text-center text-slate-500 space-y-1">
                      <p className="font-medium text-xs text-slate-700">No Invoices Generated Yet</p>
                      <p className="text-[11px] text-slate-400">
                        Payment invoices will appear here upon settlement via Razorpay.
                      </p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[10px] uppercase tracking-wider">
                          <tr>
                            <th className="py-2.5 px-3">Date</th>
                            <th className="py-2.5 px-3">Reference / ID</th>
                            <th className="py-2.5 px-3">Description</th>
                            <th className="py-2.5 px-3">Amount</th>
                            <th className="py-2.5 px-3">Status</th>
                            <th className="py-2.5 px-3 text-right">Receipt / Link</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedSub.invoices.map((inv) => {
                            const invAmt = parseFloat(inv.amountPaid || inv.amountDue || "0");
                            const isFullPlanInv = invAmt > 5.0;
                            const isMandateInv = invAmt <= 5.0;
                            const paidDate = inv.paidAt || inv.createdAt;

                            return (
                              <tr key={inv.id} className="hover:bg-slate-50/60">
                                <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                                  {paidDate ? new Date(paidDate).toLocaleDateString() : "—"}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[11px] text-slate-800">
                                  <div className="flex items-center gap-1">
                                    <span className="truncate max-w-[130px] select-all">{inv.providerInvoiceId}</span>
                                    <button
                                      type="button"
                                      onClick={() => copyToClipboard(inv.providerInvoiceId, "Invoice Ref")}
                                      className="p-0.5 rounded text-slate-400 hover:text-slate-600"
                                      title="Copy Reference"
                                    >
                                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                                      </svg>
                                    </button>
                                  </div>
                                </td>
                                <td className="py-2.5 px-3 text-slate-700">
                                  {isFullPlanInv ? (
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-semibold text-slate-900">
                                        {selectedSub.plan?.name || "Plan"} Full Subscription Payment
                                      </span>
                                      <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                                        Full Payment
                                      </span>
                                    </div>
                                  ) : isMandateInv ? (
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="font-semibold text-blue-900">
                                        ₹2.00 Mandate Authorization Fee
                                      </span>
                                      <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                                        Refundable Token
                                      </span>
                                    </div>
                                  ) : (
                                    <span>{selectedSub.plan?.name || "Subscription"} Invoice</span>
                                  )}
                                </td>
                                <td className="py-2.5 px-3 font-bold text-slate-900 tabular-nums">
                                  ₹{invAmt.toFixed(2)}
                                </td>
                                <td className="py-2.5 px-3">
                                  <span
                                    className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                                      inv.status === "paid"
                                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                        : "bg-amber-50 text-amber-700 border border-amber-200"
                                    }`}
                                  >
                                    {inv.status}
                                  </span>
                                </td>
                                <td className="py-2.5 px-3 text-right">
                                  {inv.hostedInvoiceUrl ? (
                                    <a
                                      href={inv.hostedInvoiceUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-xs text-indigo-600 hover:text-indigo-800 hover:underline inline-flex items-center gap-1 font-semibold"
                                    >
                                      <span>View Receipt</span>
                                      <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                      </svg>
                                    </a>
                                  ) : (
                                    <span className="text-[10px] text-slate-400 font-mono">Gateway Receipt</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>

              {/* Customer Profile & Gateway Entity */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Billing Profile & External Gateway
                </h4>
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-2">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Gateway Customer ID</span>
                      <span className="font-mono font-semibold text-slate-800 select-all">
                        {selectedSub.customer?.providerCustomerId || "None registered"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Billing Name & Email</span>
                      <span className="font-semibold text-slate-800">
                        {selectedSub.customer?.billingName || selectedSub.user?.username || "—"} ({selectedSub.customer?.billingEmail || selectedSub.user?.email || "—"})
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-200">
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Tax ID / GSTIN</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {selectedSub.customer?.taxId || "Not provided"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 block text-[10px] uppercase font-semibold">Billing Phone</span>
                      <span className="font-mono font-semibold text-slate-800">
                        {selectedSub.customer?.billingPhone || selectedSub.user?.phoneNumber || "Not provided"}
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Toolbar */}
              <div className="space-y-3 pt-2 border-t border-slate-200">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Administrative Management Actions
                </h4>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {/* Live Sync */}
                  <button
                    type="button"
                    onClick={() => handleSyncWithGateway(selectedSub)}
                    disabled={actionInProgress === "sync_gateway"}
                    className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <svg className="w-4 h-4 text-[#008069]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                    </svg>
                    <span>Sync from Razorpay</span>
                  </button>

                  {/* Override Plan */}
                  <button
                    type="button"
                    onClick={() => {
                      setTargetOverridePlanId(availablePlans[0]?.id || "");
                      setIsOverridePlanModalOpen(true);
                    }}
                    className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <svg className="w-4 h-4 text-indigo-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                    </svg>
                    <span>Override / Switch Plan</span>
                  </button>

                  {/* Extend Trial */}
                  <button
                    type="button"
                    onClick={() => openExtendTrialModal(selectedSub, 7)}
                    className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>Extend Free Trial</span>
                  </button>

                  {/* Reactivate or Cancel */}
                  {selectedSub.subscription.cancelAtPeriodEnd ? (
                    <button
                      type="button"
                      onClick={() => handleReactivateSubmit(selectedSub)}
                      disabled={actionInProgress === "reactivate"}
                      className="p-3 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer col-span-2 sm:col-span-1"
                    >
                      <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                      </svg>
                      <span>Reactivate Subscription</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setCancelImmediately(false);
                        setIsCancelModalOpen(true);
                      }}
                      className="p-3 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer col-span-2 sm:col-span-1"
                    >
                      <svg className="w-4 h-4 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                      </svg>
                      <span>Cancel Subscription</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* EXTEND TRIAL DIALOG WITH CUSTOM DAYS */}
      {isExtendTrialModalOpen && selectedSub && (() => {
        const parsedDays = parseInt(customDaysInput, 10);
        const isValidDays = !isNaN(parsedDays) && parsedDays > 0 && parsedDays <= 365;

        // Base date calculation: if current trial is still in future, extend from that date; else extend from now
        const currentTrialDate = selectedSub.subscription.trialEndsAt
          ? new Date(selectedSub.subscription.trialEndsAt)
          : null;
        const isCurrentlyActive = currentTrialDate && currentTrialDate.getTime() > Date.now();
        const baseDate = isCurrentlyActive && currentTrialDate ? currentTrialDate : new Date();
        const projectedExpiry = isValidDays
          ? new Date(baseDate.getTime() + parsedDays * 86400 * 1000)
          : null;

        const presets = [3, 7, 14, 21, 30, 45, 60];

        return (
          <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-xs">
            <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-md p-6 space-y-5 animate-in fade-in-50 zoom-in-95 duration-150">
              {/* Header */}
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-blue-50 border border-blue-200 flex items-center justify-center text-blue-600 shrink-0">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">Extend Free Trial</h3>
                    <p className="text-xs text-slate-500">
                      Grant custom trial evaluation days without fixed restrictions.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setIsExtendTrialModalOpen(false)}
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Tenant & Current Status info */}
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Tenant</span>
                  <span className="font-semibold text-slate-900 truncate max-w-[200px]">
                    {selectedSub.user?.username || "Tenant"} ({selectedSub.user?.email || "No email"})
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 font-medium">Plan</span>
                  <span className="font-bold text-[#008069]">{selectedSub.plan?.name || "Free Trial"}</span>
                </div>
                <div className="flex items-center justify-between pt-1 border-t border-slate-200/60">
                  <span className="text-slate-500 font-medium">Current Trial Status</span>
                  {isCurrentlyActive && currentTrialDate ? (
                    <span className="font-medium text-blue-700 inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-blue-600"></span>
                      Expires {currentTrialDate.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
                    </span>
                  ) : (
                    <span className="font-medium text-amber-700 inline-flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-600"></span>
                      {currentTrialDate ? "Expired (starts from today)" : "Not set (starts from today)"}
                    </span>
                  )}
                </div>
              </div>

              {/* Custom Days Input Section */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label htmlFor="custom-trial-days" className="text-xs font-bold text-slate-700">
                    Additional Days to Add
                  </label>
                  <span className="text-[11px] text-slate-400">Enter any number (1-365)</span>
                </div>

                {/* Input with Steppers */}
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
                      placeholder="e.g. 5, 10, 45"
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

              {/* Real-time Projected Expiry Calculation Card */}
              {isValidDays && projectedExpiry ? (
                <div className="p-3.5 rounded-xl border border-emerald-200 bg-emerald-50/70 space-y-1.5 animate-in fade-in-50 duration-150">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-emerald-900 font-semibold flex items-center gap-1.5">
                      <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      Projected New Expiry
                    </span>
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">
                      +{parsedDays} {parsedDays === 1 ? "day" : "days"} added
                    </span>
                  </div>
                  <div className="text-sm font-bold text-emerald-950 font-mono">
                    {projectedExpiry.toLocaleDateString(undefined, {
                      weekday: "short",
                      month: "short",
                      day: "numeric",
                      year: "numeric",
                    })}
                    <span className="text-xs font-normal text-emerald-800 ml-1.5 font-sans">
                      ({projectedExpiry.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })})
                    </span>
                  </div>
                  <p className="text-[11px] text-emerald-800">
                    Tenant will maintain free access until this date. Subscription status set to &quot;trialing&quot;.
                  </p>
                </div>
              ) : (
                <div className="p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-800 text-xs flex items-center gap-2">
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
                  onClick={() => setIsExtendTrialModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-100 transition cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleExtendTrialSubmit}
                  disabled={!isValidDays || actionInProgress === "extend_trial"}
                  className="px-5 py-2 rounded-xl bg-[#008069] hover:bg-[#00725c] disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold shadow-xs transition inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {actionInProgress === "extend_trial" ? (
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
            </div>
          </div>
        );
      })()}

      {/* OVERRIDE PLAN DIALOG */}
      {isOverridePlanModalOpen && selectedSub && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Administrator Plan Override</h3>
            <p className="text-xs text-slate-500">
              Directly assign a plan to {selectedSub.user?.username}. This updates their platform limits immediately.
            </p>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Target Plan</label>
              <select
                value={targetOverridePlanId}
                onChange={(e) => setTargetOverridePlanId(e.target.value)}
                className="w-full text-xs p-2.5 rounded-xl border border-slate-200 bg-white"
              >
                {availablePlans.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} &mdash; ₹{p.price} / {p.billingCycle}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsOverridePlanModalOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleOverridePlanSubmit}
                disabled={actionInProgress === "override_plan"}
                className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-xs"
              >
                Apply Plan Override
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CANCEL SUBSCRIPTION DIALOG */}
      {isCancelModalOpen && selectedSub && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-xs">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900">Cancel Subscription</h3>
            <p className="text-xs text-slate-500">
              Select the cancellation mode for {selectedSub.user?.username}&apos;s subscription:
            </p>

            <div className="space-y-2">
              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-slate-200 hover:bg-slate-50 cursor-pointer">
                <input
                  type="radio"
                  name="cancelMode"
                  checked={!cancelImmediately}
                  onChange={() => setCancelImmediately(false)}
                  className="mt-0.5"
                />
                <div className="text-xs">
                  <span className="font-bold text-slate-800 block">Cancel at End of Cycle (Recommended)</span>
                  <span className="text-slate-500 text-[11px]">
                    Preserves service access until {new Date(selectedSub.subscription.currentPeriodEnd).toLocaleDateString()}, then halts auto-renewals.
                  </span>
                </div>
              </label>

              <label className="flex items-start gap-2.5 p-3 rounded-xl border border-rose-200 hover:bg-rose-50/50 cursor-pointer">
                <input
                  type="radio"
                  name="cancelMode"
                  checked={cancelImmediately}
                  onChange={() => setCancelImmediately(true)}
                  className="mt-0.5"
                />
                <div className="text-xs">
                  <span className="font-bold text-rose-800 block">Cancel Immediately</span>
                  <span className="text-slate-500 text-[11px]">
                    Immediately terminates the Razorpay mandate and halts outbound messaging quotas.
                  </span>
                </div>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsCancelModalOpen(false)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Keep Active
              </button>
              <button
                type="button"
                onClick={handleCancelSubmit}
                disabled={actionInProgress === "cancel"}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs"
              >
                Confirm Cancellation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
