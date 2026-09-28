"use client";

import React from "react";
import { type UserDashboardData } from "@/lib/db/queries/dashboard";

export interface DashboardMetricsCardsProps {
  metrics: UserDashboardData["messageMetrics"];
  campaignMetrics: UserDashboardData["campaignMetrics"];
}

export default function DashboardMetricsCards({
  metrics,
  campaignMetrics,
}: DashboardMetricsCardsProps) {
  const formatNum = (n: number) => {
    return new Intl.NumberFormat("en-US").format(n || 0);
  };

  const totalDelivered = metrics.delivered + metrics.read;
  const totalSent = metrics.sent + totalDelivered + metrics.failed;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* 1. TOTAL CAMPAIGNS */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            TOTAL CAMPAIGNS
          </span>
          <div className="h-7 w-7 rounded-lg bg-blue-50 text-blue-500 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5"
            >
              <line x1="22" y1="2" x2="11" y2="13" />
              <polygon points="22 2 15 22 11 13 2 9 22 2" />
            </svg>
          </div>
        </div>

        <div className="mt-2.5">
          <div className="text-3xl font-extrabold tracking-tight text-slate-900 font-sans">
            {formatNum(campaignMetrics.total)}
          </div>
          <div className="mt-1 text-xs text-slate-400 flex items-center gap-1.5">
            <span className="text-emerald-600 font-medium">
              {campaignMetrics.active} Active
            </span>
            <span className="text-slate-300">•</span>
            <span>{campaignMetrics.completed} Completed</span>
          </div>
        </div>
      </div>

      {/* 2. MESSAGES SENT */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            MESSAGES SENT
          </span>
          <div className="h-7 w-7 rounded-lg bg-purple-50 text-purple-500 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5"
            >
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
        </div>

        <div className="mt-2.5">
          <div className="text-3xl font-extrabold tracking-tight text-slate-900 font-sans">
            {formatNum(metrics.totalDispatched)}
          </div>
          <p className="mt-1 text-xs text-slate-400 truncate">
            Lifetime broadcast volume across all campaigns
          </p>
        </div>
      </div>

      {/* 3. DELIVERY RATE */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            DELIVERY RATE
          </span>
          <div className="h-7 w-7 rounded-lg bg-emerald-50 text-emerald-500 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5"
            >
              <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
              <polyline points="22 4 12 14.01 9 11.01" />
            </svg>
          </div>
        </div>

        <div className="mt-2.5">
          <div className="text-3xl font-extrabold tracking-tight text-emerald-600 font-sans">
            {metrics.deliveryRate}%
          </div>
          <p className="mt-1 text-xs text-slate-400 truncate">
            {formatNum(totalDelivered)} delivered out of {formatNum(totalSent || metrics.totalDispatched)} sent
          </p>
        </div>
      </div>

      {/* 4. READ RATE */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200/80 shadow-[0_1px_3px_0_rgba(0,0,0,0.02)] flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
            READ RATE
          </span>
          <div className="h-7 w-7 rounded-lg bg-indigo-50 text-indigo-500 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5"
            >
              <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </div>
        </div>

        <div className="mt-2.5">
          <div className="text-3xl font-extrabold tracking-tight text-indigo-600 font-sans">
            {metrics.readRate}%
          </div>
          <p className="mt-1 text-xs text-slate-400 truncate">
            {formatNum(metrics.read)} opened / read by audience
          </p>
        </div>
      </div>
    </div>
  );
}
