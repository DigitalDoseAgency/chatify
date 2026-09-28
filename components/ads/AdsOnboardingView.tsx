"use client";

import React, { useState } from "react";
import { Sparkles, Activity, MessageCircle, DollarSign, Target } from "./icons";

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
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl bg-linear-to-br from-slate-900 via-slate-800 to-indigo-950 p-8 sm:p-12 text-white shadow-xl border border-slate-700/40">
        <div className="absolute -right-20 -top-20 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
        <div className="absolute -left-20 -bottom-20 w-80 h-80 rounded-full bg-indigo-500/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-2xl space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/30 text-emerald-400 text-xs font-semibold backdrop-blur-xs">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Dedicated Meta Marketing Integration</span>
          </div>

          <div className="space-y-3">
            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
              Grow Your Business with{" "}
              <span className="text-transparent bg-clip-text bg-linear-to-r from-emerald-400 to-teal-300">
                Click to WhatsApp Ads
              </span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 leading-relaxed font-normal">
              Connect your Meta Ad Account to launch high-converting ads across Facebook and Instagram.
              Enjoy 72 hours of zero messaging fees on all ad-initiated conversations.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3.5 pt-2">
            <button
              type="button"
              onClick={handleConnect}
              disabled={isLoading}
              className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm shadow-lg shadow-emerald-500/25 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <span>Connecting...</span>
              ) : (
                <>
                  <svg
                    className="w-4 h-4 fill-current"
                    viewBox="0 0 24 24"
                    xmlns="http://www.w3.org/2000/svg"
                  >
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                  <span>Connect Meta Ads Account</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowPermissionsModal(true)}
              className="text-xs font-semibold text-slate-400 hover:text-white transition-colors cursor-pointer py-2 px-3 rounded-xl hover:bg-white/5"
            >
              Why separate permissions? &rarr;
            </button>
          </div>

          <div className="pt-2 text-[11px] text-slate-400 flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span>
              Requests strictly advertising scopes. WhatsApp live chat & contacts remain separate.
            </span>
          </div>
        </div>
      </div>

      {/* Value Pillars Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* Card 1: 72-Hour Free Window */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-xs space-y-3 hover:border-slate-300 transition-all">
          <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-100">
            <MessageCircle className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            72-Hour Free Messaging
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Meta provides a 72-hour zero-fee conversation window whenever a prospective customer taps your Click to WhatsApp ad. Chat freely without per-message charges.
          </p>
        </div>

        {/* Card 2: Closed-Loop Attribution */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-xs space-y-3 hover:border-slate-300 transition-all">
          <div className="w-11 h-11 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center border border-indigo-100">
            <Target className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            Closed-Loop CAPI Tracking
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Automatically report qualified leads and purchases back to Meta via Conversions API to train Meta’s ad algorithms for higher-intent buyers.
          </p>
        </div>

        {/* Card 3: Streamlined Ad Wizard */}
        <div className="rounded-3xl bg-white border border-slate-200/80 p-6 shadow-xs space-y-3 hover:border-slate-300 transition-all">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center border border-amber-100">
            <DollarSign className="w-5 h-5" />
          </div>
          <h3 className="text-base font-bold text-slate-900">
            Simple 4-Step Ad Builder
          </h3>
          <p className="text-xs text-slate-500 leading-relaxed">
            Configure budgets, targeting demographics, image creatives, and interactive WhatsApp welcome greetings without touching complex Ads Manager settings.
          </p>
        </div>
      </div>

      {/* Permissions Transparency Modal */}
      {showPermissionsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Why Separate Meta Permissions?
              </h3>
              <button
                type="button"
                onClick={() => setShowPermissionsModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1.5 rounded-xl hover:bg-slate-100"
              >
                ✕
              </button>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              Meta separates WhatsApp Business API from Facebook & Instagram advertising:
            </p>

            <div className="space-y-2.5 text-xs text-slate-600">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                <span className="font-bold text-slate-900 block">
                  ads_management & ads_read
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Enables creating and pausing Click to WhatsApp campaigns and syncing real-time spend analytics.
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/60 space-y-1">
                <span className="font-bold text-slate-900 block">
                  pages_manage_ads & pages_read_engagement
                </span>
                <span className="text-[11px] text-slate-500 block">
                  Allows linking your Facebook Page identity to your ad creatives so ads show under your brand name.
                </span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
              Your WhatsApp Business Account (WABA), messages, and contact directories remain strictly isolated.
            </p>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPermissionsModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-slate-800"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
