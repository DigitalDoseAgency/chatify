"use client";

import React, { useTransition } from "react";
import Link from "next/link";
import { type BusinessCredential } from "@/lib/db/schema";
import { type WhatsAppPhoneDetailsData } from "@/lib/meta/profile";
import { disconnectWhatsAppAction } from "@/lib/meta/actions";
import { formatMessagingTier } from "@/lib/meta/constants";
import ConnectWhatsAppButton from "@/components/whatsapp/ConnectWhatsAppButton";

export interface WhatsAppAccountCardProps {
  credential?: BusinessCredential | null;
  phoneDetails?: WhatsAppPhoneDetailsData | null;
  isTokenExpired?: boolean;
  hasActivePlan?: boolean;
}

export default function WhatsAppAccountCard({
  credential,
  phoneDetails,
  isTokenExpired = false,
  hasActivePlan = true,
}: WhatsAppAccountCardProps) {
  const [isDisconnecting, startDisconnectTransition] = useTransition();

  const isPreviouslyConnected = Boolean(
    credential?.wabaId && credential?.phoneNumberId
  );
  const isConnected = Boolean(
    isPreviouslyConnected &&
      credential?.accessToken &&
      credential?.status !== "disconnected" &&
      !isTokenExpired
  );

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

  // 1. Disconnected State: No WhatsApp connection established
  if (!isConnected) {
    return (
      <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] space-y-5 animate-in fade-in duration-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-xl bg-slate-100 flex items-center justify-center shrink-0">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4 text-slate-600"
              >
                <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900 leading-none">
                WhatsApp Business Account
              </h3>
              <p className="text-xs text-slate-400 mt-1">
                Meta Cloud API connection and verified business phone status
              </p>
            </div>
          </div>

          {!hasActivePlan ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200 self-start sm:self-auto">
              <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
              <span>Not Connected &bull; Subscription Plan Required</span>
            </span>
          ) : isPreviouslyConnected ? (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 self-start sm:self-auto">
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
              <span>Disconnected &bull; Reconnection Available</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-50 text-slate-700 border border-slate-200 self-start sm:self-auto">
              <span className="w-2 h-2 rounded-full bg-slate-400 shrink-0" />
              <span>Not Connected</span>
            </span>
          )}
        </div>

        {!hasActivePlan ? (
          <div className="rounded-xl border border-rose-200/80 bg-rose-50/50 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <div className="flex items-center gap-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="w-4 h-4 text-rose-600 shrink-0"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z"
                    clipRule="evenodd"
                  />
                </svg>
                <h4 className="text-xs font-bold text-rose-900 uppercase tracking-wider">
                  Subscription Plan Required
                </h4>
              </div>
              <p className="text-xs text-rose-700 leading-relaxed">
                Can&apos;t access WhatsApp without any subscription plan. Subscribe to any of our plans to unlock WhatsApp Cloud API connection, broadcast campaigns, live chat automation, and verified business messaging.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Link
                href="/plans"
                className="px-4 py-2 rounded-xl bg-[#008069] hover:bg-[#00705c] text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <span>View Subscription Plans</span>
                <span className="font-bold leading-none">&rarr;</span>
              </Link>
              <button
                type="button"
                disabled
                className="px-3.5 py-2 rounded-xl bg-slate-100 text-slate-400 border border-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-not-allowed"
                title="A subscription plan is required before connecting WhatsApp"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 20 20"
                  fill="currentColor"
                  className="w-3.5 h-3.5 text-slate-400"
                >
                  <path
                    fillRule="evenodd"
                    d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z"
                    clipRule="evenodd"
                  />
                </svg>
                <span>Connect WhatsApp</span>
              </button>
            </div>
          </div>
        ) : isPreviouslyConnected ? (
          <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/40 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  WhatsApp Disconnected &bull; Reconnect Options
                </h4>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                Your WhatsApp Business Account (WABA: <span className="font-mono font-semibold">{credential?.wabaId}</span>
                {credential?.displayPhoneNumber ? ` &bull; Phone: ${credential.displayPhoneNumber}` : ""}) is saved.
                Reconnect via <strong>Facebook OAuth</strong> to grant updated permissions or choose a different account, or use <strong>Quick Restore</strong> to reactivate the saved token.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <ConnectWhatsAppButton
                variant="primary"
                hasActivePlan={true}
                forceOAuth={true}
                className="py-2.5 px-4 text-xs font-semibold"
              >
                <svg
                  className="w-4 h-4 fill-current shrink-0"
                  viewBox="0 0 24 24"
                >
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                </svg>
                <span>Connect via Facebook OAuth</span>
              </ConnectWhatsAppButton>

              <ConnectWhatsAppButton
                variant="secondary"
                hasActivePlan={true}
                previouslyConnected={true}
                className="py-2.5 px-3.5 text-xs font-semibold bg-white !text-slate-700 hover:!bg-slate-100 border border-slate-300"
              >
                <span>Quick Restore</span>
              </ConnectWhatsAppButton>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-amber-200/80 bg-amber-50/40 p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <h4 className="text-xs font-bold text-amber-900 uppercase tracking-wider">
                Ready to Connect
              </h4>
              <p className="text-xs text-amber-700 leading-relaxed">
                Your subscription is active! Link your Meta WhatsApp Business Account to start sending broadcast campaigns and receiving live customer chats.
              </p>
            </div>

            <div className="shrink-0">
              <ConnectWhatsAppButton variant="primary" hasActivePlan={true}>
                Connect with WhatsApp
              </ConnectWhatsAppButton>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 2. Connected State: Active Meta WhatsApp Account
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

      {/* 4 Information Boxes */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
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
      </div>
    </div>
  );
}
