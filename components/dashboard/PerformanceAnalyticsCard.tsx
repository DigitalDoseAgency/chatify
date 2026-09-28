"use client";

import React from "react";
import { type UserDashboardData } from "@/lib/db/queries/dashboard";
import { formatMessagingTier } from "@/lib/meta/constants";

export interface PerformanceAnalyticsCardProps {
  messageMetrics: UserDashboardData["messageMetrics"];
  campaignMetrics: UserDashboardData["campaignMetrics"];
  messagingTier?: string | null;
}

export default function PerformanceAnalyticsCard({
  messageMetrics,
  messagingTier,
}: PerformanceAnalyticsCardProps) {
  const totalDelivered = messageMetrics.delivered + messageMetrics.read;
  const totalSent = messageMetrics.sent + totalDelivered + messageMetrics.failed;

  const tierInfo = formatMessagingTier(messagingTier);
  const tierQuotaNumber = tierInfo.limit;

  const quotaUsed = Math.min(totalSent, tierQuotaNumber);
  const quotaPct =
    tierQuotaNumber > 0
      ? Math.min(100, Math.round((quotaUsed / tierQuotaNumber) * 100))
      : 0;

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] space-y-4">
      {/* Header */}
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
          <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
          <polyline points="17 6 23 6 23 12" />
        </svg>
        <div>
          <h3 className="text-sm font-bold text-slate-900 leading-none">
            Performance Analytics (Lifetime)
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Lifetime broadcast reliability and engagement benchmarks
          </p>
        </div>
      </div>

      {/* 4 Metric Rows */}
      <div className="space-y-4 pt-1">
        {/* 1. Delivery Rate */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5 text-emerald-500"
              >
                <path
                  fillRule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Delivery Rate</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-mono text-[11px]">
                {totalDelivered} / {totalSent || messageMetrics.totalDispatched}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-50 text-emerald-700">
                {messageMetrics.deliveryRate}%
              </span>
            </div>
          </div>
          <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
            <div
              className="bg-emerald-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${messageMetrics.deliveryRate}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 leading-normal">
            Percentage of sent messages successfully delivered to recipient devices.
          </p>
        </div>

        {/* 2. Read Rate */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5 text-blue-500"
              >
                <path d="M10 12.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z" />
                <path
                  fillRule="evenodd"
                  d="M.664 10.59a1.651 1.651 0 010-1.186A10.004 10.004 0 0110 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0110 17c-4.257 0-7.893-2.66-9.336-6.41zM14 10a4 4 0 11-8 0 4 4 0 018 0z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Read Rate</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-mono text-[11px]">
                {messageMetrics.read} / {totalDelivered}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-50 text-blue-700">
                {messageMetrics.readRate}%
              </span>
            </div>
          </div>
          <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
            <div
              className="bg-blue-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${messageMetrics.readRate}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 leading-normal">
            Percentage of delivered messages opened and read by your audience.
          </p>
        </div>

        {/* 3. Failure Rate */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5 text-red-500"
              >
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Failure Rate</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-mono text-[11px]">
                {messageMetrics.failed} / {totalSent || messageMetrics.totalDispatched}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-50 text-red-700">
                {messageMetrics.failureRate}%
              </span>
            </div>
          </div>
          <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
            <div
              className="bg-red-500 h-full rounded-full transition-all duration-300"
              style={{ width: `${Math.min(100, messageMetrics.failureRate)}%` }}
            />
          </div>
          <p className="text-[11px] text-slate-400 leading-normal">
            Messages that failed due to inactive numbers, WhatsApp opt-outs, or delivery errors.
          </p>
        </div>

        {/* 4. Meta Today's Quota Usage */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs">
            <div className="flex items-center gap-1.5 font-semibold text-slate-700">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5 text-slate-400"
              >
                <path d="M10 2.5a7.5 7.5 0 100 15 7.5 7.5 0 000-15zM4 10a6 6 0 1112 0 6 6 0 01-12 0z" />
                <path d="M10 6a4 4 0 100 8 4 4 0 000-8z" />
              </svg>
              <span>Meta Today&apos;s Quota Usage</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-slate-400 font-mono text-[11px]">
                {quotaUsed.toLocaleString()} / {tierQuotaNumber.toLocaleString()}
              </span>
              <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-600">
                {quotaPct}%
              </span>
            </div>
          </div>
          <div className="w-full bg-slate-100 h-1 rounded-full overflow-hidden">
            <div
              className="bg-slate-400 h-full rounded-full transition-all duration-300"
              style={{ width: `${quotaPct}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
