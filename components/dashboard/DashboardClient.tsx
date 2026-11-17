"use client";

import React from "react";
import Link from "next/link";
import { type SessionUser } from "@/lib/auth";
import { type BusinessCredential } from "@/lib/db/schema";
import { type WhatsAppPhoneDetailsData } from "@/lib/meta/profile";
import { type UserDashboardData } from "@/lib/db/queries/dashboard";
import { formatMessagingTier } from "@/lib/meta/constants";
import DashboardMetricsCards from "./DashboardMetricsCards";
import DashboardEngagementChart from "./DashboardEngagementChart";
import PerformanceAnalyticsCard from "./PerformanceAnalyticsCard";
import RecentCampaignsTable from "./RecentCampaignsTable";
import QuickActionsCard from "./QuickActionsCard";
import WhatsAppAccountCard from "./WhatsAppAccountCard";

export interface DashboardClientProps {
  user: SessionUser;
  credential?: BusinessCredential | null;
  phoneDetails?: WhatsAppPhoneDetailsData | null;
  isTokenExpired?: boolean;
  dashboardData: UserDashboardData;
  hasActivePlan?: boolean;
}

export default function DashboardClient({
  user,
  credential,
  phoneDetails,
  isTokenExpired = false,
  dashboardData,
  hasActivePlan = true,
}: DashboardClientProps) {
  const isConnected = Boolean(
    credential &&
      credential.wabaId &&
      credential.phoneNumberId &&
      credential.accessToken &&
      credential.status !== "disconnected" &&
      !isTokenExpired
  );

  // Dynamically resolve tier from connected account's live Meta details or database credentials
  const rawTier =
    phoneDetails?.messagingLimitTier ||
    credential?.messageLimitByMeta;

  const tierInfo = formatMessagingTier(rawTier);

  return (
    <div className="space-y-6 pb-8 animate-in fade-in duration-200">
      {/* 1. Analytics Overview Top Header Card */}
      <div className="rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-slate-900">
              Analytics Overview
            </h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200/50">
              Business Workspace
            </span>
            {isConnected ? (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/70">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                WABA Active
              </span>
            ) : !hasActivePlan ? (
              <Link
                href="/plans"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 hover:bg-rose-100 hover:border-rose-300 transition-colors group cursor-pointer"
                title="Can't access WhatsApp features without an active subscription plan. Click to view plans."
              >
                <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />
                <span>Not Connected</span>
                <span className="text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.2 bg-rose-200/80 text-rose-800 rounded">
                  Plan Required
                </span>
              </Link>
            ) : (
              <Link
                href="/manage?tab=profile"
                className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200/70 hover:bg-amber-100 transition-colors"
                title="WhatsApp is disconnected. Click to connect."
              >
                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                <span>Not Connected</span>
              </Link>
            )}
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Real-time broadcast performance, delivery health, and Meta omnichannel insights for{" "}
            <strong className="text-slate-800 font-semibold">
              {user.username || "business"}
            </strong>
          </p>
        </div>

        {/* Right side: Meta Tier Limit & New Campaign CTA */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="border border-slate-200/80 rounded-xl px-3 py-1.5 bg-slate-50/50 flex items-center gap-2.5">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4 text-emerald-600 shrink-0"
            >
              <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
              <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
              <circle cx="12" cy="12" r="2" />
              <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
              <path d="M19.1 4.9C23 8.8 23 15.1 19.1 19" />
            </svg>
            <div className="flex flex-col">
              <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider leading-none">
                META DAILY TIER LIMIT
              </span>
              <span className="text-xs font-bold text-slate-900 font-mono leading-tight mt-0.5">
                {tierInfo.display}
              </span>
            </div>
            <span className="ml-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200/60">
              {tierInfo.badge}
            </span>
          </div>

          <Link
            href="/campaigns/new"
            className="px-4 py-2 rounded-xl bg-[#008069] hover:bg-[#00705c] text-white text-xs font-semibold shadow-xs transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <span className="text-sm font-bold leading-none">+</span>
            <span>New Campaign</span>
          </Link>
        </div>
      </div>

      {/* 2. Top 4 Metric KPI Cards (TOTAL CAMPAIGNS, MESSAGES SENT, DELIVERY RATE, READ RATE) */}
      <DashboardMetricsCards
        metrics={dashboardData.messageMetrics}
        campaignMetrics={dashboardData.campaignMetrics}
      />

      {/* 3. Middle 2-Column Section: Past 7 Days Engagements (left) + Performance Analytics (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 min-w-0">
          <DashboardEngagementChart data={dashboardData.past7Days} />
        </div>
        <div className="lg:col-span-5 min-w-0">
          <PerformanceAnalyticsCard
            messageMetrics={dashboardData.messageMetrics}
            campaignMetrics={dashboardData.campaignMetrics}
            messagingTier={rawTier}
          />
        </div>
      </div>

      {/* 4. Lower 2-Column Section: Recent Campaigns (left) + Quick Actions (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 min-w-0">
          <RecentCampaignsTable campaigns={dashboardData.recentCampaigns} />
        </div>
        <div className="lg:col-span-5 min-w-0">
          <QuickActionsCard />
        </div>
      </div>

      {/* 5. Bottom Full-Width Card: WhatsApp Business Account Details & Verification */}
      <WhatsAppAccountCard
        credential={credential}
        phoneDetails={phoneDetails}
        isTokenExpired={isTokenExpired}
        hasActivePlan={hasActivePlan}
      />
    </div>
  );
}
