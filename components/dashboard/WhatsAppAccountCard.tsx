"use client";

import React, { useTransition } from "react";
import { type BusinessCredential } from "@/lib/db/schema";
import { type WhatsAppPhoneDetailsData } from "@/lib/meta/profile";
import { disconnectWhatsAppAction } from "@/lib/meta/actions";
import { formatMessagingTier } from "@/lib/meta/constants";

export interface WhatsAppAccountCardProps {
  credential?: BusinessCredential | null;
  phoneDetails?: WhatsAppPhoneDetailsData | null;
  isTokenExpired?: boolean;
  catalogName?: string | null;
}

export default function WhatsAppAccountCard({
  credential,
  phoneDetails,
  catalogName,
}: WhatsAppAccountCardProps) {
  const [isDisconnecting, startDisconnectTransition] = useTransition();

  const handleDisconnect = () => {
    if (
      window.confirm(
        "Are you sure you want to disconnect your WhatsApp Business account?"
      )
    ) {
      startDisconnectTransition(async () => {
        await disconnectWhatsAppAction();
      });
    }
  };

  const wabaId = credential?.wabaId || "—";
  const phoneNumberId = credential?.phoneNumberId || "—";
  const rawTier =
    phoneDetails?.messagingLimitTier ||
    credential?.messageLimitByMeta;

  const tierInfo = formatMessagingTier(rawTier);

  const qualityRating = (
    phoneDetails?.qualityRating || "GREEN"
  ).toUpperCase();

  const qualityBadge = (() => {
    switch (qualityRating) {
      case "GREEN":
        return {
          bg: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
          text: "High Quality Rating",
        };
      case "YELLOW":
        return {
          bg: "bg-amber-50 text-amber-700 border-amber-200/60",
          text: "Medium Quality Rating",
        };
      case "RED":
        return {
          bg: "bg-red-50 text-red-700 border-red-200/60",
          text: "Low Quality Rating",
        };
      default:
        return {
          bg: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
          text: "High Quality Rating",
        };
    }
  })();

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="w-4 h-4 text-slate-700"
          >
            <rect width="16" height="20" x="4" y="2" rx="2" ry="2" />
            <path d="M9 22v-4h6v4" />
            <path d="M8 6h.01" />
            <path d="M16 6h.01" />
            <path d="M12 6h.01" />
            <path d="M12 10h.01" />
            <path d="M12 14h.01" />
            <path d="M16 10h.01" />
            <path d="M16 14h.01" />
            <path d="M8 10h.01" />
            <path d="M8 14h.01" />
          </svg>
          <div>
            <h3 className="text-sm font-bold text-slate-900 leading-none">
              WhatsApp Business Account Details &amp; Verification
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Connected Meta WABA, registered Phone ID, and Commerce configuration
            </p>
          </div>
        </div>

        {/* Disconnect Button */}
        <button
          type="button"
          onClick={handleDisconnect}
          disabled={isDisconnecting}
          className="border border-red-200/80 bg-red-50/40 hover:bg-red-50 text-red-600 rounded-xl px-3.5 py-1 text-xs font-medium cursor-pointer transition-colors self-start sm:self-auto disabled:opacity-60"
        >
          {isDisconnecting ? "Disconnecting..." : "Disconnect"}
        </button>
      </div>

      {/* 5 Information Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-1">
        {/* Box 1: WABA ID */}
        <div className="border border-slate-200/70 rounded-xl p-3 bg-slate-50/30">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
            WABA ID
          </span>
          <span className="text-xs font-bold text-slate-900 font-mono mt-1 block truncate">
            {wabaId}
          </span>
        </div>

        {/* Box 2: Phone Number ID */}
        <div className="border border-slate-200/70 rounded-xl p-3 bg-slate-50/30">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
            Phone Number ID
          </span>
          <span className="text-xs font-bold text-slate-900 font-mono mt-1 block truncate">
            {phoneNumberId}
          </span>
        </div>

        {/* Box 3: Meta Messaging Limit */}
        <div className="border border-slate-200/70 rounded-xl p-3 bg-slate-50/30">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
            Meta Daily Limit
          </span>
          <span className="text-xs font-bold text-slate-900 font-mono mt-1 block truncate">
            {tierInfo.display}
          </span>
          <span className="text-[10px] text-slate-500 font-medium block truncate mt-0.5">
            {tierInfo.badge}
          </span>
        </div>

        {/* Box 4: Account Health */}
        <div className="border border-slate-200/70 rounded-xl p-3 bg-slate-50/30">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
            Account Health
          </span>
          <div className="mt-1">
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${qualityBadge.bg}`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5 text-emerald-600 shrink-0"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                  clipRule="evenodd"
                />
              </svg>
              <span>{qualityBadge.text}</span>
            </span>
          </div>
        </div>

        {/* Box 5: Commerce Catalogue */}
        <div className="border border-slate-200/70 rounded-xl p-3 bg-slate-50/30">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
            Commerce Catalogue
          </span>
          <div className="mt-1">
            {catalogName ? (
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="w-2 h-2 rounded-full bg-emerald-500 shrink-0"></span>
                <span className="text-xs font-bold text-slate-900 truncate" title={catalogName}>
                  {catalogName}
                </span>
              </div>
            ) : (
              <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-amber-50 text-amber-700 border border-amber-200/60">
                No Catalogue
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
