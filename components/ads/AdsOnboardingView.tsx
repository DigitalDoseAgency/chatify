"use client";

import React, { useState } from "react";
import { Megaphone, ShieldCheck, CheckCircle2, X } from "./icons";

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
    <div className="py-4 px-4 max-w-2xl mx-auto animate-in fade-in duration-200">
      <div className="bg-white border border-slate-200/90 rounded-xl p-7 sm:p-10 text-center shadow-2xs">
        {/* Minimalist Icon */}
        <div className="w-12 h-12 rounded-xl bg-emerald-50 text-[#008069] flex items-center justify-center mx-auto mb-4 border border-emerald-100">
          <Megaphone className="w-5 h-5" />
        </div>

        {/* Clean Header */}
        <h2 className="text-lg sm:text-xl font-bold text-slate-800 tracking-tight">
          Connect Meta Ad Account
        </h2>
        <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1.5 leading-relaxed">
          Run Click-to-WhatsApp ads on Facebook and Instagram to bring leads
          directly into your WhatsApp chat.
        </p>

        {/* Simple Minimalist List (No Cards) */}
        <div className="py-5 space-y-2 max-w-xs mx-auto text-left text-xs text-slate-600">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#008069] shrink-0" />
            <span>Direct WhatsApp chats from ads</span>
          </div>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#008069] shrink-0" />
            <span>72-hour zero-fee messaging window</span>
          </div>
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-[#008069] shrink-0" />
            <span>Live campaign tracking & budget control</span>
          </div>
        </div>

        {/* Clean Primary Action */}
        <div className="pt-2 space-y-3">
          <button
            type="button"
            onClick={handleConnect}
            disabled={isLoading}
            className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-[#008069] hover:bg-[#006a57] text-white font-semibold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
          >
            {isLoading ? (
              <span>Connecting...</span>
            ) : (
              <>
                <svg
                  className="w-3.5 h-3.5 fill-current"
                  viewBox="0 0 24 24"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
                <span>Connect Meta Ad Account</span>
              </>
            )}
          </button>

          <div className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-[#008069] shrink-0" />
            <span>Advertising scopes only. Chat messages stay private.</span>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowPermissionsModal(true)}
              className="text-[11px] text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
            >
              Permissions info &rarr;
            </button>
          </div>
        </div>
      </div>

      {/* Permissions Modal */}
      {showPermissionsModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/40 backdrop-blur-xs transition-opacity"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-xl max-w-sm w-full p-5 shadow-xl border border-slate-200 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                Required Permissions
              </h3>
              <button
                type="button"
                onClick={() => setShowPermissionsModal(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600 text-left">
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                <span className="font-semibold text-slate-800 block text-[11px]">
                  Ads Management
                </span>
                <span className="text-[11px] text-slate-500">
                  Create and sync Click-to-WhatsApp campaigns.
                </span>
              </div>
              <div className="p-2.5 bg-slate-50 rounded-lg border border-slate-100">
                <span className="font-semibold text-slate-800 block text-[11px]">
                  Page Ad Linkage
                </span>
                <span className="text-[11px] text-slate-500">
                  Link your Facebook Page as the verified ad sponsor.
                </span>
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                type="button"
                onClick={() => setShowPermissionsModal(false)}
                className="px-3.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
