"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  type AdminTicketDetails,
} from "@/lib/db/queries/tickets";
import {
  IconSearch,
  IconReset,
  IconCheckCircle,
  IconMessageSquare,
  IconRefresh,
  CopyIconButton,
  getInitials,
} from "@/components/admin/AdminShell";
import TicketDetailDrawer from "./_components/TicketDetailDrawer";
import TicketsSkeleton from "./_skeletons/tickets-skeleton";

export default function AdminTicketsPage() {
  const { user: currentAdmin, showToast, copiedField, handleCopy } = useAdmin();

  const [tickets, setTickets] = useState<AdminTicketDetails[]>([]);
  const [metrics, setMetrics] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    closed: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedPriority, setSelectedPriority] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedAssignee, setSelectedAssignee] = useState<string>("all");

  // Selected ticket for slide-over drawer
  const [activeTicket, setActiveTicket] = useState<AdminTicketDetails | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Data fetching triggered by filters and search query
  useEffect(() => {
    let isCancelled = false;

    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (selectedStatus !== "all") params.set("status", selectedStatus);
      if (selectedPriority !== "all") params.set("priority", selectedPriority);
      if (selectedCategory !== "all") params.set("category", selectedCategory);
      if (selectedAssignee !== "all") params.set("assignedFilter", selectedAssignee);
      params.set("pageSize", "100");

      fetch(`/api/admin/tickets?${params.toString()}`)
        .then((res) => res.json())
        .then((json) => {
          if (!isCancelled) {
            if (json.success) {
              setTickets(json.data || []);
              if (json.metrics) {
                setMetrics(json.metrics);
              }
            } else {
              showToast(json.error || "Failed to load tickets", "error");
            }
          }
        })
        .catch((err) => {
          if (!isCancelled) {
            console.error("Error fetching admin tickets:", err);
            showToast("Network error loading tickets", "error");
          }
        })
        .finally(() => {
          if (!isCancelled) {
            setIsLoading(false);
          }
        });
    }, 250);

    return () => {
      isCancelled = true;
      clearTimeout(timer);
    };
  }, [
    searchQuery,
    selectedStatus,
    selectedPriority,
    selectedCategory,
    selectedAssignee,
    showToast,
  ]);

  // Manual queue sync
  const handleManualSync = useCallback(() => {
    setIsRefreshing(true);
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set("search", searchQuery.trim());
    if (selectedStatus !== "all") params.set("status", selectedStatus);
    if (selectedPriority !== "all") params.set("priority", selectedPriority);
    if (selectedCategory !== "all") params.set("category", selectedCategory);
    if (selectedAssignee !== "all") params.set("assignedFilter", selectedAssignee);
    params.set("pageSize", "100");

    fetch(`/api/admin/tickets?${params.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (json.success) {
          setTickets(json.data || []);
          if (json.metrics) setMetrics(json.metrics);
          showToast("Ticket queue refreshed successfully.");
        } else {
          showToast(json.error || "Failed to refresh tickets", "error");
        }
      })
      .catch((err) => {
        console.error("Manual refresh error:", err);
        showToast("Network error refreshing tickets", "error");
      })
      .finally(() => {
        setIsRefreshing(false);
      });
  }, [
    searchQuery,
    selectedStatus,
    selectedPriority,
    selectedCategory,
    selectedAssignee,
    showToast,
  ]);

  // Open drawer for a ticket
  const handleOpenTicket = (ticket: AdminTicketDetails) => {
    setActiveTicket(ticket);
    setIsDrawerOpen(true);
  };

  // Update ticket in local state after changes in drawer
  const handleTicketUpdated = (updatedProps: Partial<AdminTicketDetails>) => {
    if (!activeTicket) return;

    const updated = { ...activeTicket, ...updatedProps };
    setActiveTicket(updated);

    setTickets((prev) =>
      prev.map((t) => (t.id === updated.id ? { ...t, ...updatedProps } : t))
    );

    // Refresh metrics in background
    handleManualSync();
  };

  // Reset all active filters
  const handleResetFilters = () => {
    setSearchQuery("");
    setSelectedStatus("all");
    setSelectedPriority("all");
    setSelectedCategory("all");
    setSelectedAssignee("all");
  };

  // CSV export
  const handleExportCsv = () => {
    try {
      const headers = [
        "Ticket Number",
        "Subject",
        "Category",
        "Priority",
        "Status",
        "Requester",
        "Email",
        "Phone",
        "Assigned To",
        "Replies",
        "Created At",
      ];
      const rows = tickets.map((t) => [
        t.ticketNumber,
        `"${(t.subject || "").replace(/"/g, '""')}"`,
        t.category,
        t.priority,
        t.status,
        `"${(t.requesterName || "").replace(/"/g, '""')}"`,
        t.requesterEmail,
        t.requesterPhone || "",
        t.assigneeName || "Unassigned",
        t.messageCount,
        t.createdAt ? new Date(t.createdAt).toISOString() : "",
      ]);

      const csvContent = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", `tickets-export-${new Date().toISOString().split("T")[0]}.csv`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showToast(`Exported ${tickets.length} tickets to CSV.`);
    } catch (err) {
      console.error("Export error", err);
      showToast("Failed to export tickets CSV.", "error");
    }
  };

  const hasActiveFilters =
    Boolean(searchQuery) ||
    selectedStatus !== "all" ||
    selectedPriority !== "all" ||
    selectedCategory !== "all" ||
    selectedAssignee !== "all";

  const resolutionRate =
    metrics.total > 0
      ? Math.round(((metrics.resolved + metrics.closed) / metrics.total) * 100)
      : 0;

  if (isLoading) {
    return <TicketsSkeleton />;
  }

  return (
    <div className="space-y-6 animate-in fade-in-50 duration-200">
      {/* Header & Quick Action Buttons */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              Support Ticket Queue
            </h1>
            <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200/70">
              {metrics.total} tickets
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Triage tenant inquiries, investigate WhatsApp API escalations, and manage resolution SLAs.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleManualSync}
            disabled={isRefreshing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition shadow-2xs cursor-pointer disabled:opacity-50"
            title="Refresh ticket queue"
          >
            <IconRefresh
              className={`w-3.5 h-3.5 text-slate-500 ${
                isRefreshing ? "animate-spin text-emerald-600" : ""
              }`}
            />
            <span>{isRefreshing ? "Syncing..." : "Sync Queue"}</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={tickets.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition shadow-2xs cursor-pointer disabled:opacity-50"
            title="Export tickets to CSV"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5 text-slate-500"
            >
              <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
              <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
            </svg>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Interactive Bento Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Tickets Card */}
        <button
          type="button"
          onClick={() => setSelectedStatus("all")}
          className={`p-4 rounded-xl text-left bg-white border transition shadow-2xs cursor-pointer ${
            selectedStatus === "all"
              ? "border-[#008069] ring-2 ring-[#008069]/10"
              : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Queue
            </span>
            <IconMessageSquare className="w-4 h-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.total}
            </span>
            <span className="text-[11px] text-slate-400 font-medium">all tickets</span>
          </div>
        </button>

        {/* Open Tickets (Needs Attention) */}
        <button
          type="button"
          onClick={() => setSelectedStatus("open")}
          className={`p-4 rounded-xl text-left bg-white border transition shadow-2xs cursor-pointer ${
            selectedStatus === "open"
              ? "border-emerald-600 ring-2 ring-emerald-500/10"
              : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Open Queue
            </span>
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                metrics.open > 0 ? "bg-emerald-500" : "bg-slate-300"
              }`}
            />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.open}
            </span>
            <span
              className={`text-[11px] font-medium ${
                metrics.open > 0 ? "text-emerald-700 font-semibold" : "text-slate-400"
              }`}
            >
              {metrics.open > 0 ? "Needs attention" : "Queue clear"}
            </span>
          </div>
        </button>

        {/* In Progress */}
        <button
          type="button"
          onClick={() => setSelectedStatus("in_progress")}
          className={`p-4 rounded-xl text-left bg-white border transition shadow-2xs cursor-pointer ${
            selectedStatus === "in_progress"
              ? "border-amber-500 ring-2 ring-amber-500/10"
              : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              In Progress
            </span>
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.inProgress}
            </span>
            <span className="text-[11px] text-amber-700 font-medium">under investigation</span>
          </div>
        </button>

        {/* Resolved & Closed */}
        <button
          type="button"
          onClick={() => setSelectedStatus("resolved")}
          className={`p-4 rounded-xl text-left bg-white border transition shadow-2xs cursor-pointer ${
            selectedStatus === "resolved" || selectedStatus === "closed"
              ? "border-blue-500 ring-2 ring-blue-500/10"
              : "border-slate-200/80 hover:border-slate-300"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Resolved & Closed
            </span>
            <IconCheckCircle className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.resolved + metrics.closed}
            </span>
            <span className="text-[11px] text-blue-700 font-medium font-mono">
              {resolutionRate}% resolution rate
            </span>
          </div>
        </button>
      </div>

      {/* Segmented Status Pill Navigation */}
      <div className="flex items-center gap-1.5 p-1 rounded-xl bg-slate-100/80 border border-slate-200/80 overflow-x-auto">
        {[
          { id: "all", label: "All Tickets", count: metrics.total },
          { id: "open", label: "Open", count: metrics.open },
          { id: "in_progress", label: "In Progress", count: metrics.inProgress },
          { id: "resolved", label: "Resolved", count: metrics.resolved },
          { id: "closed", label: "Closed", count: metrics.closed },
        ].map((tab) => {
          const isActive = selectedStatus === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedStatus(tab.id)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                isActive
                  ? "bg-white text-slate-900 shadow-2xs border border-slate-200/80"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/50"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`text-[10px] font-mono px-1.5 py-0.2 rounded-full ${
                  isActive
                    ? "bg-slate-900 text-white"
                    : "bg-slate-200/70 text-slate-600"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter and Search Bar */}
      <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-wrap">
          {/* Search Box */}
          <div className="flex-1 min-w-[240px] relative">
            <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by ticket number, subject, user, email, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-1.5 bg-slate-50/60 border border-slate-200 rounded-lg text-xs font-medium placeholder:text-slate-400 outline-none focus:bg-white focus:ring-1 focus:ring-slate-400 focus:border-slate-400 transition"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer"
                title="Clear search"
              >
                ✕
              </button>
            )}
          </div>

          {/* Priority Filter */}
          <div className="flex items-center gap-1.5">
            <select
              value={selectedPriority}
              onChange={(e) => setSelectedPriority(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50/60 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
            >
              <option value="all">All Priorities</option>
              <option value="urgent">Urgent</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
          </div>

          {/* Category Filter */}
          <div className="flex items-center gap-1.5">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50/60 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
            >
              <option value="all">All Categories</option>
              <option value="whatsapp_api">WhatsApp Cloud API</option>
              <option value="billing">Billing & Invoices</option>
              <option value="campaign">Marketing Campaigns</option>
              <option value="technical">Technical & Webhooks</option>
              <option value="account">Account Access</option>
              <option value="feature_request">Feature Requests</option>
              <option value="general">General Support</option>
              <option value="other">Other Inquiries</option>
            </select>
          </div>

          {/* Staff Assignment Filter */}
          <div className="flex items-center gap-1.5">
            <select
              value={selectedAssignee}
              onChange={(e) => setSelectedAssignee(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50/60 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
            >
              <option value="all">All Assignments</option>
              <option value="unassigned">Unassigned Only</option>
              {currentAdmin && (
                <option value={currentAdmin.id}>Assigned to Me</option>
              )}
            </select>
          </div>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer shrink-0 border border-slate-200/80"
              title="Reset all search and filter parameters"
            >
              <IconReset className="w-3.5 h-3.5" />
              <span>Reset Filters</span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 pt-1 border-t border-slate-100">
          <span>
            Displaying <strong className="font-semibold text-slate-800">{tickets.length}</strong> matching tickets
          </span>
          {hasActiveFilters && (
            <span className="text-emerald-700 font-medium">Filtered Results</span>
          )}
        </div>
      </div>

      {/* Tickets Table */}
      <div className="rounded-xl bg-white border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/80 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Ticket & Priority</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Subject & Preview</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assigned Staff</th>
                <th className="px-4 py-3 text-center">Replies</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-16 text-center">
                    <div className="max-w-xs mx-auto space-y-2">
                      <div className="h-10 w-10 mx-auto rounded-full bg-slate-100 text-slate-400 flex items-center justify-center">
                        <IconMessageSquare className="w-5 h-5" />
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        No support tickets found
                      </p>
                      <p className="text-xs text-slate-500">
                        {hasActiveFilters
                          ? "No tickets match your active filter criteria. Try adjusting your search query or reset the filters."
                          : "There are currently no tickets submitted by customers."}
                      </p>
                      {hasActiveFilters && (
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={handleResetFilters}
                            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition shadow-2xs cursor-pointer inline-flex items-center gap-1.5"
                          >
                            <IconReset className="w-3.5 h-3.5" />
                            <span>Reset Filters</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                tickets.map((t) => {
                  const isUrgent = t.priority === "urgent";
                  const isHigh = t.priority === "high";

                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer group"
                      onClick={() => handleOpenTicket(t)}
                    >
                      {/* Ticket Code & Priority */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-xs text-slate-900">
                              {t.ticketNumber}
                            </span>
                            <CopyIconButton
                              text={t.ticketNumber}
                              label={t.ticketNumber}
                              copiedField={copiedField}
                              onCopy={handleCopy}
                            />
                          </div>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              isUrgent
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : isHigh
                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                : t.priority === "medium"
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            {isUrgent && (
                              <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
                            )}
                            {t.priority}
                          </span>
                        </div>
                      </td>

                      {/* Requester Profile */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200 flex items-center justify-center font-semibold text-xs shrink-0">
                            {getInitials(t.requesterName, t.requesterEmail)}
                          </div>
                          <div className="truncate max-w-[170px]">
                            <span className="font-semibold text-slate-900 block truncate group-hover:text-emerald-700 transition-colors">
                              {t.requesterName}
                            </span>
                            <span className="text-[11px] text-slate-400 block truncate font-mono">
                              {t.requesterEmail}
                            </span>
                            {t.requesterPhone && (
                              <span className="text-[10px] text-slate-500 block truncate font-mono mt-0.5">
                                {t.requesterPhone}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Subject, Category & Description Preview */}
                      <td className="px-4 py-3.5">
                        <div className="space-y-1 max-w-[280px]">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-semibold uppercase tracking-wider bg-slate-100 text-slate-600 border border-slate-200/70 shrink-0">
                              {t.category.replace(/_/g, " ")}
                            </span>
                            {t.tag && (
                              <span className="inline-block px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider bg-emerald-50 text-emerald-800 border border-emerald-200 shrink-0">
                                {t.tag}
                              </span>
                            )}
                            <span
                              className="font-semibold text-slate-900 truncate block text-xs"
                              title={t.subject}
                            >
                              {t.subject}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate line-clamp-1 leading-normal">
                            {t.description}
                          </p>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase border ${
                            t.status === "open"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                              : t.status === "in_progress"
                              ? "bg-amber-50 text-amber-700 border-amber-200/70"
                              : t.status === "resolved"
                              ? "bg-blue-50 text-blue-700 border-blue-200/70"
                              : "bg-slate-100 text-slate-600 border-slate-200/70"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              t.status === "open"
                                ? "bg-emerald-500"
                                : t.status === "in_progress"
                                ? "bg-amber-500"
                                : t.status === "resolved"
                                ? "bg-blue-500"
                                : "bg-slate-400"
                            }`}
                          />
                          <span>{t.status.replace(/_/g, " ")}</span>
                        </span>
                      </td>

                      {/* Assigned Staff */}
                      <td className="px-4 py-3.5">
                        {t.assigneeName ? (
                          <div className="flex items-center gap-1.5">
                            <span className="h-5 w-5 rounded-full bg-blue-100 text-blue-800 text-[10px] font-bold flex items-center justify-center shrink-0">
                              {getInitials(t.assigneeName, t.assigneeEmail || undefined)}
                            </span>
                            <span className="font-semibold text-slate-800 text-xs truncate max-w-[110px]">
                              {t.assigneeName}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] font-medium text-slate-400 px-1.5 py-0.5 rounded bg-slate-50 border border-slate-200/60 italic">
                            Unassigned
                          </span>
                        )}
                      </td>

                      {/* Replies Count */}
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px] font-semibold">
                          <IconMessageSquare className="w-3 h-3 text-slate-400" />
                          {t.messageCount}
                        </span>
                      </td>

                      {/* Created At */}
                      <td className="px-4 py-3.5 text-slate-500 text-[11px] whitespace-nowrap font-mono">
                        {new Date(t.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>

                      {/* Action Button */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenTicket(t);
                          }}
                          className="px-2.5 py-1 rounded-md border border-slate-200/90 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs transition cursor-pointer shadow-2xs inline-flex items-center gap-1 group-hover:border-emerald-300 group-hover:text-emerald-700"
                        >
                          <span>Manage</span>
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="w-3.5 h-3.5"
                          >
                            <path
                              fillRule="evenodd"
                              d="M8.22 5.22a.75.75 0 0 1 1.06 0l4.25 4.25a.75.75 0 0 1 0 1.06l-4.25 4.25a.75.75 0 0 1-1.06-1.06L11.94 10 8.22 6.28a.75.75 0 0 1 0-1.06Z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ticket Detail & Handling Slide-over Workspace Drawer */}
      {activeTicket && (
        <TicketDetailDrawer
          key={activeTicket.id}
          ticket={activeTicket}
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          onTicketUpdated={handleTicketUpdated}
        />
      )}
    </div>
  );
}
