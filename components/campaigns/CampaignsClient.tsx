"use client";

import React, { useState, useMemo, useTransition } from "react";
import Link from "next/link";
import { type Campaign, type Contact, type BusinessCredential } from "@/lib/db/schema";
import { formatMessagingTier } from "@/lib/meta/constants";
import { type CampaignWithStats } from "@/lib/db/queries/campaigns";
import CampaignProgressModal from "./CampaignProgressModal";
import DeleteCampaignModal from "./DeleteCampaignModal";
import {
  deleteCampaignAction,
  toggleCampaignStatusAction,
} from "@/app/(dashboard)/campaigns/actions";

export interface CampaignsClientProps {
  initialCampaigns: CampaignWithStats[] | Campaign[];
  contacts: Contact[];
  credential?: BusinessCredential | null;
  basePath?: string;
}

export default function CampaignsClient({
  initialCampaigns,
  contacts,
  credential,
  basePath = "/campaigns",
}: CampaignsClientProps) {
  const [campaignsList, setCampaignsList] = useState<CampaignWithStats[]>(
    initialCampaigns as CampaignWithStats[]
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  // Modal State for Progress Monitoring
  const [monitoringCampaign, setMonitoringCampaign] = useState<Campaign | null>(null);

  // Modal State for Delete Confirmation
  const [deletingCampaign, setDeletingCampaign] = useState<Campaign | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Toast Notification
  const [toastMessage, setToastMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [isPending, startTransition] = useTransition();

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ type, text });
    setTimeout(() => setToastMessage(null), 4000);
  };

  // Sync when initialCampaigns changes
  React.useEffect(() => {
    setCampaignsList(initialCampaigns as CampaignWithStats[]);
  }, [initialCampaigns]);

  // Filtered campaigns
  const filteredCampaigns = useMemo(() => {
    return campaignsList.filter((c) => {
      const matchesSearch =
        !searchQuery.trim() ||
        c.name.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === "all" || c.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [campaignsList, searchQuery, statusFilter]);

  // Aggregate statistics
  const stats = useMemo(() => {
    let totalMessages = 0;
    let totalSent = 0;
    let totalDelivered = 0;
    let totalRead = 0;
    let totalFailed = 0;

    let activeCount = 0;
    let pendingCount = 0;
    let completedCount = 0;
    let failedCount = 0;

    for (const c of campaignsList) {
      if (c.status === "active") activeCount++;
      else if (c.status === "pending") pendingCount++;
      else if (c.status === "completed") completedCount++;
      else if (c.status === "failed") failedCount++;

      if (c.stats) {
        totalMessages += c.stats.total || 0;
        totalSent += c.stats.sent || 0;
        totalDelivered += c.stats.delivered || 0;
        totalRead += c.stats.read || 0;
        totalFailed += c.stats.failed || 0;
      }
    }

    const totalDispatched = totalSent + totalDelivered + totalRead;
    const confirmedDelivered = totalDelivered + totalRead;
    const overallDeliveryRate =
      totalDispatched > 0 ? Math.round((confirmedDelivered / totalDispatched) * 100) : 0;
    const overallReadRate =
      confirmedDelivered > 0 ? Math.round((totalRead / confirmedDelivered) * 100) : 0;

    return {
      activeCount,
      pendingCount,
      completedCount,
      failedCount,
      totalMessages,
      totalDispatched,
      totalSent,
      totalDelivered: confirmedDelivered,
      totalRead,
      totalFailed,
      overallDeliveryRate,
      overallReadRate,
    };
  }, [campaignsList]);

  const handleConfirmDelete = async () => {
    if (!deletingCampaign) return;
    setIsDeleting(true);
    try {
      const res = await deleteCampaignAction(deletingCampaign.id);
      if (!res.success) {
        showToast(res.error || "Failed to delete campaign.", "error");
      } else {
        setCampaignsList((prev) => prev.filter((c) => c.id !== deletingCampaign.id));
        showToast("Campaign deleted successfully.");
        setDeletingCampaign(null);
      }
    } catch {
      showToast("An unexpected error occurred.", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const handleToggleStatus = (campaign: Campaign) => {
    const nextStatus: Campaign["status"] =
      campaign.status === "active" ? "inactive" : "active";

    startTransition(async () => {
      const res = await toggleCampaignStatusAction(campaign.id, nextStatus);
      if (!res.success) {
        showToast(res.error || "Failed to update campaign status.", "error");
      } else if (res.data) {
        const updated = res.data;
        setCampaignsList((prev) =>
          prev.map((c) =>
            c.id === updated.id
              ? {
                  ...c,
                  status: updated.status,
                }
              : c
          )
        );
        showToast(
          `Campaign marked as ${nextStatus === "active" ? "Active" : "Paused"}.`
        );
      }
    });
  };

  const getStatusBadge = (campaign: CampaignWithStats) => {
    const cStats = campaign.stats;
    const dispatched = cStats ? (cStats.sent + cStats.delivered + cStats.read) : 0;
    const isCompleted =
      campaign.status === "completed" ||
      (cStats && cStats.total > 0 && cStats.pending === 0 && cStats.total === (dispatched + cStats.failed));

    if (campaign.status === "active") {
      const progressPct =
        cStats && cStats.total > 0
          ? Math.min(100, Math.round(((dispatched + cStats.failed) / cStats.total) * 100))
          : 0;

      return (
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-ping" />
            <span>Running</span>
          </span>
          {cStats && cStats.total > 0 && (
            <div className="w-28 space-y-1">
              <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                <span>{dispatched}/{cStats.total}</span>
                <span>{progressPct}%</span>
              </div>
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            </div>
          )}
        </div>
      );
    }

    if (isCompleted) {
      return (
        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
            <svg className="w-3 h-3 text-sky-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
            </svg>
            <span>Completed</span>
          </span>
          {cStats && cStats.total > 0 && (
            <p className="text-[10px] text-slate-400 font-medium">
              {dispatched} dispatched ({cStats.deliveryRate}% delivered)
            </p>
          )}
        </div>
      );
    }

    if (campaign.status === "pending") {
      return (
        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <svg className="w-3 h-3 text-amber-600 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <circle cx="12" cy="12" r="9" strokeWidth={2} />
              <polyline points="12 7 12 12 15 15" strokeWidth={2} />
            </svg>
            <span>Scheduled</span>
          </span>
          {campaign.scheduledAt && (
            <p className="text-[10px] text-slate-400">
              {new Date(campaign.scheduledAt).toLocaleDateString()}
            </p>
          )}
        </div>
      );
    }

    if (campaign.status === "failed") {
      return (
        <div className="space-y-0.5">
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            <span>Failed</span>
          </span>
          {cStats && cStats.failed > 0 && (
            <p className="text-[10px] text-rose-500 font-medium">
              {cStats.failed} failed
            </p>
          )}
        </div>
      );
    }

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-slate-100 text-slate-600 border border-slate-200">
        <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
        <span>Paused</span>
      </span>
    );
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-200">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-3 rounded-xl shadow-xl border text-xs font-semibold animate-in slide-in-from-bottom-3 duration-200 ${
            toastMessage.type === "success"
              ? "bg-[#075e54] text-white border-emerald-600 shadow-xl"
              : "bg-rose-600 text-white border-rose-700"
          }`}
        >
          {toastMessage.type === "success" ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-emerald-300"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
                clipRule="evenodd"
              />
            </svg>
          ) : (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-white"
            >
              <path
                fillRule="evenodd"
                d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-8-5a.75.75 0 01.75.75v4.5a.75.75 0 01-1.5 0v-4.5A.75.75 0 0110 5zm0 10a1 1 0 100-2 1 1 0 000 2z"
                clipRule="evenodd"
              />
            </svg>
          )}
          <span>{toastMessage.text}</span>
        </div>
      )}

      {/* Top Banner Card with Header and Primary Action */}
      <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-xl font-bold text-emerald-950 tracking-tight">
                Broadcast Campaigns
              </h2>
              <span className="px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/70">
                {campaignsList.length} Total
              </span>
            </div>
            <p className="text-sm text-slate-600 mt-1 max-w-xl leading-relaxed">
              Create, schedule, and analyze targeted WhatsApp broadcast campaigns to engage your customer audience.
            </p>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={`${basePath}/new`}
              className="inline-flex items-center gap-2 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white font-semibold px-4 py-2.5 text-sm shadow-xs transition-all cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4"
              >
                <path d="M10.75 4.75a.75.75 0 00-1.5 0v4.5h-4.5a.75.75 0 000 1.5h4.5v4.5a.75.75 0 001.5 0v-4.5h4.5a.75.75 0 000-1.5h-4.5v-4.5z" />
              </svg>
              <span>Create Campaign</span>
            </Link>
          </div>
        </div>

        {/* Minimalist Key Metric Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          {/* Card 1: Active Broadcasts */}
          <div className="p-4 rounded-lg bg-slate-50/70 border border-slate-200/80 space-y-1.5">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-600">
              <span>Active / Running</span>
              {stats.activeCount > 0 && (
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              )}
            </div>
            <div className="text-2xl font-bold text-emerald-950 tracking-tight font-mono">
              {stats.activeCount}
            </div>
            <p className="text-xs text-slate-500">
              {stats.pendingCount} scheduled / queued
            </p>
          </div>

          {/* Card 2: Total Messages Dispatched */}
          <div className="p-4 rounded-lg bg-slate-50/70 border border-slate-200/80 space-y-1.5">
            <div className="text-xs font-semibold text-slate-600">
              Total Messages Dispatched
            </div>
            <div className="text-2xl font-bold text-[#075e54] tracking-tight font-mono">
              {stats.totalDispatched.toLocaleString()}
            </div>
            <p className="text-xs text-slate-500">
              Across {campaignsList.length} campaigns
            </p>
          </div>

          {/* Card 3: Overall Delivery Rate */}
          <div className="p-4 rounded-lg bg-slate-50/70 border border-slate-200/80 space-y-1.5">
            <div className="text-xs font-semibold text-slate-600">
              Delivery Success Rate
            </div>
            <div className="text-2xl font-bold text-teal-700 tracking-tight font-mono">
              {stats.overallDeliveryRate}%
            </div>
            <p className="text-xs text-slate-500">
              {stats.totalDelivered.toLocaleString()} confirmed delivered
            </p>
          </div>

          {/* Card 4: Read Rate / Engagement */}
          <div className="p-4 rounded-lg bg-slate-50/70 border border-slate-200/80 space-y-1.5">
            <div className="text-xs font-semibold text-slate-600">
              Read / Open Rate
            </div>
            <div className="text-2xl font-bold text-emerald-800 tracking-tight font-mono">
              {stats.overallReadRate}%
            </div>
            <p className="text-xs text-slate-500">
              {stats.totalRead.toLocaleString()} read receipts
            </p>
          </div>
        </div>
      </div>

      {/* Main Campaign List Section */}
      <div className="rounded-xl bg-white border border-slate-200/90 shadow-xs p-5 sm:p-6 space-y-4">
        {/* Search & Filter Toolbar */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="relative w-full sm:w-80">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
                clipRule="evenodd"
              />
            </svg>
            <input
              type="text"
              placeholder="Search campaigns by name..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2 rounded-lg border border-slate-200 bg-slate-50/60 text-sm text-emerald-950 placeholder:text-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/10 focus:border-emerald-600 transition-all font-normal"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0">
            {[
              { label: "All", val: "all", count: campaignsList.length },
              { label: "Active", val: "active", count: stats.activeCount },
              { label: "Completed", val: "completed", count: stats.completedCount },
              { label: "Pending", val: "pending", count: stats.pendingCount },
              { label: "Paused", val: "inactive" },
            ].map((f) => (
              <button
                key={f.val}
                type="button"
                onClick={() => setStatusFilter(f.val)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  statusFilter === f.val
                    ? "bg-[#075e54] text-white shadow-xs"
                    : "bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-900"
                }`}
              >
                {f.label}
                {typeof f.count === "number" && f.count > 0 && ` (${f.count})`}
              </button>
            ))}
          </div>
        </div>

        {/* Campaign List Table or Empty State */}
        {filteredCampaigns.length === 0 ? (
          <div className="p-10 rounded-xl border-2 border-dashed border-slate-200 text-center space-y-3">
            <div className="h-11 w-11 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto shadow-2xs">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="w-5 h-5"
              >
                <path d="m3 11 18-5v12L3 13v-2z" />
                <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-800">
                {searchQuery || statusFilter !== "all"
                  ? "No campaigns found matching filter"
                  : "No campaigns created yet"}
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mt-0.5">
                Launch targeted WhatsApp campaigns to engage leads and existing customers.
              </p>
            </div>
            <div>
              <Link
                href={`${basePath}/new`}
                className="inline-flex items-center gap-2 rounded-lg bg-[#075e54] hover:bg-[#064e46] text-white font-semibold px-4 py-2.5 text-xs shadow-xs transition-all cursor-pointer"
              >
                <span>Create Your First Campaign</span>
              </Link>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-lg border border-slate-200/90">
            <table className="w-full text-left text-xs text-slate-600">
              <thead className="bg-slate-50/80 text-emerald-950 font-bold border-b border-slate-200/80">
                <tr>
                  <th className="px-4 py-3">Campaign</th>
                  <th className="px-4 py-3">Status & Progress</th>
                  <th className="px-4 py-3">Delivery Breakdown</th>
                  <th className="px-4 py-3">Audience & Target</th>
                  <th className="px-4 py-3">Schedule</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {filteredCampaigns.map((c) => {
                  const categories = Array.isArray(c.category)
                    ? (c.category as string[])
                    : [];

                  const cStats = c.stats;

                  return (
                    <tr
                      key={c.id}
                      className="hover:bg-emerald-50/20 transition-colors group"
                    >
                      {/* Campaign Name & Created Date */}
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-emerald-950 text-sm truncate max-w-[200px]">
                          {c.name}
                        </div>
                        <span className="text-xs text-slate-500">
                          Created {new Date(c.createdAt).toLocaleDateString()}
                        </span>
                      </td>

                      {/* Status & Progress Bar */}
                      <td className="px-4 py-3.5">
                        {getStatusBadge(c)}
                      </td>

                      {/* Delivery Breakdown Pills */}
                      <td className="px-4 py-3.5">
                        {cStats && cStats.total > 0 ? (
                          <div className="flex flex-wrap gap-1.5 items-center">
                            <span
                              title="Sent messages"
                              className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-xs font-semibold font-mono"
                            >
                              Sent: {cStats.sent}
                            </span>
                            <span
                              title="Delivered receipts"
                              className="px-2 py-0.5 rounded-md bg-sky-50 text-sky-700 border border-sky-200/70 text-xs font-semibold font-mono"
                            >
                              Deliv: {cStats.delivered}
                            </span>
                            <span
                              title="Read receipts"
                              className="px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 border border-indigo-200/70 text-xs font-semibold font-mono"
                            >
                              Read: {cStats.read}
                            </span>
                            {cStats.failed > 0 && (
                              <span
                                title="Delivery failures"
                                className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200/70 text-xs font-bold font-mono"
                              >
                                Fail: {cStats.failed}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs italic">
                            No dispatch records yet
                          </span>
                        )}
                      </td>

                      {/* Audience Filters */}
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap gap-1.5 items-center max-w-xs">
                          {categories.length > 0 ? (
                            categories.map((cat) => (
                              <span
                                key={cat}
                                className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium"
                              >
                                {cat}
                              </span>
                            ))
                          ) : (
                            <span className="text-xs text-slate-500 font-medium">
                              All Contacts
                            </span>
                          )}
                          {c.gender && c.gender !== "all" && (
                            <span className="px-2 py-0.5 rounded-md bg-purple-50 text-purple-700 border border-purple-100 text-xs font-medium capitalize">
                              {c.gender}
                            </span>
                          )}
                          <span className="text-xs text-slate-500 font-mono">
                            • {c.dailyLimit}/day
                          </span>
                        </div>
                      </td>

                      {/* Schedule info */}
                      <td className="px-4 py-3.5 text-xs text-slate-600 whitespace-nowrap">
                        {c.scheduledAt ? (
                          <div className="space-y-0.5">
                            <span className="font-medium text-slate-800">
                              {new Date(c.scheduledAt).toLocaleDateString()}
                            </span>
                            <p className="text-xs text-slate-500 font-mono">
                              {new Date(c.scheduledAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">Immediate</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {/* Progress Modal Button */}
                          <button
                            type="button"
                            onClick={() => setMonitoringCampaign(c)}
                            title="View Broadcast Logs & Progress"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 hover:border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-all cursor-pointer shadow-2xs"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-3.5 h-3.5 text-emerald-600"
                            >
                              <path d="M10 2a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 2zM10 15a.75.75 0 01.75.75v1.5a.75.75 0 01-1.5 0v-1.5A.75.75 0 0110 15zM4.22 4.22a.75.75 0 011.06 0l1.06 1.06a.75.75 0 01-1.06 1.06L4.22 5.28a.75.75 0 010-1.06zM13.66 13.66a.75.75 0 011.06 0l1.06 1.06a.75.75 0 01-1.06 1.06l-1.06-1.06a.75.75 0 010-1.06zM2 10a.75.75 0 01.75-.75h1.5a.75.75 0 010 1.5h-1.5A.75.75 0 012 10zM15 10a.75.75 0 01.75-.75h1.5a.75.75 0 010 1.5h-1.5A.75.75 0 0115 10zM4.22 15.78a.75.75 0 010-1.06l1.06-1.06a.75.75 0 011.06 1.06l-1.06 1.06a.75.75 0 01-1.06 0zM13.66 6.34a.75.75 0 010-1.06l1.06-1.06a.75.75 0 111.06 1.06l-1.06 1.06a.75.75 0 01-1.06 0z" />
                            </svg>
                            <span>Logs</span>
                          </button>

                          {/* Pause / Resume Button */}
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(c)}
                            title={
                              c.status === "active" ? "Pause Broadcast" : "Resume Broadcast"
                            }
                            className={`p-1.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                              c.status === "active"
                                ? "border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100"
                                : "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            }`}
                          >
                            {c.status === "active" ? (
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            ) : (
                              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                            )}
                          </button>

                          {/* Edit Link */}
                          <Link
                            href={`${basePath}/${c.id}/edit`}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer inline-flex items-center justify-center"
                            title="Edit Campaign"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-3.5 h-3.5"
                            >
                              <path d="M5.433 13.917l1.262-3.155A4 4 0 017.58 9.42l6.92-6.918a2.121 2.121 0 013 3l-6.92 6.918c-.383.383-.84.685-1.343.886l-3.154 1.262a.5.5 0 01-.65-.65z" />
                              <path d="M3.5 5.75c0-.69.56-1.25 1.25-1.25H10A.75.75 0 0010 3H4.75A2.75 2.75 0 002 5.75v9.5A2.75 2.75 0 004.75 18h9.5A2.75 2.75 0 0017 15.25V10a.75.75 0 00-1.5 0v5.25c0 .69-.56 1.25-1.25 1.25h-9.5c-.69 0-1.25-.56-1.25-1.25v-9.5z" />
                            </svg>
                          </Link>

                          {/* Delete Action */}
                          <button
                            type="button"
                            onClick={() => setDeletingCampaign(c)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Campaign"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-3.5 h-3.5"
                            >
                              <path
                                fillRule="evenodd"
                                d="M8.75 1A2.75 2.75 0 006 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 10.23 1.482l.149-.022.841 10.518A2.75 2.75 0 007.596 19h4.807a2.75 2.75 0 002.742-2.53l.841-10.52.149.023a.75.75 0 00.23-1.482A41.03 41.03 0 0014 4.193V3.75A2.75 2.75 0 0011.25 1h-2.5zM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4zM8.58 7.72a.75.75 0 00-1.5.06l.3 7.5a.75.75 0 101.5-.06l-.3-7.5zm4.34.06a.75.75 0 10-1.5-.06l-.3 7.5a.75.75 0 101.5.06l.3-7.5z"
                                clipRule="evenodd"
                              />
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
        )}
      </div>

      {/* Campaign Live Progress & Message Logs Modal */}
      <CampaignProgressModal
        isOpen={Boolean(monitoringCampaign)}
        onClose={() => setMonitoringCampaign(null)}
        campaign={monitoringCampaign}
        onStatusChange={() => {
          if (monitoringCampaign) {
            setCampaignsList((prev) =>
              prev.map((c) =>
                c.id === monitoringCampaign.id ? { ...c, status: "active" } : c
              )
            );
          }
        }}
      />

      {/* Campaign Delete Confirmation Modal */}
      <DeleteCampaignModal
        isOpen={Boolean(deletingCampaign)}
        onClose={() => {
          if (!isDeleting) setDeletingCampaign(null);
        }}
        onConfirm={handleConfirmDelete}
        campaign={deletingCampaign}
        isDeleting={isDeleting}
      />
    </div>
  );
}
