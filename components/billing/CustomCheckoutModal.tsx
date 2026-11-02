"use client";

import React, { useState } from "react";
import { type Plan } from "@/lib/db/schema/plans";
import { buildRazorpayCheckoutOptions } from "@/lib/billing/razorpay-client";

export interface CustomCheckoutModalProps {
  isOpen: boolean;
  plan: Plan | null;
  activePlan: Plan | null;
  onClose: () => void;
  onSuccess: (plan: Plan, message?: string) => void;
}

export function CustomCheckoutModal({
  isOpen,
  plan,
  activePlan,
  onClose,
  onSuccess,
}: CustomCheckoutModalProps) {
  const [isInitializing, setIsInitializing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorTitle, setErrorTitle] = useState<string>("Subscription Setup Failed");
  const [isSuccess, setIsSuccess] = useState(false);

  if (!isOpen || !plan) return null;

  const isFreePlan = parseFloat(plan.price) === 0;
  const trialDays = plan.isTrialEnabled ? (plan.trialDays || 7) : 0;
  const numericPrice = parseFloat(plan.price);
  const formattedPrice = isFreePlan
    ? "Free"
    : `₹${numericPrice.toLocaleString("en-IN")}`;

  const loadRazorpayScript = (): Promise<boolean> => {
    return new Promise((resolve) => {
      if (typeof window === "undefined") return resolve(false);
      if ((window as any).Razorpay) return resolve(true);

      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const handleProceed = async () => {
    setIsInitializing(true);
    setErrorMessage(null);
    setErrorTitle("Subscription Setup Failed");

    try {
      // 1. Request checkout session from backend
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId: plan.id }),
      });

      const session = await res.json();
      if (!res.ok || !session.success) {
        setErrorTitle("Gateway Configuration Error");
        throw new Error(session.error || "Failed to initialize subscription checkout.");
      }

      // If free tier, immediately activate
      if (session.isFree) {
        setIsSuccess(true);
        setTimeout(() => {
          onSuccess(plan, session.message || `Switched to "${plan.name}" successfully!`);
          onClose();
        }, 1200);
        return;
      }

      // 2. Load Razorpay Checkout SDK
      const scriptReady = await loadRazorpayScript();
      if (!scriptReady) {
        setErrorTitle("Connection Failed");
        throw new Error("Unable to connect to payment gateway. Please check your network connection.");
      }

      // 3. Configure custom Razorpay Checkout with emerald theming, dismiss guards and curated blocks
      const options = buildRazorpayCheckoutOptions({
        keyId: session.keyId,
        subscriptionId: session.subscriptionId,
        planName: plan.name,
        trialDays: session.plan?.trialDays || trialDays,
        user: session.user,
        logoUrl: "/logo.png",
        onDismiss: () => {
          setIsInitializing(false);
        },
        handler: async (response: any) => {
          try {
            const verifyRes = await fetch("/api/billing/verify-mandate", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySubscriptionId: response.razorpay_subscription_id,
                razorpaySignature: response.razorpay_signature,
                planId: plan.id,
              }),
            });

            const verifyJson = await verifyRes.json();
            if (!verifyRes.ok || !verifyJson.success) {
              setErrorTitle("Mandate Verification Failed");
              throw new Error(verifyJson.error || "Mandate verification failed.");
            }

            setIsSuccess(true);
            setTimeout(() => {
              onSuccess(plan, verifyJson.message || `${trialDays > 0 ? "7-Day Free Trial" : plan.name} activated successfully!`);
              onClose();
            }, 1200);
          } catch (vErr: any) {
            setErrorTitle("Mandate Verification Failed");
            setErrorMessage(vErr.message || "Failed to complete mandate verification.");
            setIsInitializing(false);
          }
        },
      });

      const rzp = new (window as any).Razorpay(options);

      rzp.on("payment.failed", (resp: any) => {
        setErrorTitle("Payment Authorization Declined");
        setErrorMessage(resp.error?.description || "Payment mandate authorization was declined by your bank.");
        setIsInitializing(false);
      });

      // Launch the tailored checkout modal
      rzp.open();
    } catch (err: any) {
      setErrorMessage(err.message || "Could not complete plan activation.");
      setIsInitializing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="relative w-full max-w-lg bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden text-slate-800">
        {/* Header with WhatsApp Emerald Gradient */}
        <div className="p-6 bg-gradient-to-r from-[#008069] to-[#006a56] text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <span className="p-2 rounded-xl bg-white/15 text-white">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 10V3L4 14h7v7l9-11h-7z" />
                </svg>
              </span>
              <div>
                <h3 className="text-lg font-bold">Review & Activate {plan.name}</h3>
                <p className="text-xs text-emerald-100">Official WhatsApp Business Platform Subscription</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              disabled={isInitializing}
              className="p-1 rounded-lg text-white/80 hover:text-white hover:bg-white/15 transition cursor-pointer disabled:opacity-50"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {/* Success Banner */}
          {isSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 flex items-center gap-3 animate-in zoom-in-95">
              <span className="w-8 h-8 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-bold text-emerald-950">Activation Successful!</p>
                <p className="text-xs text-emerald-800">Your workspace has been upgraded to {plan.name}.</p>
              </div>
            </div>
          )}

          {/* Pricing & Trial Summary Box */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Subscription Rate</span>
                <div className="text-2xl font-black text-slate-900 mt-0.5">
                  {formattedPrice}
                  {!isFreePlan && (
                    <span className="text-xs font-normal text-slate-500">
                      /{plan.billingCycle === "yearly" ? "year" : "month"}
                    </span>
                  )}
                </div>
              </div>
              {!isFreePlan && trialDays > 0 ? (
                <div className="text-right">
                  <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-[#008069] border border-emerald-200">
                    Due Today: ₹2.00
                  </span>
                  <p className="text-[10px] text-slate-500 mt-1">Refundable Mandate Verification</p>
                </div>
              ) : (
                <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold bg-slate-200 text-slate-700">
                  {isFreePlan ? "100% Free Forever" : "Immediate Billing"}
                </span>
              )}
            </div>

            {/* Trial Terms Banner */}
            {!isFreePlan && trialDays > 0 && (
              <div className="mt-3 pt-3 border-t border-slate-200 text-xs text-emerald-900 flex items-start gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#008069] shrink-0 mt-1.5" />
                <span>
                  Includes an unrestricted <strong>{trialDays}-Day Free Trial</strong>. Auto-billing of {formattedPrice} begins on Day {trialDays}. Cancel anytime from settings before trial ends with zero platform charge.
                </span>
              </div>
            )}
          </div>

          {/* Included Capacity Limits */}
          <div className="space-y-2">
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
              Included Plan Entitlements
            </h4>
            <div className="grid grid-cols-2 gap-2.5 text-xs text-slate-700">
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center gap-2">
                <svg className="w-4 h-4 text-[#008069] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <span><strong>{plan.maxTeamMembers}</strong> Team Agents</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center gap-2">
                <svg className="w-4 h-4 text-[#008069] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                </svg>
                <span><strong>{plan.maxWhatsappNumbers}</strong> WhatsApp Number{plan.maxWhatsappNumbers > 1 ? "s" : ""}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center gap-2">
                <svg className="w-4 h-4 text-[#008069] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
                <span><strong>{plan.maxContacts.toLocaleString()}</strong> Contacts</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 flex items-center gap-2">
                <svg className="w-4 h-4 text-[#008069] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
                </svg>
                <span><strong>{plan.maxCampaigns}</strong> Broadcast Campaigns</span>
              </div>
            </div>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2 animate-in fade-in">
              <svg className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <div>
                <p className="font-semibold text-rose-900">{errorTitle}</p>
                <p className="mt-0.5 text-rose-700">{errorMessage}</p>
              </div>
            </div>
          )}

          {/* Compliance & Security Footer */}
          <div className="flex items-center gap-2 text-[11px] text-slate-500 pt-2 border-t border-slate-100">
            <svg className="w-4 h-4 text-[#008069] shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
            </svg>
            <span>256-Bit Encrypted Mandate. Regulated under RBI e-Mandate Framework.</span>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isInitializing}
              className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleProceed}
              disabled={isInitializing || isSuccess}
              className="px-5 py-2.5 rounded-xl bg-[#008069] hover:bg-[#00725c] active:scale-[0.99] text-white text-xs font-bold transition cursor-pointer shadow-md shadow-[#008069]/20 disabled:opacity-50 inline-flex items-center gap-2"
            >
              {isInitializing ? (
                <>
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  <span>Connecting Secure Gateway...</span>
                </>
              ) : isSuccess ? (
                <span>Activated!</span>
              ) : (
                <span>
                  {isFreePlan
                    ? "Activate Free Tier"
                    : trialDays > 0
                    ? "Authorize Mandate & Start Trial"
                    : "Proceed to Payment"}
                </span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
