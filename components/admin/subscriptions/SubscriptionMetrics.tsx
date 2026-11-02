"use client";

import React from "react";
import { type SubscriptionMetricsData, type StatusFilterOption } from "./types";

interface SubscriptionMetricsProps {
  metrics: SubscriptionMetricsData;
  activeFilter: string;
  onSelectFilter: (filter: StatusFilterOption) => void;
}

export function SubscriptionMetrics({
  metrics,
  activeFilter,
  onSelectFilter,
}: SubscriptionMetricsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5 sm:gap-4">
      {/* 1. Total Subscriptions */}
      <button
        type="button"
        onClick={() => onSelectFilter("all")}
        className={`p-4 sm:p-5 rounded-xl border text-left transition cursor-pointer bg-white ${
          activeFilter === "all"
            ? "border-slate-900 ring-2 ring-slate-900/15 shadow-xs"
            : "border-slate-200/90 hover:border-slate-300 hover:shadow-2xs"
        }`}
      >
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-slate-500">
            Total Subscriptions
          </span>
          <span
            className={`w-2 h-2 rounded-full ${
              activeFilter === "all" ? "bg-slate-900 ring-2 ring-slate-300" : "bg-slate-400"
            }`}
          />
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {metrics.total}
          </span>
          <span className="text-xs text-slate-400">
            all records
          </span>
        </div>
      </button>

      {/* 2. Active Paying */}
      <button
        type="button"
        onClick={() => onSelectFilter(activeFilter === "active" ? "all" : "active")}
        className={`p-4 sm:p-5 rounded-xl border text-left transition cursor-pointer bg-white ${
          activeFilter === "active"
            ? "border-emerald-600 ring-2 ring-emerald-600/20 shadow-xs"
            : "border-slate-200/90 hover:border-emerald-300 hover:shadow-2xs"
        }`}
      >
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-slate-500">
            Active Paying
          </span>
          <span
            className={`w-2 h-2 rounded-full bg-emerald-500 ${
              activeFilter === "active" ? "ring-2 ring-emerald-200" : ""
            }`}
          />
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {metrics.active}
          </span>
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border bg-emerald-50 text-emerald-700 border-emerald-200/60">
            Auto-renewing
          </span>
        </div>
      </button>

      {/* 3. In Free Trial */}
      <button
        type="button"
        onClick={() => onSelectFilter(activeFilter === "trialing" ? "all" : "trialing")}
        className={`p-4 sm:p-5 rounded-xl border text-left transition cursor-pointer bg-white ${
          activeFilter === "trialing"
            ? "border-blue-600 ring-2 ring-blue-600/20 shadow-xs"
            : "border-slate-200/90 hover:border-blue-300 hover:shadow-2xs"
        }`}
      >
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-slate-500">
            In Free Trial
          </span>
          <span
            className={`w-2 h-2 rounded-full bg-blue-500 ${
              activeFilter === "trialing" ? "ring-2 ring-blue-200" : ""
            }`}
          />
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {metrics.trialing}
          </span>
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border bg-blue-50 text-blue-700 border-blue-200/60">
            Evaluating
          </span>
        </div>
      </button>

      {/* 4. Past Due / Dunning */}
      <button
        type="button"
        onClick={() => onSelectFilter(activeFilter === "past_due" ? "all" : "past_due")}
        className={`p-4 sm:p-5 rounded-xl border text-left transition cursor-pointer bg-white ${
          activeFilter === "past_due"
            ? "border-amber-600 ring-2 ring-amber-600/20 shadow-xs"
            : "border-slate-200/90 hover:border-amber-300 hover:shadow-2xs"
        }`}
      >
        <div className="flex items-center justify-between text-xs font-medium">
          <span className="text-slate-500">
            Past Due / At Risk
          </span>
          <span
            className={`w-2 h-2 rounded-full bg-amber-500 ${
              activeFilter === "past_due" ? "ring-2 ring-amber-200" : ""
            }`}
          />
        </div>
        <div className="mt-2.5 flex items-baseline gap-2">
          <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            {metrics.pastDue}
          </span>
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold border bg-amber-50 text-amber-700 border-amber-200/60">
            Failed debit
          </span>
        </div>
      </button>

      {/* 5. Estimated MRR */}
      <div className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200/90 shadow-2xs col-span-2 lg:col-span-1">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500">
          <span>Estimated MRR</span>
          <span className="w-2 h-2 rounded-full bg-[#008069]" />
        </div>
        <div className="mt-2.5 flex items-baseline gap-1">
          <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
            ₹{metrics.mrr.toLocaleString("en-IN")}
          </span>
          <span className="text-xs text-slate-400 font-medium">/mo</span>
        </div>
      </div>
    </div>
  );
}
