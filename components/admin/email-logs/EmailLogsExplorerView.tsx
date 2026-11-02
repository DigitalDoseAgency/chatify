"use client";

import React, { useState, useEffect, useCallback, useTransition } from "react";
import type { EmailLog, EmailCategory, EmailDeliveryStatus } from "@/lib/db/schema/emails";
import type { EmailLogsStats } from "@/lib/db/queries/emails";
import { EmailLogDetailModal } from "./EmailLogDetailModal";

interface EmailLogsExplorerViewProps {
  initialLogs: EmailLog[];
  initialPagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
  initialStats: EmailLogsStats;
}

export function EmailLogsExplorerView({
  initialLogs,
  initialPagination,
  initialStats,
}: EmailLogsExplorerViewProps) {
  const [logs, setLogs] = useState<EmailLog[]>(initialLogs);
  const [pagination, setPagination] = useState(initialPagination);
  const [stats, setStats] = useState<EmailLogsStats>(initialStats);

  // Filter States
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState<EmailCategory | "all">("all");
  const [status, setStatus] = useState<EmailDeliveryStatus | "all">("all");
  const [page, setPage] = useState(initialPagination.page);
  const [pageSize, setPageSize] = useState(initialPagination.pageSize);

  const [isLoading, setIsLoading] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [selectedLog, setSelectedLog] = useState<EmailLog | null>(null);

  // Debounce search input by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
      setPage(1); // Reset to page 1 on new search
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Fetch email logs from API
  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const params = new URLSearchParams();
      params.set("page", String(page));
      params.set("pageSize", String(pageSize));
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (category !== "all") params.set("category", category);
      if (status !== "all") params.set("status", status);

      const res = await fetch(`/api/admin/email-logs?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        startTransition(() => {
          setLogs(json.data || []);
          setPagination(json.pagination || initialPagination);
          if (json.stats) setStats(json.stats);
        });
      }
    } catch (err) {
      console.error("[EmailLogsExplorerView] Failed to fetch logs:", err);
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, debouncedSearch, category, status, initialPagination]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleCategoryChange = (newCategory: EmailCategory | "all") => {
    setCategory(newCategory);
    setPage(1);
  };

  const handleStatusChange = (newStatus: EmailDeliveryStatus | "all") => {
    setStatus(newStatus);
    setPage(1);
  };

  const categories: Array<{ id: EmailCategory | "all"; label: string }> = [
    { id: "all", label: "All categories" },
    { id: "plan_expiry", label: "Plan expiry" },
    { id: "subscription_alert", label: "Subscription alert" },
    { id: "ticket_reply", label: "Ticket reply" },
    { id: "adhoc", label: "Ad-hoc notices" },
  ];

  return (
    <div className="space-y-6">
      {/* 1. KPI Summary Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Sent */}
        <div className="p-4 rounded-xl border border-slate-200/80 bg-white shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Total dispatches
            </span>
            <div className="w-7 h-7 rounded-lg bg-slate-100 flex items-center justify-center text-slate-600">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                <rect width="20" height="16" x="2" y="4" rx="2" />
                <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
              </svg>
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            {stats.total.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Lifetime outbound email attempts
          </p>
        </div>

        {/* Successfully Delivered */}
        <div className="p-4 rounded-xl border border-emerald-200/80 bg-emerald-50/40 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-emerald-800 uppercase tracking-wider">
              Delivered
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-700">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-emerald-900">
            {stats.sent.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-emerald-700">
            Accepted by recipient mail server
          </p>
        </div>

        {/* Delivery Failures */}
        <div className="p-4 rounded-xl border border-rose-200/80 bg-rose-50/40 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-rose-800 uppercase tracking-wider">
              Failed attempts
            </span>
            <div className="w-7 h-7 rounded-lg bg-rose-100 flex items-center justify-center text-rose-700">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" x2="12" y1="8" y2="12" />
                <line x1="12" x2="12.01" y1="16" y2="16" />
              </svg>
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-rose-900">
            {stats.failed.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-rose-700">
            SMTP rejections or network errors
          </p>
        </div>

        {/* Plan Expiry Reminders */}
        <div className="p-4 rounded-xl border border-amber-200/80 bg-amber-50/40 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-800 uppercase tracking-wider">
              Plan expiry alerts
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-amber-700">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
            </div>
          </div>
          <p className="mt-2 text-2xl font-bold tracking-tight text-amber-900">
            {stats.planExpiry.toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-amber-700">
            Automated & manual renewal warnings
          </p>
        </div>
      </div>

      {/* 2. Search & Filter Bar */}
      <div className="p-4 rounded-xl border border-slate-200/80 bg-white shadow-2xs space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Search Input */}
          <div className="relative flex-1 max-w-md">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by recipient email, subject, or milestone..."
              className="w-full pl-9 pr-8 py-2 rounded-lg border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-emerald-500 transition"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition"
              >
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            )}
          </div>

          {/* Delivery Status Filter & Refresh */}
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 p-0.5 bg-slate-50 text-xs">
              <button
                type="button"
                onClick={() => handleStatusChange("all")}
                className={`px-3 py-1 rounded-md font-medium transition ${
                  status === "all"
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                All
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange("sent")}
                className={`px-3 py-1 rounded-md font-medium transition ${
                  status === "sent"
                    ? "bg-white text-emerald-700 shadow-2xs font-semibold"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Sent
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange("failed")}
                className={`px-3 py-1 rounded-md font-medium transition ${
                  status === "failed"
                    ? "bg-white text-rose-700 shadow-2xs font-semibold"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Failed
              </button>
            </div>

            <button
              type="button"
              onClick={() => fetchLogs()}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition shadow-2xs disabled:opacity-50"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`w-3.5 h-3.5 text-slate-500 ${isLoading ? "animate-spin" : ""}`}
              >
                <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                <path d="M3 3v5h5" />
                <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
                <path d="M16 21h5v-5" />
              </svg>
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 flex-wrap pt-2 border-t border-slate-100">
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider mr-1">
            Category:
          </span>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => handleCategoryChange(c.id)}
              className={`px-2.5 py-1 rounded-lg text-xs transition ${
                category === c.id
                  ? "bg-slate-900 text-white font-medium"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      {/* 3. Interactive Data Table */}
      <div className="rounded-xl border border-slate-200/80 bg-white shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200/80 bg-slate-50/75 text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Recipient</th>
                <th className="py-3 px-4">Category & Milestone</th>
                <th className="py-3 px-4">Subject</th>
                <th className="py-3 px-4">Delivery Status</th>
                <th className="py-3 px-4">Dispatched At</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
              {logs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="w-8 h-8 text-slate-300">
                        <rect width="20" height="16" x="2" y="4" rx="2" />
                        <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                      </svg>
                      <p className="font-medium text-slate-600">No email dispatch records found</p>
                      <p className="text-[11px] text-slate-400">
                        {search || category !== "all" || status !== "all"
                          ? "Try clearing filters or search terms"
                          : "Emails sent to tenants will appear here automatically"}
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                logs.map((log) => {
                  const isFailed = log.status === "failed";
                  return (
                    <tr
                      key={log.id}
                      className="hover:bg-slate-50/60 transition group cursor-pointer"
                      onClick={() => setSelectedLog(log)}
                    >
                      {/* Recipient */}
                      <td className="py-3 px-4">
                        <div className="flex flex-col">
                          <span className="font-semibold text-slate-900 group-hover:text-emerald-700 transition">
                            {log.recipientEmail}
                          </span>
                          {log.recipientUserId && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              UID: {log.recipientUserId.substring(0, 8)}...
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Category & Milestone */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                            {log.category.replace(/_/g, " ")}
                          </span>
                          {log.milestone && (
                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                              {log.milestone.replace(/_/g, " ")}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* Subject */}
                      <td className="py-3 px-4 max-w-xs truncate" title={log.subject}>
                        <span className="font-medium text-slate-800">
                          {log.subject}
                        </span>
                      </td>

                      {/* Delivery Status */}
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider border ${
                            isFailed
                              ? "bg-rose-50 text-rose-700 border-rose-200"
                              : "bg-emerald-50 text-emerald-700 border-emerald-200"
                          }`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${isFailed ? "bg-rose-500" : "bg-emerald-500"}`} />
                          {log.status === "sent" ? "Delivered" : "Failed"}
                        </span>
                      </td>

                      {/* Timestamp */}
                      <td className="py-3 px-4 text-slate-500 text-[11px] whitespace-nowrap">
                        {new Date(log.createdAt).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </td>

                      {/* Action */}
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLog(log);
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition ${
                            isFailed
                              ? "border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                          }`}
                        >
                          {isFailed ? "Inspect error" : "Details"}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* 4. Pagination Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 border-t border-slate-100 bg-slate-50/50 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <span>
              Showing {logs.length > 0 ? (pagination.page - 1) * pagination.pageSize + 1 : 0} to{" "}
              {Math.min(pagination.page * pagination.pageSize, pagination.total)} of{" "}
              {pagination.total} records
            </span>

            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
              className="py-1 px-2 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value={25}>25 per page</option>
              <option value={50}>50 per page</option>
              <option value={100}>100 per page</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={pagination.page <= 1 || isLoading}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <span className="text-xs font-medium text-slate-700 px-1">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
            </span>
            <button
              type="button"
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              disabled={pagination.page >= pagination.totalPages || isLoading}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-medium transition shadow-2xs disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      </div>

      {/* 5. Detail & Error Modal */}
      <EmailLogDetailModal
        log={selectedLog}
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
      />
    </div>
  );
}
