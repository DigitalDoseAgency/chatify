"use client";

import React, { useEffect } from "react";
import { type AdminSubscriptionDetail } from "@/lib/db/queries/subscriptions";

interface SubscriptionDetailModalProps {
  subscription: AdminSubscriptionDetail | null;
  onClose: () => void;
  onOpenExtendTrial: (sub: AdminSubscriptionDetail) => void;
  onOpenOverridePlan: (sub: AdminSubscriptionDetail) => void;
  onOpenCancelModal: (sub: AdminSubscriptionDetail) => void;
  onReactivate: (sub: AdminSubscriptionDetail) => Promise<void>;
  onResetDunning: (sub: AdminSubscriptionDetail) => Promise<void>;
  onSyncGateway: (sub: AdminSubscriptionDetail) => Promise<void>;
  onOpenSendAlert?: (sub: AdminSubscriptionDetail) => void;
  onViewInvoice: (invoice: any) => void;
  onCopy: (text: string, label: string) => void;
  isActionInProgress: (action: string) => boolean;
}

export function SubscriptionDetailModal({
  subscription,
  onClose,
  onOpenExtendTrial,
  onOpenOverridePlan,
  onOpenCancelModal,
  onReactivate,
  onResetDunning,
  onSyncGateway,
  onOpenSendAlert,
  onViewInvoice,
  onCopy,
  isActionInProgress,
}: SubscriptionDetailModalProps) {
  // Handle escape key
  useEffect(() => {
    if (!subscription) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [subscription, onClose]);

  if (!subscription) return null;

  const sub = subscription.subscription;
  const plan = subscription.plan;
  const user = subscription.user;
  const customer = subscription.customer;

  const isTrial = sub.status === "trialing";
  const isPastDue = sub.status === "past_due";
  const isCanceled = sub.status === "canceled" || sub.cancelAtPeriodEnd;
  const isActive = sub.status === "active";
  const trialEndsMs = sub.trialEndsAt ? new Date(sub.trialEndsAt).getTime() : null;
  const isTrialExpired = Boolean(
    trialEndsMs !== null && !isNaN(trialEndsMs) && trialEndsMs <= Date.now()
  );
  const isTrialOver = Boolean(
    (isTrial || !!sub.trialEndsAt) && isTrialExpired && !isActive
  );

  const subscribedDate = new Date(subscription.subscribedAt);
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
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscription-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/30 backdrop-blur-xs animate-in fade-in duration-150"
    >
      <div className="relative w-full max-w-3xl min-w-0 bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800 max-h-[92vh] flex flex-col">
        {/* Modal Sticky Header */}
        <div className="px-5 sm:px-6 py-4 bg-white border-b border-slate-200 flex items-center justify-between shrink-0 min-w-0">
          <div className="min-w-0 pr-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-700 border border-slate-200 shrink-0">
                {sub.provider} Subscription
              </span>
              <span className="text-xs text-slate-500 font-mono truncate max-w-[200px]" title={sub.providerSubscriptionId}>
                {sub.providerSubscriptionId}
              </span>
              <button
                type="button"
                onClick={() => onCopy(sub.providerSubscriptionId, "Subscription ID")}
                className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer shrink-0"
                title="Copy Subscription ID"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                </svg>
              </button>
            </div>
            <h2 id="subscription-detail-title" className="text-base font-bold text-slate-900 mt-1 truncate" title={`${user?.username || "Tenant"} — ${plan?.name || "Plan"}`}>
              {user?.username || "Tenant"} &mdash; {plan?.name || "Plan"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer shrink-0"
            title="Close modal"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto overflow-x-hidden space-y-5 min-w-0 max-w-full">
          {/* 1. Status & Billing Overview Grid (Bento style) */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 min-w-0">
            {/* Active Plan & Status */}
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Plan & Status
              </span>
              <p className="font-bold text-slate-900 text-xs mt-0.5 truncate">
                {plan?.name || "Unassigned"}
              </p>
              <span
                className={`inline-block mt-1 px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                  isActive
                    ? "bg-emerald-100 text-emerald-800"
                    : isTrialOver
                    ? "bg-slate-100 text-slate-700 border border-slate-300"
                    : isTrial
                    ? "bg-blue-100 text-blue-800"
                    : isPastDue
                    ? "bg-amber-100 text-amber-900"
                    : isCanceled
                    ? "bg-slate-200 text-slate-800"
                    : "bg-rose-100 text-rose-800"
                }`}
              >
                {isTrialOver ? "Trial Over" : sub.status}
              </span>
            </div>

            {/* Subscribed Date */}
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Subscribed On
              </span>
              <p className="font-bold text-slate-900 text-xs mt-0.5 truncate">
                {formattedSubDate}
              </p>
              <span className="text-[10px] text-slate-500 font-mono block mt-0.5 truncate">
                {formattedSubTime}
              </span>
            </div>

            {/* Total Paid */}
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Total Revenue Paid
              </span>
              <p className="font-bold text-emerald-700 text-sm mt-0.5 tabular-nums truncate">
                ₹{subscription.totalPaid.toFixed(2)}
              </p>
              <span className="text-[10px] text-slate-500 block mt-0.5 truncate">
                {subscription.invoicesCount} {subscription.invoicesCount === 1 ? "payment" : "payments"} recorded
              </span>
            </div>

            {/* Next Billing / Auto-Renew */}
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 min-w-0">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Next Debit / Renewal
              </span>
              <p className="font-bold text-slate-900 text-xs mt-0.5 truncate">
                {new Date(sub.currentPeriodEnd).toLocaleDateString()}
              </p>
              <span
                className={`text-[10px] font-medium block mt-0.5 truncate ${
                  sub.cancelAtPeriodEnd ? "text-rose-600" : "text-slate-500"
                }`}
              >
                {sub.cancelAtPeriodEnd
                  ? "Cancels at period end"
                  : `₹${plan?.price || "0"} auto-debit`}
              </span>
            </div>
          </div>

          {/* 2. FULL PLAN PAYMENT SETTLED CARD */}
          {subscription.fullPayment && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 min-w-0">
              <div className="flex items-center justify-between flex-wrap gap-2 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider truncate">
                      Full Plan Subscription Payment (₹{subscription.fullPayment.amount.toFixed(2)} Paid)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Direct subscription payment settled via Razorpay for {plan?.name || "assigned plan"}. Entitlements active.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs shrink-0">
                  <svg className="w-3 h-3 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Full Payment Settled</span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs min-w-0">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Total Settled</span>
                  <span className="font-bold text-slate-900 text-sm block truncate">
                    ₹{subscription.fullPayment.amount.toFixed(2)} {subscription.fullPayment.currency}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Payment Reference ID</span>
                  <div className="flex items-center gap-1 font-mono text-[11px] text-slate-900 font-semibold min-w-0">
                    <span className="truncate max-w-[120px] select-all">
                      {subscription.fullPayment.paymentId || "Auto-debit Settled"}
                    </span>
                    {subscription.fullPayment.paymentId && (
                      <button
                        type="button"
                        onClick={() => onCopy(subscription.fullPayment!.paymentId!, "Payment ID")}
                        className="p-0.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                        title="Copy Payment ID"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Settled At</span>
                  <span className="text-[11px] text-slate-800 font-medium block truncate" title={new Date(subscription.fullPayment.paidAt || subscription.subscribedAt).toLocaleString()}>
                    {new Date(subscription.fullPayment.paidAt || subscription.subscribedAt).toLocaleString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Payment Mode</span>
                  <span className="text-[11px] text-slate-800 font-medium block truncate">
                    UPI AutoPay / e-Mandate
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 3. DEDICATED ₹2.00 MANDATE AUTHORIZATION & VERIFICATION CARD */}
          {subscription.mandatePayment && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 min-w-0">
              <div className="flex items-center justify-between flex-wrap gap-2 min-w-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider truncate">
                      Mandate Verification Charge (₹2.00 Paid)
                    </h4>
                    <p className="text-[11px] text-slate-500">
                      Refundable verification token debited to establish recurring auto-debit consent with bank.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-800 border border-blue-200 shrink-0">
                  <svg className="w-3 h-3 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                  <span>Verified & Authorized</span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 text-xs min-w-0">
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Amount Paid</span>
                  <span className="font-bold text-slate-900 text-sm block truncate">₹2.00 INR</span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Payment Reference ID</span>
                  <div className="flex items-center gap-1 font-mono text-[11px] text-slate-900 font-semibold min-w-0">
                    <span className="truncate max-w-[120px] select-all">
                      {subscription.mandatePayment.paymentId || "Auto-mandate verified"}
                    </span>
                    {subscription.mandatePayment.paymentId && (
                      <button
                        type="button"
                        onClick={() => onCopy(subscription.mandatePayment!.paymentId!, "Payment ID")}
                        className="p-0.5 rounded hover:bg-slate-100 text-slate-600 cursor-pointer shrink-0"
                        title="Copy Payment ID"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Authorized At</span>
                  <span className="text-[11px] text-slate-800 font-medium block truncate" title={new Date(subscription.mandatePayment.authorizedAt || subscription.subscribedAt).toLocaleString()}>
                    {new Date(subscription.mandatePayment.authorizedAt || subscription.subscribedAt).toLocaleString(undefined, {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-semibold text-slate-500 block">Auth Method</span>
                  <span className="text-[11px] text-slate-800 font-medium block truncate">
                    UPI AutoPay / e-Mandate
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 4. Active Free Trial / Trial Over Banner */}
          {(isTrial || isTrialOver) && sub.trialEndsAt && (
            <div className="p-3.5 rounded-xl bg-white border border-slate-200 text-slate-900 text-xs flex items-center justify-between flex-wrap gap-2 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div
                  className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                    isTrialOver
                      ? "bg-slate-100 text-slate-600 border-slate-200"
                      : "bg-blue-50 text-blue-600 border-blue-200"
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <span className="font-bold block text-slate-900 truncate">
                    {isTrialOver ? "Free Trial Expired (Trial Over)" : "Active Free Trial Window"}
                  </span>
                  <span className="text-slate-500 block truncate">
                    {isTrialOver
                      ? `Trial period ended on ${new Date(sub.trialEndsAt).toLocaleDateString()}`
                      : `Evaluation period active through ${new Date(sub.trialEndsAt).toLocaleDateString()}`}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenExtendTrial(subscription)}
                className="px-3 py-1.5 rounded-lg bg-[#008069] hover:bg-[#00725c] text-white font-bold text-xs transition cursor-pointer shadow-2xs shrink-0"
              >
                + Extend Free Trial
              </button>
            </div>
          )}

          {/* 5. Past Due / Dunning Alert */}
          {isPastDue && (
            <div className="p-3.5 rounded-xl bg-white border border-amber-300 text-slate-900 text-xs flex items-center justify-between flex-wrap gap-2 min-w-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-amber-50 text-amber-600 border border-amber-200 flex items-center justify-center shrink-0">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div className="min-w-0">
                  <span className="font-bold block text-slate-900 truncate">Past Due: Payment Failed</span>
                  <span className="text-slate-500 block truncate">
                    {sub.dunningGracePeriodEndsAt
                      ? `Grace period ends on ${new Date(sub.dunningGracePeriodEndsAt).toLocaleDateString()}`
                      : "Grace period in effect."}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onResetDunning(subscription)}
                disabled={isActionInProgress("reset_dunning")}
                className="px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs transition cursor-pointer shadow-2xs shrink-0"
              >
                Reset Grace (7 Days)
              </button>
            </div>
          )}

          {/* 6. INVOICES & PAYMENT TRANSACTIONS LEDGER */}
          <div className="space-y-3 min-w-0 max-w-full">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Payment Transactions & Invoices Ledger ({subscription.invoices?.length || 0})
              </h4>
              <span className="text-[11px] font-semibold text-slate-600">
                Total Paid: ₹{subscription.totalPaid.toFixed(2)}
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-hidden bg-white text-xs w-full min-w-0 max-w-full">
              {!subscription.invoices || subscription.invoices.length === 0 ? (
                <div className="p-6 text-center text-slate-500 space-y-1">
                  <p className="font-medium text-xs text-slate-700">No Invoices Generated Yet</p>
                  <p className="text-[11px] text-slate-400">
                    Payment invoices will appear here upon settlement via Razorpay.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto w-full max-w-full">
                  <table className="w-full text-left text-xs min-w-[540px]">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 font-bold text-[10px] uppercase tracking-wider">
                      <tr>
                        <th className="py-2.5 px-3 whitespace-nowrap">Date</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Reference / ID</th>
                        <th className="py-2.5 px-3">Description</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Amount</th>
                        <th className="py-2.5 px-3 whitespace-nowrap">Status</th>
                        <th className="py-2.5 px-3 text-right whitespace-nowrap">Receipt / Link</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {subscription.invoices.map((inv) => {
                        const invAmt = parseFloat(inv.amountPaid || inv.amountDue || "0");
                        const isFullPlanInv = invAmt > 5.0;
                        const isMandateInv = invAmt <= 5.0;
                        const paidDate = inv.paidAt || inv.createdAt;

                        return (
                          <tr key={inv.id} className="hover:bg-slate-50/60 transition-colors">
                            <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px] whitespace-nowrap">
                              {paidDate ? new Date(paidDate).toLocaleDateString() : "—"}
                            </td>
                            <td className="py-2.5 px-3 font-mono text-[11px] text-slate-800 whitespace-nowrap">
                              <div className="flex items-center gap-1">
                                <span className="truncate max-w-[110px] select-all">{inv.providerInvoiceId}</span>
                                <button
                                  type="button"
                                  onClick={() => onCopy(inv.providerInvoiceId, "Invoice Reference")}
                                  className="p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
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
                                  <span className="font-semibold text-slate-900 truncate max-w-[150px]" title={`${plan?.name || "Plan"} Full Subscription Payment`}>
                                    {plan?.name || "Plan"} Subscription
                                  </span>
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                                    Full Payment
                                  </span>
                                </div>
                              ) : isMandateInv ? (
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="font-semibold text-blue-900">
                                    ₹2.00 Mandate Fee
                                  </span>
                                  <span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                                    Verification
                                  </span>
                                </div>
                              ) : (
                                <span className="truncate max-w-[150px]">{plan?.name || "Subscription"} Invoice</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-slate-900 tabular-nums whitespace-nowrap">
                              ₹{invAmt.toFixed(2)}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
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
                            <td className="py-2.5 px-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-2.5 justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    onViewInvoice({
                                      invoice: inv,
                                      customer: {
                                        name: user?.username || "Subscriber",
                                        email: user?.email || undefined,
                                        phone: user?.phoneNumber || undefined,
                                      },
                                      plan: plan,
                                      subscription: sub,
                                    })
                                  }
                                  className="text-xs text-emerald-700 hover:text-emerald-900 hover:underline inline-flex items-center gap-1 font-semibold cursor-pointer"
                                >
                                  <span>View</span>
                                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                                  </svg>
                                </button>

                                {inv.hostedInvoiceUrl && (
                                  <a
                                    href={inv.hostedInvoiceUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-xs text-indigo-600 hover:text-indigo-800 hover:underline inline-flex items-center gap-1 font-medium"
                                  >
                                    <span>Gateway</span>
                                    <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                    </svg>
                                  </a>
                                )}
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
          </div>

          {/* 7. Billing Profile & External Gateway */}
          <div className="space-y-3 min-w-0">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Billing Profile & External Gateway
            </h4>
            <div className="p-4 rounded-xl bg-white border border-slate-200 text-xs space-y-2 min-w-0">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 min-w-0">
                <div className="min-w-0">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Gateway Customer ID</span>
                  <div className="flex items-center gap-1 min-w-0">
                    <span className="font-mono font-semibold text-slate-800 select-all truncate">
                      {customer?.providerCustomerId || "None registered"}
                    </span>
                    {customer?.providerCustomerId && (
                      <button
                        type="button"
                        onClick={() => onCopy(customer.providerCustomerId, "Customer ID")}
                        className="p-0.5 rounded text-slate-400 hover:text-slate-600 cursor-pointer shrink-0"
                        title="Copy Customer ID"
                      >
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
                <div className="min-w-0">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Billing Name & Email</span>
                  <span className="font-semibold text-slate-800 block truncate" title={`${customer?.billingName || user?.username || "—"} (${customer?.billingEmail || user?.email || "—"})`}>
                    {customer?.billingName || user?.username || "—"} <span className="text-slate-500 font-normal">({customer?.billingEmail || user?.email || "—"})</span>
                  </span>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-200 min-w-0">
                <div className="min-w-0">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Tax ID / GSTIN</span>
                  <span className="font-mono font-semibold text-slate-800 block truncate">
                    {customer?.taxId || "Not provided"}
                  </span>
                </div>
                <div className="min-w-0">
                  <span className="text-slate-400 block text-[10px] uppercase font-semibold">Billing Phone</span>
                  <span className="font-mono font-semibold text-slate-800 block truncate">
                    {customer?.billingPhone || user?.phoneNumber || "Not provided"}
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* 8. Administrative Management Actions */}
          <div className="space-y-3 pt-2 border-t border-slate-200 min-w-0">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Administrative Management Actions
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 min-w-0">
              {/* Live Sync */}
              <button
                type="button"
                onClick={() => onSyncGateway(subscription)}
                disabled={isActionInProgress("sync_gateway")}
                className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs min-w-0"
              >
                <svg className="w-4 h-4 text-[#008069] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span className="truncate w-full text-center">Sync Gateway</span>
              </button>

              {/* Override Plan */}
              <button
                type="button"
                onClick={() => onOpenOverridePlan(subscription)}
                className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs min-w-0"
              >
                <svg className="w-4 h-4 text-indigo-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
                <span className="truncate w-full text-center">Override Plan</span>
              </button>

              {/* Extend Trial */}
              <button
                type="button"
                onClick={() => onOpenExtendTrial(subscription)}
                className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs min-w-0"
              >
                <svg className="w-4 h-4 text-blue-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="truncate w-full text-center">Extend Trial</span>
              </button>

              {/* Reactivate or Cancel */}
              {sub.cancelAtPeriodEnd ? (
                <button
                  type="button"
                  onClick={() => onReactivate(subscription)}
                  disabled={isActionInProgress("reactivate")}
                  className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs min-w-0"
                >
                  <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="truncate w-full text-center">Reactivate</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onOpenCancelModal(subscription)}
                  className="p-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-800 text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs min-w-0"
                >
                  <svg className="w-4 h-4 text-rose-600 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728A9 9 0 015.636 5.636m12.728 12.728L5.636 5.636" />
                  </svg>
                  <span className="truncate w-full text-center">Cancel Plan</span>
                </button>
              )}

              {/* Send Email Alert */}
              {onOpenSendAlert && (
                <button
                  type="button"
                  onClick={() => onOpenSendAlert(subscription)}
                  className="p-3 rounded-xl border border-teal-200 bg-teal-50/40 hover:bg-teal-50 hover:border-teal-300 text-[#075e54] text-xs font-bold flex flex-col items-center justify-center gap-1.5 transition cursor-pointer shadow-2xs min-w-0"
                  title="Send lifecycle or expiry alert email to user"
                >
                  <svg className="w-4 h-4 text-[#075e54] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                  <span className="truncate w-full text-center">Send Email Alert</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
