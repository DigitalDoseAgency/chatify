"use client";

import React, { useState } from "react";
import { Megaphone, MessageCircle, CreditCard, Target, ShieldCheck, CheckCircle2 } from "./icons";

interface AdsOnboardingViewProps {
  onConnectClick?: () => void;
  isLoading?: boolean;
}

export default function AdsOnboardingView({
  onConnectClick,
  isLoading = false,
}: AdsOnboardingViewProps) {
  const [showPermissionsModal, setShowPermissionsModal] = useState(false);

  const handleConnect = () => {
    if (onConnectClick) {
      onConnectClick();
    } else {
      window.location.href = "/api/ads/auth/connect";
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Hero Card - Pure clean light design */}
      <div className="rounded-3xl bg-white border border-slate-200/90 p-7 sm:p-10 shadow-xs relative overflow-hidden bg-linear-to-b from-emerald-50/40 via-white to-white">
        <div className="relative z-10 max-w-2xl space-y-5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-xs font-semibold">
            <Megaphone className="w-3.5 h-3.5 text-emerald-600" />
            <span>Meta Marketing Integration</span>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 leading-tight">
              Launch Click to WhatsApp Ads on Facebook & Instagram
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Connect your Meta Ad Account to run targeted ads that start direct WhatsApp chats.
              Every conversation initiated from your ad includes Meta’s official 72-hour zero-fee messaging window.
            </p>
          </div>

          {/* Key Advantages Checklist */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>72-hour zero-fee messaging window</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Closed-loop Conversions API (CAPI) tracking</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Instant lead routing to live chat or flows</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-700">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>Simple 4-step campaign setup wizard</span>
            </div>
          </div>

          {/* Action Row */}
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3 pt-3">
            <button
              type="button"
              onClick={handleConnect}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs sm:text-sm shadow-md shadow-emerald-600/20 transition-all hover:scale-[1.01] active:scale-[0.99] cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <span>Connecting to Meta...</span>
              ) : (
                <>
                  <svg
                    className="w-4 h-4 fill-current"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  <span>Connect Meta Ad Account</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowPermissionsModal(true)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 transition-colors cursor-pointer py-2 px-3 rounded-xl hover:bg-slate-100"
            >
              Why separate permissions? &rarr;
            </button>
          </div>

          <div className="pt-2 text-[11px] text-slate-500 flex items-center gap-2">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>
              Dedicated advertising scopes only. Your WhatsApp conversations and contacts remain isolated.
            </span>
          </div>
        </div>
      </div>

      {/* Value Pillars Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: 72-Hour Free Window */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-2 hover:border-slate-300 transition-all">
          <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
            <MessageCircle className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            72-Hour Zero-Fee Messaging
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Meta waives all conversation service fees for 72 hours when a prospective customer clicks your ad. Chat freely without per-message charges during this window.
          </p>
        </div>

        {/* Card 2: Closed-Loop Attribution */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-2 hover:border-slate-300 transition-all">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
            <Target className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            Closed-Loop CAPI Tracking
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Automatically report qualified leads and conversions back to Meta via Conversions API to train ad delivery algorithms for higher-intent buyers.
          </p>
        </div>

        {/* Card 3: Streamlined Ad Wizard */}
        <div className="rounded-2xl bg-white border border-slate-200/80 p-5 shadow-xs space-y-2 hover:border-slate-300 transition-all">
          <div className="w-10 h-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
            <CreditCard className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-slate-900">
            Simple 4-Step Builder
          </h3>
          <p className="text-xs text-slate-600 leading-relaxed">
            Configure daily budgets, audience targeting, ad creatives, and interactive WhatsApp welcome greetings without getting lost in Ads Manager.
          </p>
        </div>
      </div>

      {/* Permissions Transparency Modal */}
      {showPermissionsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/35 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-xl border border-slate-200 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Why Separate Meta Permissions?
              </h3>
              <button
                type="button"
                onClick={() => setShowPermissionsModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-600 leading-relaxed">
              <p>
                Meta organizes permissions into separate scopes for security and compliance:
              </p>
              <ul className="list-disc pl-5 space-y-1.5">
                <li>
                  <strong className="text-slate-900">ads_management:</strong> Needed to create Click to WhatsApp ad campaigns, ad sets, and creatives in your connected ad account.
                </li>
                <li>
                  <strong className="text-slate-900">pages_manage_ads:</strong> Needed to link your Facebook Page as the verified ad sponsor identity.
                </li>
                <li>
                  <strong className="text-slate-900">leads_retrieval:</strong> Needed to attribute incoming customer chats back to specific ad campaigns.
                </li>
              </ul>
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200/80 text-emerald-900 text-[11px]">
                <strong className="font-semibold block mb-0.5">Privacy First</strong>
                Your WhatsApp messaging credentials and customer address book remain completely separate from ad campaign data.
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPermissionsModal(false)}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-500 cursor-pointer transition-colors"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
