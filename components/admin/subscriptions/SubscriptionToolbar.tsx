"use client";

import React from "react";
import { type Plan } from "@/lib/db/schema/plans";
import { type StatusFilterOption, type SortField, type SortDirection } from "./types";

interface SubscriptionToolbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: string;
  onStatusFilterChange: (status: StatusFilterOption) => void;
  planFilter: string;
  onPlanFilterChange: (planId: string) => void;
  availablePlans: Plan[];
  sortField: SortField;
  sortDirection: SortDirection;
  onSortChange: (field: SortField, dir: SortDirection) => void;
  pageSize: number;
  onPageSizeChange: (size: number) => void;
  isLoading: boolean;
  onRefresh: () => void;
  onExportCsv: () => void;
  statusCounts: {
    all: number;
    active: number;
    trialing: number;
    pastDue: number;
    canceled: number;
  };
}

export function SubscriptionToolbar({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  planFilter,
  onPlanFilterChange,
  availablePlans,
  sortField,
  sortDirection,
  onSortChange,
  pageSize,
  onPageSizeChange,
  isLoading,
  onRefresh,
  onExportCsv,
  statusCounts,
}: SubscriptionToolbarProps) {
  // Sort composite helper
  const currentSortKey = `${sortField}_${sortDirection}`;
  const handleSortSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    const [field, dir] = val.split("_") as [SortField, SortDirection];
    onSortChange(field, dir);
  };

  return (
    <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs space-y-3.5">
      {/* Top Row: Search + Secondary Controls */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search Input */}
        <div className="relative flex-1 max-w-md">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search tenant name, email, phone, sub_id, or cust_id..."
            className="w-full pl-9 pr-8 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#008069] focus:border-[#008069] transition"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute inset-y-0 right-0 pr-2.5 flex items-center text-slate-400 hover:text-slate-600 cursor-pointer"
              title="Clear search"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          )}
        </div>

        {/* Right Action Controls: Plan Filter, Sort, Page Size, Export & Refresh */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Plan Filter */}
          <select
            value={planFilter}
            onChange={(e) => onPlanFilterChange(e.target.value)}
            aria-label="Filter by plan"
            className="text-xs py-2 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#008069]"
          >
            <option value="all">All Plans ({availablePlans.length})</option>
            {availablePlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} ({p.billingCycle})
              </option>
            ))}
          </select>

          {/* Sort By Preset */}
          <select
            value={currentSortKey}
            onChange={handleSortSelectChange}
            aria-label="Sort subscriptions"
            className="text-xs py-2 px-2.5 rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#008069]"
          >
            <option value="subscribedAt_desc">Newest First</option>
            <option value="subscribedAt_asc">Oldest First</option>
            <option value="totalPaid_desc">Highest Revenue</option>
            <option value="totalPaid_asc">Lowest Revenue</option>
            <option value="periodEnd_asc">Renewal Soonest</option>
            <option value="tenant_asc">Tenant (A &rarr; Z)</option>
            <option value="tenant_desc">Tenant (Z &rarr; A)</option>
            <option value="status_asc">Status</option>
          </select>

          {/* Page Size */}
          <select
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            aria-label="Rows per page"
            className="text-xs py-2 px-2 rounded-lg border border-slate-200 bg-white text-slate-700 focus:outline-none focus:ring-1 focus:ring-[#008069]"
          >
            <option value={10}>10 / page</option>
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>

          {/* Export CSV Button */}
          <button
            type="button"
            onClick={onExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer shadow-2xs"
            title="Download CSV report"
          >
            <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
            <span>Export CSV</span>
          </button>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={onRefresh}
            disabled={isLoading}
            className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 transition cursor-pointer"
            title="Refresh live data"
          >
            <svg
              className={`w-3.5 h-3.5 ${isLoading ? "animate-spin text-[#008069]" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>
      </div>

      {/* Bottom Row: Quick Status Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto pt-2 border-t border-slate-100 text-xs">
        <button
          type="button"
          onClick={() => onStatusFilterChange("all")}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer inline-flex items-center gap-1.5 shrink-0 ${
            statusFilter === "all"
              ? "bg-white border border-slate-400 text-slate-900 font-bold shadow-2xs ring-1 ring-slate-900/10"
              : "text-slate-600 hover:bg-slate-50 border border-slate-200/60"
          }`}
        >
          <span>All Subscriptions</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] tabular-nums bg-slate-100 text-slate-700 font-medium">
            {statusCounts.all}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange("active")}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer inline-flex items-center gap-1.5 shrink-0 ${
            statusFilter === "active"
              ? "bg-white border border-emerald-600 text-emerald-900 font-bold shadow-2xs ring-1 ring-emerald-600/20"
              : "text-slate-600 hover:bg-slate-50 border border-slate-200/60"
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
          <span>Active</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] tabular-nums bg-emerald-50 text-emerald-800 font-medium">
            {statusCounts.active}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange("trialing")}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer inline-flex items-center gap-1.5 shrink-0 ${
            statusFilter === "trialing"
              ? "bg-white border border-blue-600 text-blue-900 font-bold shadow-2xs ring-1 ring-blue-600/20"
              : "text-slate-600 hover:bg-slate-50 border border-slate-200/60"
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
          <span>In Free Trial</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] tabular-nums bg-blue-50 text-blue-800 font-medium">
            {statusCounts.trialing}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange("past_due")}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer inline-flex items-center gap-1.5 shrink-0 ${
            statusFilter === "past_due"
              ? "bg-white border border-amber-600 text-amber-900 font-bold shadow-2xs ring-1 ring-amber-600/20"
              : "text-slate-600 hover:bg-slate-50 border border-slate-200/60"
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
          <span>Past Due</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] tabular-nums bg-amber-50 text-amber-800 font-medium">
            {statusCounts.pastDue}
          </span>
        </button>

        <button
          type="button"
          onClick={() => onStatusFilterChange("canceled")}
          className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer inline-flex items-center gap-1.5 shrink-0 ${
            statusFilter === "canceled"
              ? "bg-white border border-slate-400 text-slate-800 font-bold shadow-2xs ring-1 ring-slate-400/20"
              : "text-slate-600 hover:bg-slate-50 border border-slate-200/60"
          }`}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400" />
          <span>Canceled</span>
          <span className="px-1.5 py-0.2 rounded-full text-[10px] tabular-nums bg-slate-100 text-slate-600 font-medium">
            {statusCounts.canceled}
          </span>
        </button>
      </div>
    </div>
  );
}
