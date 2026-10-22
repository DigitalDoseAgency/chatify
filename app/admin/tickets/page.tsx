"use client";

import React, { useState, useEffect, useMemo, useTransition } from "react";
import { useAdmin } from "@/components/admin/AdminContext";
import {
  type AdminTicketDetails,
  type AdminTicketsResult,
} from "@/lib/db/queries/tickets";
import {
  type TicketStatus,
  type TicketPriority,
  type TicketCategory,
} from "@/lib/db/schema/enums";
import {
  IconSearch,
  IconReset,
  IconUsers,
  IconCheckCircle,
  IconMessageSquare,
  getInitials,
} from "@/components/admin/AdminShell";
import TicketDetailDrawer from "./_components/TicketDetailDrawer";
import TicketsSkeleton from "./_skeletons/tickets-skeleton";

export default function AdminTicketsPage() {
  const { user: currentAdmin, showToast } = useAdmin();

  const [tickets, setTickets] = useState<AdminTicketDetails[]>([]);
  const [metrics, setMetrics] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    closed: 0,
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, startRefresh] = useTransition();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("all");
  const [selectedPriority, setSelectedPriority] = useState<string>("all");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [selectedAssignee, setSelectedAssignee] = useState<string>("all");

  // Selected ticket for drawer
  const [activeTicket, setActiveTicket] = useState<AdminTicketDetails | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Fetch tickets from API
  const fetchTickets = async () => {
    try {
      const params = new URLSearchParams();
      if (searchQuery.trim()) params.set("search", searchQuery.trim());
      if (selectedStatus !== "all") params.set("status", selectedStatus);
      if (selectedPriority !== "all") params.set("priority", selectedPriority);
      if (selectedCategory !== "all") params.set("category", selectedCategory);
      if (selectedAssignee !== "all") params.set("assignedFilter", selectedAssignee);
      params.set("pageSize", "100");

      const res = await fetch(`/api/admin/tickets?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        setTickets(json.data || []);
        if (json.metrics) {
          setMetrics(json.metrics);
        }
      } else {
        showToast(json.error || "Failed to load tickets", "error");
      }
    } catch (err) {
      console.error("Error fetching admin tickets:", err);
      showToast("Network error loading tickets", "error");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchTickets();
  }, [selectedStatus, selectedPriority, selectedCategory, selectedAssignee]);

  // Debounced search
  useEffect(() => {
    const timer = setTimeout(() => {
      fetchTickets();
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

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

    // Refresh metrics
    startRefresh(() => {
      fetchTickets();
    });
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
      link.setAttribute("download", `admin-support-tickets-${new Date().toISOString().split("T")[0]}.csv`);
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
    searchQuery ||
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
    <div className="space-y-5 animate-in fade-in-50 duration-200">
      {/* Executive Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-1">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Customer Support Tickets
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Triage customer inquiries, respond to tickets, and assign priority escalation queues.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200/90 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition shadow-2xs cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-slate-500">
              <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
              <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
            </svg>
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* 4 Top Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Tickets */}
        <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Total Tickets
            </span>
            <IconMessageSquare className="w-4 h-4 text-slate-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.total}
            </span>
            <span className="text-[11px] text-slate-400">all time</span>
          </div>
        </div>

        {/* Open Tickets (Needs Attention) */}
        <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Open Tickets
            </span>
            <span className="flex h-2 w-2 relative">
              {metrics.open > 0 && (
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75" />
              )}
              <span className={`relative inline-flex rounded-full h-2 w-2 ${metrics.open > 0 ? "bg-red-500" : "bg-slate-300"}`} />
            </span>
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.open}
            </span>
            <span className="text-[11px] font-medium text-red-600">
              {metrics.open > 0 ? "Needs triage" : "Clear"}
            </span>
          </div>
        </div>

        {/* In Progress */}
        <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              In Progress
            </span>
            <span className="w-2 h-2 rounded-full bg-amber-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.inProgress}
            </span>
            <span className="text-[11px] text-amber-600 font-medium">active handling</span>
          </div>
        </div>

        {/* Resolved & Closed */}
        <div className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
              Resolved & Closed
            </span>
            <IconCheckCircle className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold tracking-tight text-slate-900 tabular-nums">
              {metrics.resolved + metrics.closed}
            </span>
            <span className="text-[11px] text-emerald-600 font-medium font-mono">
              {resolutionRate}% resolved
            </span>
          </div>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-wrap">
          {/* Search Bar */}
          <div className="flex-1 min-w-[220px] relative">
            <IconSearch className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search by ticket code, subject, user name, email, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium placeholder:text-slate-400 outline-none focus:bg-white focus:ring-1 focus:ring-slate-400 focus:border-slate-400 transition"
            />
          </div>

          {/* Status Filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="open">Open</option>
            <option value="in_progress">In Progress</option>
            <option value="resolved">Resolved</option>
            <option value="closed">Closed</option>
          </select>

          {/* Priority Filter */}
          <select
            value={selectedPriority}
            onChange={(e) => setSelectedPriority(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
          >
            <option value="all">All Priorities</option>
            <option value="urgent">Urgent</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>

          {/* Category Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
          >
            <option value="all">All Categories</option>
            <option value="general">General</option>
            <option value="technical">Technical</option>
            <option value="billing">Billing</option>
            <option value="whatsapp_api">WhatsApp API</option>
            <option value="campaign">Campaigns</option>
            <option value="account">Account</option>
            <option value="feature_request">Feature Request</option>
            <option value="other">Other</option>
          </select>

          {/* Assignment Filter */}
          <select
            value={selectedAssignee}
            onChange={(e) => setSelectedAssignee(e.target.value)}
            className="px-2.5 py-1.5 bg-slate-50/50 border border-slate-200 rounded-lg text-xs font-medium text-slate-700 outline-none focus:bg-white cursor-pointer"
          >
            <option value="all">All Assignments</option>
            <option value="unassigned">Unassigned</option>
            {currentAdmin && (
              <option value={currentAdmin.id}>Assigned to Me</option>
            )}
          </select>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchQuery("");
                setSelectedStatus("all");
                setSelectedPriority("all");
                setSelectedCategory("all");
                setSelectedAssignee("all");
              }}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer shrink-0 border border-slate-200/80"
            >
              <IconReset className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          )}

          {/* Export CSV */}
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 transition cursor-pointer shadow-2xs shrink-0"
            title="Export filtered tickets to CSV"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5 text-slate-500">
              <path d="M10.75 2.75a.75.75 0 0 0-1.5 0v8.614L6.295 8.235a.75.75 0 1 0-1.09 1.03l4.25 4.5a.75.75 0 0 0 1.09 0l4.25-4.5a.75.75 0 0 0-1.09-1.03l-2.955 3.129V2.75Z" />
              <path d="M3.5 12.75a.75.75 0 0 0-1.5 0v2.5A2.75 2.75 0 0 0 4.75 18h10.5A2.75 2.75 0 0 0 18 15.25v-2.5a.75.75 0 0 0-1.5 0v2.5c0 .69-.56 1.25-1.25 1.25H4.75c-.69 0-1.25-.56-1.25-1.25v-2.5Z" />
            </svg>
            <span>Export CSV</span>
          </button>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 px-0.5">
          <span>
            Showing <strong className="font-semibold text-slate-800">{tickets.length}</strong> tickets
          </span>
        </div>
      </div>

      {/* Tickets Table */}
      <div className="rounded-xl bg-white border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/75 border-b border-slate-200/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">Ticket & Priority</th>
                <th className="px-4 py-3">Requester</th>
                <th className="px-4 py-3">Subject & Category</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Assigned To</th>
                <th className="px-4 py-3 text-center">Replies</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-12 text-center text-slate-400">
                    No support tickets match your filters.
                  </td>
                </tr>
              ) : (
                tickets.map((t) => {
                  const isUrgent = t.priority === "urgent";
                  const isHigh = t.priority === "high";

                  return (
                    <tr
                      key={t.id}
                      className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                      onClick={() => handleOpenTicket(t)}
                    >
                      {/* Ticket Code & Priority */}
                      <td className="px-4 py-3">
                        <div className="space-y-1">
                          <span className="font-mono font-bold text-slate-900 block">
                            {t.ticketNumber}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                              isUrgent
                                ? "bg-red-50 text-red-700 border border-red-200"
                                : isHigh
                                ? "bg-orange-50 text-orange-700 border border-orange-200"
                                : t.priority === "medium"
                                ? "bg-blue-50 text-blue-700 border border-blue-200"
                                : "bg-slate-100 text-slate-600 border border-slate-200"
                            }`}
                          >
                            {isUrgent && (
                              <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                            )}
                            {t.priority}
                          </span>
                        </div>
                      </td>

                      {/* Requester Profile */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2.5">
                          <div className="h-8 w-8 rounded-lg bg-slate-100 text-slate-700 border border-slate-200/80 flex items-center justify-center font-semibold text-xs shrink-0">
                            {getInitials(t.requesterName, t.requesterEmail)}
                          </div>
                          <div className="truncate max-w-[170px]">
                            <span className="font-semibold text-slate-900 block truncate">
                              {t.requesterName}
                            </span>
                            <span className="text-[11px] text-slate-400 block truncate font-mono">
                              {t.requesterEmail}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Subject & Category */}
                      <td className="px-4 py-3">
                        <div className="space-y-1 max-w-[280px]">
                          <span className="font-semibold text-slate-900 block truncate" title={t.subject}>
                            {t.subject}
                          </span>
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200/60 capitalize">
                            {t.category.replace(/_/g, " ")}
                          </span>
                        </div>
                      </td>

                      {/* Status */}
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold tracking-wide uppercase border ${
                            t.status === "open"
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200/60"
                              : t.status === "in_progress"
                              ? "bg-amber-50 text-amber-700 border-amber-200/60"
                              : t.status === "resolved"
                              ? "bg-purple-50 text-purple-700 border-purple-200/60"
                              : "bg-slate-100 text-slate-600 border-slate-200/60"
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full ${
                              t.status === "open"
                                ? "bg-emerald-500"
                                : t.status === "in_progress"
                                ? "bg-amber-500"
                                : t.status === "resolved"
                                ? "bg-purple-500"
                                : "bg-slate-400"
                            }`}
                          />
                          <span>{t.status.replace(/_/g, " ")}</span>
                        </span>
                      </td>

                      {/* Assigned To */}
                      <td className="px-4 py-3">
                        {t.assigneeName ? (
                          <span className="font-medium text-slate-800 text-[11px] inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                            {t.assigneeName}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px] italic">
                            Unassigned
                          </span>
                        )}
                      </td>

                      {/* Replies Count */}
                      <td className="px-4 py-3 text-center">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-mono text-[11px] font-medium">
                          <IconMessageSquare className="w-3 h-3 text-slate-400" />
                          {t.messageCount}
                        </span>
                      </td>

                      {/* Created At */}
                      <td className="px-4 py-3 text-slate-500 text-[11px] whitespace-nowrap font-mono">
                        {new Date(t.createdAt).toLocaleDateString(undefined, {
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                        })}
                      </td>

                      {/* Action */}
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleOpenTicket(t);
                          }}
                          className="px-2.5 py-1 rounded-md border border-slate-200/80 bg-white hover:bg-slate-50 text-slate-700 font-medium text-xs transition cursor-pointer shadow-2xs inline-flex items-center gap-1"
                        >
                          Manage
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

      {/* Ticket Detail & Handling Slide-over Drawer */}
      {activeTicket && (
        <TicketDetailDrawer
          ticket={activeTicket}
          isOpen={isDrawerOpen}
          onClose={() => setIsDrawerOpen(false)}
          onTicketUpdated={handleTicketUpdated}
        />
      )}
    </div>
  );
}
