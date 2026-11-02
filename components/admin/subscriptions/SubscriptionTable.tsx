"use client";

import React from "react";
import { type AdminSubscriptionDetail } from "@/lib/db/queries/subscriptions";
import { type SortField, type SortDirection } from "./types";

interface SubscriptionTableProps {
  subscriptions: AdminSubscriptionDetail[];
  totalFilteredCount: number;
  isLoading: boolean;
  sortField: SortField;
  sortDirection: SortDirection;
  onSortToggle: (field: SortField) => void;
  currentPage: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onSelectSubscription: (sub: AdminSubscriptionDetail) => void;
  onOpenExtendTrial: (sub: AdminSubscriptionDetail, initialDays: number) => void;
  onOpenSendAlert?: (sub: AdminSubscriptionDetail) => void;
  onSyncGateway?: (sub: AdminSubscriptionDetail) => void;
  isActionInProgress?: (action: string) => boolean;
  onCopy: (text: string, label: string) => void;
  onResetFilters: () => void;
}

export function SubscriptionTable({
  subscriptions,
  totalFilteredCount,
  isLoading,
  sortField,
  sortDirection,
  onSortToggle,
  currentPage,
  pageSize,
  onPageChange,
  onSelectSubscription,
  onOpenExtendTrial,
  onOpenSendAlert,
  onSyncGateway: _onSyncGateway,
  isActionInProgress: _isActionInProgress,
  onCopy: _onCopy,
  onResetFilters,
}: SubscriptionTableProps) {
  const totalPages = Math.max(1, Math.ceil(totalFilteredCount / pageSize));
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalFilteredCount);
  const pagedList = subscriptions.slice(startIndex, endIndex);

  // Helper for sort header chevron
  const renderSortChevron = (field: SortField) => {
    const isActive = sortField === field;
    return (
      <span
        className={`inline-flex items-center ml-1 transition-colors ${
          isActive ? "text-[#008069]" : "text-slate-300 group-hover:text-slate-500"
        }`}
      >
        {isActive && sortDirection === "desc" ? (
          <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
          </svg>
        ) : isActive && sortDirection === "asc" ? (
          <svg className="w-3.5 h-3.5" viewBox="0 0 20 20" fill="currentColor">
            <path fillRule="evenodd" d="M14.707 12.707a1 1 0 01-1.414 0L10 9.414l-3.293 3.293a1 1 0 01-1.414-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 010 1.414z" clipRule="evenodd" />
          </svg>
        ) : (
          <svg className="w-3 h-3 opacity-60" viewBox="0 0 20 20" fill="currentColor">
            <path d="M5 8l5-5 5 5H5zM5 12l5 5 5-5H5z" />
          </svg>
        )}
      </span>
    );
  };

  return (
    <div className="rounded-xl bg-white border border-slate-200/90 shadow-2xs overflow-hidden">
      {isLoading ? (
        <div className="p-16 text-center space-y-3">
          <span className="w-8 h-8 rounded-full border-2 border-slate-200 border-t-[#008069] animate-spin inline-block" />
          <p className="text-xs font-medium text-slate-500">Loading subscriptions from database...</p>
        </div>
      ) : totalFilteredCount === 0 ? (
        <div className="p-16 text-center space-y-3">
          <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <div>
            <p className="font-bold text-sm text-slate-800">No Subscriptions Found</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto mt-1">
              No subscription records matched the active search or status filters.
            </p>
          </div>
          <button
            type="button"
            onClick={onResetFilters}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition cursor-pointer shadow-2xs"
          >
            <span>Reset All Filters</span>
          </button>
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/90 border-b border-slate-200 text-slate-600 font-bold text-[11px] uppercase tracking-wider select-none">
                <tr>
                  {/* Tenant */}
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition group"
                    onClick={() => onSortToggle("tenant")}
                  >
                    <div className="flex items-center">
                      <span>Business Tenant</span>
                      {renderSortChevron("tenant")}
                    </div>
                  </th>

                  {/* Plan */}
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition group"
                    onClick={() => onSortToggle("plan")}
                  >
                    <div className="flex items-center">
                      <span>Plan</span>
                      {renderSortChevron("plan")}
                    </div>
                  </th>

                  {/* Subscribed Date */}
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition group"
                    onClick={() => onSortToggle("subscribedAt")}
                  >
                    <div className="flex items-center">
                      <span>Subscribed Date</span>
                      {renderSortChevron("subscribedAt")}
                    </div>
                  </th>

                  {/* Status */}
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition group"
                    onClick={() => onSortToggle("status")}
                  >
                    <div className="flex items-center">
                      <span>Status</span>
                      {renderSortChevron("status")}
                    </div>
                  </th>

                  {/* Timeline */}
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition group"
                    onClick={() => onSortToggle("periodEnd")}
                  >
                    <div className="flex items-center">
                      <span>Billing Timeline</span>
                      {renderSortChevron("periodEnd")}
                    </div>
                  </th>

                  {/* Revenue */}
                  <th
                    className="py-3 px-4 cursor-pointer hover:bg-slate-100/70 transition group"
                    onClick={() => onSortToggle("totalPaid")}
                  >
                    <div className="flex items-center">
                      <span>Revenue Paid</span>
                      {renderSortChevron("totalPaid")}
                    </div>
                  </th>

                  {/* Actions */}
                  <th className="py-3 px-4 text-right whitespace-nowrap">
                    <span>Admin Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pagedList.map((item) => {
                  const sub = item.subscription;
                  const plan = item.plan;
                  const user = item.user;

                  const isTrial = sub.status === "trialing";
                  const isPastDue = sub.status === "past_due";
                  const isCanceled = sub.status === "canceled" || sub.cancelAtPeriodEnd;
                  const isActive = sub.status === "active";

                  // Subscribed Date
                  const subDate = new Date(item.subscribedAt);
                  const formattedSubDate = !isNaN(subDate.getTime())
                    ? subDate.toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "—";
                  const formattedSubTime = !isNaN(subDate.getTime())
                    ? subDate.toLocaleTimeString(undefined, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })
                    : "";

                  // Initials
                  const initials = (user?.username || user?.email || "TN")
                    .slice(0, 2)
                    .toUpperCase();

                  // Trial days remaining calculation & trial over check
                  let trialRemainingDays: number | null = null;
                  const trialEndsMs = sub.trialEndsAt ? new Date(sub.trialEndsAt).getTime() : null;
                  const isTrialExpired = Boolean(
                    trialEndsMs !== null && !isNaN(trialEndsMs) && trialEndsMs <= Date.now()
                  );
                  const isTrialOver = Boolean(
                    (isTrial || !!sub.trialEndsAt) && isTrialExpired && !isActive
                  );

                  if (isTrial && sub.trialEndsAt) {
                    const diffMs = new Date(sub.trialEndsAt).getTime() - Date.now();
                    trialRemainingDays = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
                  }

                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Tenant */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-bold text-xs shrink-0">
                            {initials}
                          </div>
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate max-w-[170px]" title={user?.username || "Unknown"}>
                              {user?.username || "Unknown Tenant"}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate max-w-[170px]" title={user?.email || ""}>
                              {user?.email || "No email"}
                            </div>
                            {user?.phoneNumber && (
                              <div className="text-[10px] text-slate-400 font-mono">
                                {user.phoneNumber}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Plan */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="font-semibold text-slate-900">
                          {plan?.name || "Unassigned"}
                        </span>
                      </td>

                      {/* Subscribed Date */}
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-semibold text-slate-900 text-xs">
                          {formattedSubDate}
                        </div>
                        {formattedSubTime && (
                          <div className="text-[10px] text-slate-400 font-mono">
                            {formattedSubTime}
                          </div>
                        )}
                      </td>

                      {/* Status */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                            isActive
                              ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                              : isTrialOver
                              ? "bg-slate-100 text-slate-700 border border-slate-300"
                              : isTrial
                              ? "bg-blue-100 text-blue-800 border border-blue-200"
                              : isPastDue
                              ? "bg-amber-100 text-amber-900 border border-amber-300"
                              : isCanceled
                              ? "bg-slate-100 text-slate-700 border border-slate-200"
                              : "bg-rose-100 text-rose-800 border border-rose-200"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              isActive
                                ? "bg-emerald-600"
                                : isTrialOver
                                ? "bg-slate-500"
                                : isTrial
                                ? "bg-blue-600"
                                : isPastDue
                                ? "bg-amber-600 animate-pulse"
                                : isCanceled
                                ? "bg-slate-500"
                                : "bg-rose-600"
                            }`}
                          />
                          <span>{isTrialOver ? "Trial Over" : sub.status}</span>
                        </span>
                        {sub.cancelAtPeriodEnd && (
                          <div className="text-[10px] text-rose-600 font-semibold mt-1">
                            Cancels at cycle end
                          </div>
                        )}
                      </td>

                      {/* Timeline */}
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {(isTrial || isTrialOver) && sub.trialEndsAt ? (
                          <div>
                            <span className={`text-[10px] font-bold uppercase block ${isTrialOver ? "text-slate-500" : "text-blue-700"}`}>
                              {isTrialOver ? "Trial Ended" : "Trial Ends"}
                            </span>
                            <span className="font-semibold text-slate-900">
                              {new Date(sub.trialEndsAt).toLocaleDateString()}
                            </span>
                            {isTrialOver ? (
                              <span className="text-[10px] text-slate-400 font-semibold block mt-0.5">
                                (Over)
                              </span>
                            ) : trialRemainingDays !== null ? (
                              <span className="text-[10px] text-blue-700 font-semibold block mt-0.5">
                                ({trialRemainingDays}d left)
                              </span>
                            ) : null}
                          </div>
                        ) : (
                          <div>
                            <span className="text-[10px] font-bold text-slate-400 uppercase block">Next Renewal</span>
                            <span className="font-semibold text-slate-900">
                              {new Date(sub.currentPeriodEnd).toLocaleDateString()}
                            </span>
                          </div>
                        )}
                        {isPastDue && sub.dunningGracePeriodEndsAt && (
                          <div className="text-[10px] text-amber-700 font-medium mt-0.5">
                            Grace ends: {new Date(sub.dunningGracePeriodEndsAt).toLocaleDateString()}
                          </div>
                        )}
                      </td>

                      {/* Revenue Paid & Invoices */}
                      <td className="py-3 px-4">
                        <div className="font-bold text-slate-900 text-xs tabular-nums">
                          ₹{item.totalPaid.toFixed(2)}
                        </div>
                        <div className="flex items-center gap-1 mt-0.5">
                          <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-medium bg-slate-100 text-slate-600">
                            {item.invoicesCount} {item.invoicesCount === 1 ? "invoice" : "invoices"}
                          </span>
                        </div>
                      </td>

                      {/* Admin Actions */}
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {(isTrial || isTrialOver || !!sub.trialEndsAt) && (
                            <button
                              type="button"
                              onClick={() => onOpenExtendTrial(item, 7)}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 hover:text-slate-900 font-semibold text-xs transition-all cursor-pointer shadow-2xs inline-flex items-center gap-1.5 shrink-0"
                              title="Extend free trial"
                            >
                              <svg className="w-3.5 h-3.5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                              </svg>
                              <span>Extend</span>
                            </button>
                          )}
                          {onOpenSendAlert && (
                            <button
                              type="button"
                              onClick={() => onOpenSendAlert(item)}
                              className="h-8 px-2.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-700 hover:text-slate-900 font-semibold text-xs transition-all cursor-pointer shadow-2xs inline-flex items-center gap-1.5 shrink-0"
                              title="Send email alert to user"
                            >
                              <svg className="w-3.5 h-3.5 text-teal-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                              </svg>
                              <span>Alert</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectSubscription(item)}
                            className="h-8 w-8 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-slate-500 hover:text-slate-900 transition-all cursor-pointer shadow-2xs inline-flex items-center justify-center shrink-0"
                            title="View subscription details and actions"
                          >
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Footer */}
          <div className="px-4 py-3 bg-slate-50/70 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600">
            <div>
              Showing <span className="font-semibold text-slate-900">{startIndex + 1}</span> to{" "}
              <span className="font-semibold text-slate-900">{endIndex}</span> of{" "}
              <span className="font-semibold text-slate-900">{totalFilteredCount}</span> subscriptions
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onPageChange(currentPage - 1)}
                disabled={currentPage <= 1}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium text-slate-700 transition cursor-pointer"
              >
                Previous
              </button>

              <div className="flex items-center gap-1 px-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  let pageNum = i + 1;
                  if (totalPages > 5 && currentPage > 3) {
                    pageNum = currentPage - 2 + i;
                    if (pageNum > totalPages) pageNum = totalPages - 4 + i;
                  }
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => onPageChange(pageNum)}
                      className={`w-7 h-7 rounded-lg text-xs font-semibold transition cursor-pointer ${
                        currentPage === pageNum
                          ? "bg-[#008069] text-white"
                          : "border border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => onPageChange(currentPage + 1)}
                disabled={currentPage >= totalPages}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed font-medium text-slate-700 transition cursor-pointer"
              >
                Next
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
