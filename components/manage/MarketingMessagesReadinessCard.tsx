"use client";

import React, { useState } from "react";

export interface MarketingMessagesReadinessCardProps {
  wabaId?: string;
  phoneNumberId?: string;
}

export default function MarketingMessagesReadinessCard({
  wabaId,
  phoneNumberId,
}: MarketingMessagesReadinessCardProps) {
  const [isCopied, setIsCopied] = useState(false);

  const handleCopyWabaId = () => {
    if (!wabaId) return;
    navigator.clipboard.writeText(wabaId);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  return (
    <div
      data-testid="marketing-messages-readiness-card"
      className="rounded-2xl bg-white border border-slate-200/90 shadow-sm overflow-hidden"
    >
      {/* Top Banner with Gradient Accent */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 px-6 py-5 text-white">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white backdrop-blur-xs border border-white/30">
                Meta Sunset 2027 Migration
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-400/20 text-emerald-100 border border-emerald-400/30">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 animate-pulse" />
                MM API Dual-Routing Active
              </span>
            </div>
            <h3 className="text-lg font-bold text-white tracking-tight">
              Meta Marketing Messages API Readiness
            </h3>
            <p className="text-xs text-emerald-100/90 max-w-2xl leading-relaxed">
              Meta is sunsetting promotional template delivery on the standard WhatsApp Cloud API endpoint on October 13, 2027. Your portal automatically dispatches marketing campaigns via Meta's dedicated Marketing Messages API for enhanced delivery and pacing.
            </p>
          </div>

          <a
            href="https://developers.facebook.com/docs/whatsapp/marketing-messages"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-white text-emerald-800 hover:bg-emerald-50 transition shadow-sm shrink-0"
          >
            <span>Meta Docs</span>
            <svg
              className="w-3.5 h-3.5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
              />
            </svg>
          </a>
        </div>
      </div>

      {/* Grid of Key Migration Pillars */}
      <div className="p-6 space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Pillar 1: Terms Acceptance */}
          <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <span className="flex h-5 w-5 rounded-full bg-emerald-100 text-emerald-700 items-center justify-center text-[11px] font-bold">
                  1
                </span>
                Accept MM API Terms
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                Action in Meta Dashboard
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              In your Meta App Dashboard, navigate to{" "}
              <strong className="text-slate-700 font-medium">WhatsApp &gt; Quickstart</strong> and click &ldquo;Get Started&rdquo; on the Marketing Messages card to accept the integration terms.
            </p>
          </div>

          {/* Pillar 2: Dynamic Endpoint Routing */}
          <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <span className="flex h-5 w-5 rounded-full bg-emerald-100 text-emerald-700 items-center justify-center text-[11px] font-bold">
                  2
                </span>
                Dual-Routing Engine
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Automated
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              Marketing templates automatically route to <code className="text-slate-800 bg-slate-200/60 px-1 py-0.5 rounded text-[11px]">/marketing_messages</code>. Utility, OTP auth, and 24h chats safely remain on standard <code className="text-slate-800 bg-slate-200/60 px-1 py-0.5 rounded text-[11px]">/messages</code>.
            </p>
          </div>

          {/* Pillar 3: 10-Min Ad-Sync Propagation */}
          <div className="p-4 rounded-xl border border-slate-200/80 bg-slate-50/50 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                <span className="flex h-5 w-5 rounded-full bg-emerald-100 text-emerald-700 items-center justify-center text-[11px] font-bold">
                  3
                </span>
                Ad-Sync Cooldown
              </span>
              <span className="text-[10px] uppercase font-bold tracking-wider text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                10-Min Safe Window
              </span>
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              When approving or updating marketing templates, allow up to 10 minutes for Meta&apos;s ad cluster synchronization before initiating large broadcast queues to avoid Error 100.
            </p>
          </div>
        </div>

        {/* Live Technical Details & IDs */}
        <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-0.5">
            <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
              Connected WhatsApp Business Account (WABA)
            </h4>
            <p className="text-xs text-slate-500">
              Both standard Cloud API and Marketing Messages API operate concurrently on your verified phone number.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {wabaId && (
              <div className="flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                <span className="text-xs text-slate-500 font-medium">WABA:</span>
                <span className="text-xs font-mono font-bold text-slate-800">{wabaId}</span>
                <button
                  type="button"
                  onClick={handleCopyWabaId}
                  className="ml-1 text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold cursor-pointer"
                >
                  {isCopied ? "Copied!" : "Copy"}
                </button>
              </div>
            )}
            {phoneNumberId && (
              <div className="hidden md:flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-lg border border-slate-200">
                <span className="text-xs text-slate-500 font-medium">Phone ID:</span>
                <span className="text-xs font-mono font-bold text-slate-800">{phoneNumberId}</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
