"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type Plan } from "@/lib/db/schema/plans";
import { type Subscription, type Invoice, type PlanActivity } from "@/lib/db/schema/subscriptions";
import { type UserPlanUsage } from "@/lib/db/queries/plans";
import { CustomCheckoutModal } from "@/components/billing/CustomCheckoutModal";
import { InvoiceModal } from "@/components/billing/InvoiceModal";
import { buildRazorpayCheckoutOptions } from "@/lib/billing/razorpay-client";

interface UserPlansClientProps {
  initialActivePlan: Plan | null;
  initialUsage: UserPlanUsage;
  availablePlans: Plan[];
  initialSubscription?: Subscription | null;
  initialInvoices?: Invoice[];
  initialActivities?: PlanActivity[];
  currentUser?: {
    id?: string;
    username?: string;
    email?: string;
    businessName?: string;
  };
}

export default function UserPlansClient({
  initialActivePlan,
  initialUsage,
  availablePlans,
  initialSubscription,
  initialInvoices,
  initialActivities = [],
  currentUser,
}: UserPlansClientProps) {
  const searchParams = useSearchParams();
  const isUrlExpired = searchParams?.get("expired") === "true";

  const [activePlan, setActivePlan] = useState<Plan | null>(initialActivePlan);
  const [subscription, setSubscription] = useState<Subscription | null>(initialSubscription || null);
  const [invoices, setInvoices] = useState<Invoice[]>(initialInvoices || []);
  const [activities, setActivities] = useState<PlanActivity[]>(initialActivities || []);
  const [activeTab, setActiveTab] = useState<"plans" | "invoices">("plans");
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);

  const now = new Date();

  // 1. Identify New User (never had an active plan, subscription, or trial)
  // For new users, no warning/suspension/expired alert boxes should display.
  const isNewUser =
    !subscription ||
    (!activePlan &&
      !subscription.trialEndsAt &&
      !subscription.providerSubscriptionId);

  // 2. Identify if user was on a Free Trial and that trial has actually ended
  // "if free trial has ended then only that free trial ended alert box display"
  const hasTrialHistory = Boolean(
    subscription?.trialEndsAt || subscription?.status === "trialing"
  );
  const isTrialEnded = Boolean(
    !isNewUser &&
      hasTrialHistory &&
      subscription?.trialEndsAt &&
      new Date(subscription.trialEndsAt) <= now &&
      subscription?.status !== "active"
  );

  // 3. Identify if user was on a Paid Plan and that plan is now over (Soft Suspension)
  // "Account Under Soft Suspension alert only display when plan is over"
  const isPlanOver = Boolean(
    !isNewUser &&
      subscription &&
      subscription.status !== "trialing" &&
      (subscription.status === "unpaid" ||
        (subscription.status === "past_due" &&
          subscription.dunningGracePeriodEndsAt &&
          new Date(subscription.dunningGracePeriodEndsAt) <= now) ||
        (subscription.status === "canceled" &&
          subscription.currentPeriodEnd &&
          new Date(subscription.currentPeriodEnd) <= now))
  );

  // Consolidated isTrialExpired flag for downstream subscription renewal buttons
  const isTrialExpired = !isNewUser && (isTrialEnded || isPlanOver);

  const isTrialActive =
    !isNewUser &&
    !isTrialEnded &&
    subscription?.status === "trialing" &&
    subscription.trialEndsAt &&
    new Date(subscription.trialEndsAt) > now;

  const trialDaysRemaining =
    isTrialActive && subscription?.trialEndsAt
      ? Math.max(1, Math.ceil((new Date(subscription.trialEndsAt).getTime() - now.getTime()) / (86400 * 1000)))
      : 0;
  const currentPriceNum = activePlan ? parseFloat(activePlan.price || "0") : 0;
  const [isCancellingDowngrade, setIsCancellingDowngrade] = useState(false);
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [isCancellingSubscription, setIsCancellingSubscription] = useState(false);
  const [isReactivatingSubscription, setIsReactivatingSubscription] = useState(false);
  const [usage] = useState<UserPlanUsage>(initialUsage);
  const [isSwitchingModalOpen, setIsSwitchingModalOpen] = useState(false);
  const [selectedPlanForSwitch, setSelectedPlanForSwitch] = useState<Plan | null>(null);
  const [isSubmittingSwitch, setIsSubmittingSwitch] = useState(false);
  const [isCustomCheckoutOpen, setIsCustomCheckoutOpen] = useState(false);
  const [checkoutTargetPlan, setCheckoutTargetPlan] = useState<Plan | null>(null);
  const [toastMessage, setToastMessage] = useState<{ text: string; type: "success" | "error" } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => {
      setToastMessage(null);
    }, 4500);
  };

  // Quota percentages
  const contactsPct = activePlan && activePlan.maxContacts > 0
    ? Math.min(100, Math.round((usage.contactsCount / activePlan.maxContacts) * 100))
    : 0;

  const campaignsPct = activePlan && activePlan.maxCampaigns > 0
    ? Math.min(100, Math.round((usage.campaignsCount / activePlan.maxCampaigns) * 100))
    : 0;

  const agentsPct = activePlan && activePlan.maxTeamMembers > 0
    ? Math.min(100, Math.round((usage.agentsCount / activePlan.maxTeamMembers) * 100))
    : 0;

  const numbersPct = activePlan && activePlan.maxWhatsappNumbers > 0
    ? Math.min(100, Math.round((usage.whatsappNumbersCount / activePlan.maxWhatsappNumbers) * 100))
    : 0;

  const handleOpenSwitchModal = (plan: Plan) => {
    // If it's already the active plan and subscription is active/healthy (not expired or past_due), do nothing
    if (activePlan && plan.id === activePlan.id && !isTrialExpired) return;

    // For new subscribers, trial activations, or expired/past_due renewal, open CustomCheckoutModal to pay
    const hasHealthySubscription = subscription?.providerSubscriptionId && subscription.status === "active";

    if (!hasHealthySubscription || isTrialExpired) {
      setCheckoutTargetPlan(plan);
      setIsCustomCheckoutOpen(true);
      return;
    }

    // For active subscribers switching tiers, open plan change modal
    setSelectedPlanForSwitch(plan);
    setIsSwitchingModalOpen(true);
  };

  // Automatically trigger checkout/plan selection if user navigated with ?select=<slug>
  useEffect(() => {
    const selectSlug = searchParams?.get("select") || searchParams?.get("plan");
    if (selectSlug && availablePlans.length > 0 && !activePlan && !isCustomCheckoutOpen && !isSwitchingModalOpen) {
      const matched = availablePlans.find((p) => p.slug === selectSlug || p.id === selectSlug);
      if (matched) {
        handleOpenSwitchModal(matched);
      }
    }
  }, [searchParams, availablePlans, activePlan, isCustomCheckoutOpen, isSwitchingModalOpen]);

  const loadRazorpayScript = () => {
    return new Promise<boolean>((resolve) => {
      if (typeof window === "undefined") return resolve(false);
      if ((window as any).Razorpay) return resolve(true);
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleConfirmSwitch = async () => {
    if (!selectedPlanForSwitch) return;
    setIsSubmittingSwitch(true);

    try {
      // If user already has an active subscription, use change-plan API
      if (subscription?.providerSubscriptionId) {
        const changeRes = await fetch("/api/billing/subscriptions/change-plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ targetPlanId: selectedPlanForSwitch.id }),
        });

        const changeJson = await changeRes.json();
        if (!changeRes.ok || !changeJson.success) {
          throw new Error(changeJson.error || "Failed to change subscription plan.");
        }

        if (changeJson.upgraded) {
          setActivePlan(selectedPlanForSwitch);
          setSubscription((prev) =>
            prev ? { ...prev, planId: selectedPlanForSwitch.id, scheduledPlanId: null } : null
          );
          showToast(changeJson.message || `Upgraded to "${selectedPlanForSwitch.name}" successfully!`);
        } else if (changeJson.scheduled) {
          setSubscription((prev) =>
            prev ? { ...prev, scheduledPlanId: selectedPlanForSwitch.id } : null
          );
          showToast(changeJson.message || `Downgrade scheduled for end of cycle.`);
        }

        setIsSwitchingModalOpen(false);
        return;
      }

      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: selectedPlanForSwitch.id }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to initialize subscription checkout.");
      }

      // If free plan, updated directly
      if (json.isFree) {
        setActivePlan(selectedPlanForSwitch);
        setIsSwitchingModalOpen(false);
        showToast(json.message || `Switched to "${selectedPlanForSwitch.name}" successfully!`);
        return;
      }

      // If paid plan with trial, open Razorpay Standard Checkout in-app
      const scriptLoaded = await loadRazorpayScript();
      if (!scriptLoaded) {
        throw new Error("Unable to load payment gateway. Please check your internet connection.");
      }

      setIsSwitchingModalOpen(false);

      const options = buildRazorpayCheckoutOptions({
        keyId: json.keyId,
        subscriptionId: json.subscriptionId,
        planName: json.plan.name,
        trialDays: json.plan.trialDays,
        user: json.user,
        logoUrl: "/logo.png",
        onDismiss: () => {
          setIsSubmittingSwitch(false);
        },
        handler: async function (response: any) {
          try {
            const verifyRes = await fetch("/api/billing/verify-mandate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySubscriptionId: response.razorpay_subscription_id,
                razorpaySignature: response.razorpay_signature,
                planId: selectedPlanForSwitch.id,
              }),
            });
            const verifyJson = await verifyRes.json();
            if (!verifyRes.ok || !verifyJson.success) {
              throw new Error(verifyJson.error || "Mandate verification failed.");
            }
            setActivePlan(selectedPlanForSwitch);
            showToast(verifyJson.message || "7-Day Free Trial activated successfully!");
          } catch (vErr: any) {
            showToast(vErr.message || "Could not complete mandate verification.", "error");
          }
        },
      });

      const rzp = new (window as any).Razorpay(options);
      rzp.on("payment.failed", function (resp: any) {
        showToast(resp.error?.description || "Payment authorization failed.", "error");
      });
      rzp.open();
    } catch (err: any) {
      showToast(err.message || "Could not complete plan switch.", "error");
    } finally {
      setIsSubmittingSwitch(false);
    }
  };

  const handleCancelScheduledDowngrade = async () => {
    setIsCancellingDowngrade(true);
    try {
      const res = await fetch("/api/billing/subscriptions/change-plan", {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to cancel scheduled downgrade.");
      }
      setSubscription((prev) => (prev ? { ...prev, scheduledPlanId: null } : null));
      showToast(data.message || "Scheduled downgrade cancelled.");
    } catch (err: any) {
      showToast(err.message || "Could not cancel scheduled downgrade.", "error");
    } finally {
      setIsCancellingDowngrade(false);
    }
  };

  const handleCancelSubscription = async () => {
    setIsCancellingSubscription(true);
    try {
      const res = await fetch("/api/billing/subscriptions/cancel", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to cancel subscription.");
      }
      setSubscription((prev) => (prev ? { ...prev, cancelAtPeriodEnd: true } : null));
      setIsCancelModalOpen(false);
      showToast(data.message || "Subscription scheduled for cancellation at cycle end.");
    } catch (err: any) {
      showToast(err.message || "Failed to cancel subscription.", "error");
    } finally {
      setIsCancellingSubscription(false);
    }
  };

  const handleReactivateSubscription = async () => {
    setIsReactivatingSubscription(true);
    try {
      const res = await fetch("/api/billing/subscriptions/reactivate", {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to reactivate subscription.");
      }
      setSubscription((prev) => (prev ? { ...prev, cancelAtPeriodEnd: false } : null));
      showToast(data.message || "Subscription reactivated successfully!");
    } catch (err: any) {
      showToast(err.message || "Failed to reactivate subscription.", "error");
    } finally {
      setIsReactivatingSubscription(false);
    }
  };

  const scheduledPlan = subscription?.scheduledPlanId
    ? availablePlans.find((p) => p.id === subscription.scheduledPlanId)
    : null;

  const isOverQuota = activePlan ? usage.contactsCount > activePlan.maxContacts : false;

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

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("plans")}
          className={`px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
            activeTab === "plans"
              ? "bg-[#008069] text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          Subscription & Plans
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("invoices")}
          className={`flex items-center gap-2 px-4 py-2 text-xs font-bold rounded-lg transition-all cursor-pointer ${
            activeTab === "invoices"
              ? "bg-[#008069] text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200"
          }`}
        >
          <span>Billing & Invoices</span>
          {invoices.length > 0 && (
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                activeTab === "invoices"
                  ? "bg-white/20 text-white"
                  : "bg-slate-200 text-slate-700"
              }`}
            >
              {invoices.length}
            </span>
          )}
        </button>
      </div>

      {/* Database Plans Empty Alert Banner */}
      {availablePlans.length === 0 && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full bg-rose-100 flex items-center justify-center shrink-0">
              <svg className="w-4 h-4 text-rose-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <p className="font-semibold text-xs sm:text-sm text-rose-950">
                Database Error: No Subscription Plans Available
              </p>
              <p className="text-xs text-rose-800 mt-0.5">
                No active subscription plans were found in the database. Please contact platform administration to configure subscription plans.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 1. Account Under Soft Suspension Alert Banner (ONLY when plan is over, NEVER for new user) */}
      {!isNewUser && isPlanOver && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-950 shadow-xs animate-in fade-in slide-in-from-top-2">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <p className="font-bold text-sm sm:text-base text-rose-950">
                Account Under Soft Suspension
              </p>
              <p className="text-xs sm:text-sm text-rose-800 mt-0.5 leading-relaxed">
                Your subscription plan has ended or renewal payment could not be settled. Outbound broadcast messaging and campaigns are temporarily paused. Inbound customer replies and live chat remain operational. Choose a plan or renew below to restore full service immediately.
              </p>
            </div>
          </div>
          <a
            href="#available-plans"
            className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white transition shadow-xs shrink-0 text-center cursor-pointer"
          >
            Pay Now & Reactivate
          </a>
        </div>
      )}

      {/* 2. Free Trial Expired Alert Banner (ONLY when free trial has ended, NEVER for new user) */}
      {!isNewUser && !isPlanOver && isTrialEnded && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-5 rounded-xl bg-rose-50 border-2 border-rose-300 text-rose-950 shadow-xs animate-in fade-in slide-in-from-top-2">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-rose-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <div>
              <p className="font-bold text-sm sm:text-base text-rose-950">
                Your Free Trial Has Ended
              </p>
              <p className="text-xs sm:text-sm text-rose-800 mt-0.5 leading-relaxed">
                All platform capabilities (WhatsApp messaging, contacts, campaigns, flows, and live chat) are paused until an active subscription is started. Choose a plan below to immediately restore access.
              </p>
            </div>
          </div>
          <a
            href="#available-plans"
            className="px-5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#008069] text-white hover:bg-[#00725c] transition shadow-xs shrink-0 text-center cursor-pointer"
          >
            Subscribe Now
          </a>
        </div>
      )}

      {/* Cancellation Pending Notice */}
      {subscription?.cancelAtPeriodEnd && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500 shrink-0" />
            <div>
              <p className="font-semibold text-xs sm:text-sm text-rose-950">
                Subscription Cancellation Scheduled
              </p>
              <p className="text-xs text-rose-800 mt-0.5">
                Your subscription is set to end on{" "}
                <span className="font-semibold">
                  {subscription?.currentPeriodEnd
                    ? new Date(subscription.currentPeriodEnd).toLocaleDateString()
                    : "End of Billing Cycle"}
                </span>
                . You will retain full access until then. Click Reactivate below to restore auto-renewal.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleReactivateSubscription}
            disabled={isReactivatingSubscription}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#008069] text-white hover:bg-[#00725c] transition shadow-xs cursor-pointer shrink-0 disabled:opacity-50"
          >
            {isReactivatingSubscription ? "Reactivating..." : "Reactivate Subscription"}
          </button>
        </div>
      )}

      {/* Scheduled Downgrade Notice */}
      {scheduledPlan && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500 shrink-0" />
            <div>
              <p className="font-semibold text-xs sm:text-sm text-amber-950">
                Downgrade Scheduled for{" "}
                {subscription?.currentPeriodEnd
                  ? new Date(subscription.currentPeriodEnd).toLocaleDateString()
                  : "End of Billing Cycle"}
              </p>
              <p className="text-xs text-amber-800 mt-0.5">
                Your workspace will transition to <span className="font-bold">{scheduledPlan.name}</span> at the end of the current period. You retain all current features until then.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleCancelScheduledDowngrade}
            disabled={isCancellingDowngrade}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-amber-300 text-amber-900 hover:bg-amber-100 transition shadow-xs cursor-pointer shrink-0"
          >
            {isCancellingDowngrade ? "Cancelling..." : "Cancel Scheduled Downgrade"}
          </button>
        </div>
      )}

      {/* Over-Quota Freeze Notice */}
      {isOverQuota && activePlan && (
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-4 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 shadow-xs">
          <div className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full bg-blue-500 shrink-0" />
            <div>
              <p className="font-semibold text-xs sm:text-sm text-blue-950">
                Over-Quota Freeze Active ({usage.contactsCount.toLocaleString()} /{" "}
                {activePlan.maxContacts.toLocaleString()} Contacts)
              </p>
              <p className="text-xs text-blue-800 mt-0.5">
                Your contact count exceeds your plan limit. Creating new contacts or importing CSVs is paused. Existing contacts and conversations remain fully accessible.
              </p>
            </div>
          </div>
        </div>
      )}

      {activeTab === "invoices" ? (
        <div className="space-y-6">
          {/* Top 4-Metric Grid: Current recurring debit, total paid, next scheduled renewal, payment mandate */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Current Recurring Payment (How much they currently pay) */}
            <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Current Recurring Payment
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-emerald-50 text-[#008069] flex items-center justify-center shrink-0">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-2.5 flex items-baseline gap-1">
                  <span className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
                    ₹{(!activePlan || isTrialActive || subscription?.cancelAtPeriodEnd || subscription?.status === "canceled")
                      ? "0.00"
                      : currentPriceNum.toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                  {activePlan && !isTrialActive && subscription?.status === "active" && !subscription?.cancelAtPeriodEnd && (
                    <span className="text-xs font-medium text-slate-500">
                      / {activePlan.billingCycle || "month"}
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 text-[11px]">
                  {isTrialActive
                    ? "7-Day Free Trial (₹0.00)"
                    : subscription?.cancelAtPeriodEnd
                    ? "Cancellation Scheduled"
                    : activePlan
                    ? `${activePlan.name} Tier`
                    : "No Active Plan"}
                </span>
                <span className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                  isTrialActive
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : subscription?.status === "active" && !subscription?.cancelAtPeriodEnd
                    ? "bg-emerald-50 text-[#008069] border border-emerald-200"
                    : "bg-slate-100 text-slate-600"
                }`}>
                  {isTrialActive ? "Trial" : subscription?.status || "None"}
                </span>
              </div>
            </div>

            {/* Card 2: Total Paid to Date */}
            <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Total Paid to Date
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center shrink-0">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-2.5 flex items-baseline gap-1">
                  <span className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
                    ₹{invoices
                      .filter((inv) => inv.status === "paid")
                      .reduce((sum, inv) => sum + parseFloat(inv.amountPaid || inv.amountDue || "0"), 0)
                      .toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                  </span>
                  <span className="text-xs font-medium text-slate-400">INR</span>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 text-[11px]">
                  {invoices.filter((inv) => inv.status === "paid").length} paid {invoices.filter((inv) => inv.status === "paid").length === 1 ? "invoice" : "invoices"}
                </span>
                <span className="text-emerald-700 font-semibold text-[10px] uppercase tracking-wider">
                  Verified
                </span>
              </div>
            </div>

            {/* Card 3: Next Scheduled Debit */}
            <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Next Scheduled Debit
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-2.5">
                  <span className="text-base sm:text-lg font-bold text-slate-800 tracking-tight block truncate">
                    {subscription?.cancelAtPeriodEnd
                      ? "None (Cancelled)"
                      : subscription?.currentPeriodEnd
                      ? new Date(subscription.currentPeriodEnd).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })
                      : "Not Scheduled"}
                  </span>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <span className="text-slate-500 text-[11px] truncate">
                  {subscription?.cancelAtPeriodEnd
                    ? "Cancels at period end"
                    : activePlan && subscription?.currentPeriodEnd
                    ? `₹${currentPriceNum.toLocaleString("en-IN", { minimumFractionDigits: 2 })} auto-debit`
                    : "No renewal scheduled"}
                </span>
              </div>
            </div>

            {/* Card 4: Mandate & Subscription Controls */}
            <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    Payment Mandate
                  </span>
                  <div className="w-7 h-7 rounded-lg bg-slate-100 text-slate-600 flex items-center justify-center shrink-0">
                    <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                    </svg>
                  </div>
                </div>
                <div className="mt-2.5">
                  <p className="font-bold text-slate-800 text-sm truncate">
                    UPI Autopay / e-Mandate
                  </p>
                  <span className="text-[11px] text-slate-500 block mt-0.5">
                    RBI Compliant Recurring Debit
                  </span>
                </div>
              </div>
              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                {subscription?.cancelAtPeriodEnd ? (
                  <button
                    type="button"
                    onClick={handleReactivateSubscription}
                    disabled={isReactivatingSubscription}
                    className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-bold bg-[#008069] text-white hover:bg-[#00725c] transition cursor-pointer text-center disabled:opacity-50"
                  >
                    {isReactivatingSubscription ? "Reactivating..." : "Reactivate"}
                  </button>
                ) : subscription && subscription.status !== "canceled" ? (
                  <button
                    type="button"
                    onClick={() => setIsCancelModalOpen(true)}
                    className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition cursor-pointer text-center"
                  >
                    Cancel Subscription
                  </button>
                ) : (
                  <span className="text-[11px] text-slate-400 font-medium">No Mandate Active</span>
                )}
              </div>
            </div>
          </div>

          {/* Plan Activity & History Section */}
          <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-800">Plan Activity & History</h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600">
                    {activities.length} {activities.length === 1 ? "activity" : "activities"}
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Chronological audit log of all subscription updates, plan activations, upgrades, scheduled downgrades, and billing actions
                </p>
              </div>
            </div>

            {activities.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <p className="font-semibold text-xs text-slate-700">No plan activity recorded yet</p>
                <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                  All changes made to your subscription tiers, free trial periods, and billing cycles will be tracked here in real-time.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {activities.map((act) => {
                  const isCancel = act.activityType.includes("cancel");
                  const isDowngrade = act.activityType.includes("downgrad");
                  const isUpgrade = act.activityType.includes("upgrad");
                  const isTrial = act.activityType.includes("trial");
                  const isInvoice = act.activityType.includes("invoice");

                  const iconContainerStyle = isCancel
                    ? "bg-rose-50 text-rose-700 border-rose-200"
                    : isDowngrade
                    ? "bg-amber-50 text-amber-700 border-amber-200"
                    : isUpgrade
                    ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                    : isTrial
                    ? "bg-blue-50 text-blue-700 border-blue-200"
                    : "bg-emerald-50 text-[#008069] border-emerald-200";

                  const badgeStyle = isCancel
                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                    : isDowngrade
                    ? "bg-amber-50 text-amber-700 border border-amber-200"
                    : isUpgrade
                    ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                    : isTrial
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : "bg-emerald-50 text-[#008069] border border-emerald-200";

                  return (
                    <div key={act.id} className="p-4 sm:p-5 hover:bg-slate-50/60 transition-colors flex items-start gap-4">
                      <div className={`w-9 h-9 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${iconContainerStyle}`}>
                        {isCancel ? (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        ) : isDowngrade ? (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 14l-7 7m0 0l-7-7m7 7V3" />
                          </svg>
                        ) : isUpgrade ? (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 10l7-7m0 0l7 7m-7-7v18" />
                          </svg>
                        ) : isInvoice ? (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                        ) : (
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                          </svg>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-4">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h4 className="font-semibold text-xs sm:text-sm text-slate-800">
                              {act.title}
                            </h4>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${badgeStyle}`}>
                              {act.status}
                            </span>
                          </div>
                          <time className="text-[11px] text-slate-400 font-medium shrink-0">
                            {new Date(act.createdAt).toLocaleString(undefined, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </time>
                        </div>

                        {act.description && (
                          <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                            {act.description}
                          </p>
                        )}

                        <div className="flex items-center gap-3 mt-2 text-[11px] text-slate-500">
                          {act.amount !== null && act.amount !== undefined && (
                            <span className="inline-flex items-center gap-1 font-semibold text-[#008069] bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                              Paid Amount: ₹{parseFloat(act.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })} {act.currency || "INR"}
                            </span>
                          )}
                          <span className="capitalize text-slate-400">
                            Action: {act.activityType.replace(/_/g, " ")}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Invoices Ledger Table & Paid Amount History */}
          <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-base font-bold text-slate-800">Invoice History & Paid Amount History</h3>
                  <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-[#008069] border border-emerald-200">
                    {invoices.filter((inv) => inv.status === "paid").length} Payments Paid
                  </span>
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Official tax invoices, paid transaction receipts, and lifetime settlement history
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200">
                  Total Paid: <span className="text-[#008069] font-bold">₹{invoices
                    .filter((inv) => inv.status === "paid")
                    .reduce((sum, inv) => sum + parseFloat(inv.amountPaid || inv.amountDue || "0"), 0)
                    .toLocaleString("en-IN", { minimumFractionDigits: 2 })}</span>
                </span>
              </div>
            </div>

            {/* Paid Summary Stats Banner */}
            {invoices.length > 0 && (
              <div className="bg-slate-50/70 border-b border-slate-100 px-5 py-3 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    Total Invoices Paid
                  </span>
                  <p className="font-semibold text-slate-800 mt-0.5">
                    {invoices.filter((inv) => inv.status === "paid").length} of {invoices.length} Paid
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    Total Amount Settled
                  </span>
                  <p className="font-semibold text-[#008069] mt-0.5">
                    ₹{invoices
                      .filter((inv) => inv.status === "paid")
                      .reduce((sum, inv) => sum + parseFloat(inv.amountPaid || inv.amountDue || "0"), 0)
                      .toLocaleString("en-IN", { minimumFractionDigits: 2 })} INR
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
                    Latest Paid Payment
                  </span>
                  <p className="font-semibold text-slate-700 mt-0.5">
                    {invoices.find((i) => i.status === "paid")
                      ? `₹${parseFloat(invoices.find((i) => i.status === "paid")?.amountPaid || "0").toLocaleString("en-IN", { minimumFractionDigits: 2 })} on ${new Date(invoices.find((i) => i.status === "paid")?.paidAt || invoices.find((i) => i.status === "paid")?.createdAt || "").toLocaleDateString()}`
                      : "No paid transactions yet"}
                  </p>
                </div>
              </div>
            )}

            {invoices.length === 0 ? (
              <div className="p-12 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <p className="font-semibold text-xs text-slate-700">No invoices generated yet</p>
                <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                  Invoices and PDF receipts are automatically generated at each billing renewal cycle.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50/80 border-b border-slate-100 text-slate-500 font-semibold text-[11px] uppercase tracking-wider">
                    <tr>
                      <th className="py-3 px-4">Billing Date</th>
                      <th className="py-3 px-4">Invoice ID</th>
                      <th className="py-3 px-4">Paid Amount</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Receipt</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-50/50 transition-colors">
                        <td className="py-3.5 px-4 font-medium text-slate-700">
                          <div>
                            {new Date(inv.createdAt).toLocaleDateString(undefined, {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                            })}
                          </div>
                          {inv.paidAt && (
                            <div className="text-[10px] text-emerald-700 font-normal">
                              Paid {new Date(inv.paidAt).toLocaleDateString(undefined, {
                                month: "short",
                                day: "numeric",
                              })}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-600 text-[11px]">
                          {inv.providerInvoiceId}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-slate-800">
                          <div>
                            ₹{parseFloat(inv.amountPaid || inv.amountDue).toLocaleString("en-IN", { minimumFractionDigits: 2 })}
                          </div>
                          <span className="block text-[10px] text-slate-400 font-normal">
                            {inv.status === "paid" ? "Paid in full" : `Due: ₹${parseFloat(inv.amountDue).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            inv.status === "paid"
                              ? "bg-emerald-50 text-[#008069] border border-emerald-200"
                              : "bg-amber-50 text-amber-700 border border-amber-200"
                          }`}>
                            {inv.status === "paid" && (
                              <svg className="w-2.5 h-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                            {inv.status === "paid" ? "Paid" : inv.status}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <div className="inline-flex items-center gap-2.5 justify-end">
                            <button
                              type="button"
                              onClick={() => setViewingInvoice(inv)}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold bg-emerald-50 text-[#008069] hover:bg-emerald-100 transition cursor-pointer border border-emerald-200"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                              </svg>
                              <span>View Invoice</span>
                            </button>

                            {inv.invoicePdfUrl || inv.hostedInvoiceUrl ? (
                              <a
                                href={inv.invoicePdfUrl || inv.hostedInvoiceUrl || "#"}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-800 hover:underline cursor-pointer"
                              >
                                <span>Download PDF</span>
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                                </svg>
                              </a>
                            ) : null}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* 1. HERO: CURRENT ACTIVE PLAN & USAGE METRICS (CLEAN LIGHT DESIGN) */}
          <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs p-6 sm:p-7">
            {!activePlan ? (
              <div className="text-center py-8 space-y-4">
                <div className="w-14 h-14 rounded-full bg-amber-50 border border-amber-200 text-amber-700 mx-auto flex items-center justify-center">
                  <svg className="w-7 h-7" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                  </svg>
                </div>
                <div className="space-y-1">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300">
                    <span className="w-2 h-2 rounded-full bg-amber-600" />
                    No Active Subscription Plan
                  </span>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-800">No Plan Assigned to Your Account</h2>
                </div>
                <p className="text-xs sm:text-sm text-slate-600 max-w-lg mx-auto leading-relaxed">
                  You currently have no active subscription tier assigned. WhatsApp Cloud API broadcast campaigns, team agent seats, and messaging limits are unavailable until you subscribe to a plan.
                </p>
                {availablePlans.length > 0 ? (
                  <div className="pt-2">
                    <a
                      href="#available-plans"
                      className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold bg-[#008069] text-white hover:bg-[#00725c] transition shadow-xs cursor-pointer"
                    >
                      <span>Choose a Subscription Plan</span>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                      </svg>
                    </a>
                  </div>
                ) : (
                  <div className="pt-2">
                    <span className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
                      No plans available in database to subscribe
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-slate-100">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      {isTrialEnded ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-300">
                          <span className="w-2 h-2 rounded-full bg-rose-600" />
                          Free Trial Expired • Action Required
                        </span>
                      ) : isPlanOver ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-300">
                          <span className="w-2 h-2 rounded-full bg-rose-600" />
                          Soft Suspension • Plan Expired
                        </span>
                      ) : isTrialActive ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-300">
                          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                          Free Trial: {trialDaysRemaining} Day{trialDaysRemaining === 1 ? "" : "s"} Remaining
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider bg-emerald-50 text-[#008069] border border-emerald-200">
                          <span className="w-2 h-2 rounded-full bg-[#008069]" />
                          Active Subscription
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
      </>
    )}
  </div>

      {/* 4. ALL AVAILABLE TIERS MATRIX */}
      <div id="available-plans" className="space-y-6">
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

        {availablePlans.length === 0 ? (
          <div className="rounded-xl bg-white border border-rose-200 p-8 text-center max-w-lg mx-auto shadow-xs">
            <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 mx-auto flex items-center justify-center mb-3">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 className="text-base font-bold text-slate-800">No Plans Available in Database</h3>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              There are currently no active subscription plans configured in the database. Please contact platform administration to create subscription tiers.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {availablePlans.map((plan) => {
            const isCurrent = activePlan ? plan.id === activePlan.id : false;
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
                    isTrialExpired && parseFloat(plan.price) > 0 ? (
                      <button
                        type="button"
                        onClick={() => handleOpenSwitchModal(plan)}
                        className="w-full py-2.5 px-3 rounded-lg bg-[#008069] hover:bg-[#00725c] text-white text-xs font-bold text-center transition cursor-pointer shadow-md shadow-emerald-700/20 inline-flex items-center justify-center gap-1.5"
                      >
                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>Pay & Renew Subscription</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled
                        className="w-full py-2 px-3 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-bold text-center cursor-default"
                      >
                        Current Plan
                      </button>
                    )
                  ) : plan.id === subscription?.scheduledPlanId ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 px-3 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold text-center cursor-default"
                    >
                      Downgrade Scheduled
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isTrialExpired && parseFloat(plan.price) === 0}
                      onClick={() => handleOpenSwitchModal(plan)}
                      className={`w-full py-2 px-3 rounded-lg text-xs font-bold transition shadow-xs ${
                        isTrialExpired && parseFloat(plan.price) === 0
                          ? "bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed"
                          : "bg-[#008069] hover:bg-[#00725c] text-white cursor-pointer"
                      }`}
                    >
                      {isTrialExpired && parseFloat(plan.price) === 0
                        ? "Trial Already Used"
                        : isTrialExpired
                        ? "Subscribe & Activate"
                        : subscription?.providerSubscriptionId
                        ? parseFloat(plan.price) > (activePlan ? parseFloat(activePlan.price) : 0)
                          ? "Upgrade Plan"
                          : "Schedule Downgrade"
                        : parseFloat(plan.price) > 0
                        ? `Start ${plan.trialDays || 7}-Day Free Trial`
                        : `Switch to ${plan.name}`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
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
        </>
      )}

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
                  <p className="font-bold text-slate-700 mt-0.5">{activePlan ? activePlan.name : "No Plan"}</p>
                  <p className="font-mono text-slate-500 text-[11px]">
                    {activePlan ? (parseFloat(activePlan.price) === 0 ? "Free" : `₹${activePlan.price} / ${activePlan.billingCycle}`) : "None"}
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

              {/* Trial Notification in Modal */}
              {parseFloat(selectedPlanForSwitch.price) > 0 && (
                <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-[#008069] shrink-0" />
                  <span>Includes a <strong>7-Day Free Trial</strong>. An upfront ₹2 refundable mandate verification is collected via Razorpay to schedule Day 7 auto-billing.</span>
                </div>
              )}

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
                      <span>Opening Checkout...</span>
                    </>
                  ) : (
                    <span>{parseFloat(selectedPlanForSwitch.price) > 0 ? "Start 7-Day Free Trial" : "Confirm & Activate Plan"}</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CUSTOM RAZORPAY CHECKOUT MODAL (For new trials and activations) */}
      <CustomCheckoutModal
        isOpen={isCustomCheckoutOpen}
        plan={checkoutTargetPlan}
        activePlan={activePlan}
        onClose={() => {
          setIsCustomCheckoutOpen(false);
          setCheckoutTargetPlan(null);
        }}
        onSuccess={(activatedPlan, message) => {
          setActivePlan(activatedPlan);
          setSubscription((prev) =>
            prev
              ? {
                  ...prev,
                  planId: activatedPlan.id,
                  status: "active",
                  trialEndsAt: null,
                }
              : null
          );
          showToast(message || `Activated "${activatedPlan.name}" successfully!`);
          setTimeout(() => {
            window.location.reload();
          }, 800);
        }}
      />

      {/* 7. CANCEL SUBSCRIPTION CONFIRMATION MODAL */}
      {isCancelModalOpen && (
        <div className="fixed inset-0 z-50 bg-emerald-950/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md animate-in fade-in zoom-in-95 duration-150 overflow-hidden">
            <div className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <div className="space-y-0.5">
                  <h3 className="text-base font-bold text-slate-800">
                    Cancel Subscription?
                  </h3>
                  <p className="text-xs text-slate-500">
                    Your plan will remain active until the end of the current billing cycle.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1.5">
                <p className="font-semibold text-amber-950">Important Notice:</p>
                <p>
                  You will continue to have full access to your plan quotas and messaging capabilities until{" "}
                  <strong>
                    {subscription?.currentPeriodEnd
                      ? new Date(subscription.currentPeriodEnd).toLocaleDateString()
                      : "the end of your current period"}
                  </strong>
                  .
                </p>
                <p className="text-[11px] text-amber-800">
                  After this date, your account will revert to the Starter tier, and auto-renewals will cease.
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsCancelModalOpen(false)}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer"
                >
                  Keep Subscription
                </button>
                <button
                  type="button"
                  onClick={handleCancelSubscription}
                  disabled={isCancellingSubscription}
                  className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition cursor-pointer shadow-xs disabled:opacity-50 inline-flex items-center gap-1.5"
                >
                  {isCancellingSubscription ? (
                    <>
                      <span className="w-3 h-3 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      <span>Cancelling...</span>
                    </>
                  ) : (
                    <span>Confirm Cancellation</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Detail Modal with Images & Print Styles */}
      {viewingInvoice && (
        <InvoiceModal
          isOpen={Boolean(viewingInvoice)}
          onClose={() => setViewingInvoice(null)}
          invoice={viewingInvoice}
          customer={{
            name: currentUser?.username || "Valued Customer",
            businessName: currentUser?.businessName || currentUser?.username || "WhatsApp Business Account",
            email: currentUser?.email,
          }}
          plan={activePlan}
          subscription={subscription}
        />
      )}
    </div>
  );
}
