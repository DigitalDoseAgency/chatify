"use client";

import React, { useState, useEffect, useTransition, useCallback } from "react";
import { type Campaign, type CampaignMessage } from "@/lib/db/schema";
import {
  getCampaignProgressAction,
  getCampaignMessagesAction,
  retryFailedCampaignMessagesAction,
  launchCampaignAction,
  toggleCampaignStatusAction,
} from "@/app/(dashboard)/campaigns/actions";
import { type CampaignProgressStats } from "@/lib/db/queries/campaign-messages";

export interface CampaignProgressModalProps {
  isOpen: boolean;
  onClose: () => void;
  campaign: Campaign | null;
  onStatusChange?: () => void;
}

export default function CampaignProgressModal({
  isOpen,
  onClose,
  campaign,
  onStatusChange,
}: CampaignProgressModalProps) {
  const [stats, setStats] = useState<CampaignProgressStats | null>(null);
  const [messages, setMessages] = useState<CampaignMessage[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isRetrying, startRetryTransition] = useTransition();
  const [isLaunching, startLaunchTransition] = useTransition();
  const [isTogglingStatus, startToggleTransition] = useTransition();
  const [toastMessage, setToastMessage] = useState<{
    text: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = (text: string, type: "success" | "error" = "success") => {
    setToastMessage({ text, type });
    setTimeout(() => setToastMessage(null), 3500);
  };

  const loadData = useCallback(async () => {
    if (!campaign) return;
    try {
      const [statsRes, msgsRes] = await Promise.all([
        getCampaignProgressAction(campaign.id),
        getCampaignMessagesAction(campaign.id, 100, 0),
      ]);

      if (statsRes.success && statsRes.data) {
        setStats(statsRes.data);
      }
      if (msgsRes.success && msgsRes.data) {
        setMessages(msgsRes.data);
      }
    } catch (err) {
      console.error("Error fetching campaign progress:", err);
    }
  }, [campaign]);

  useEffect(() => {
    if (!isOpen || !campaign) return;
    setIsLoading(true);
    loadData().finally(() => setIsLoading(false));

    // Poll every 2.5 seconds if campaign has active/processing/retrying/pending messages
    const interval = setInterval(() => {
      loadData();
    }, 2500);

    return () => clearInterval(interval);
  }, [isOpen, campaign, loadData]);

  if (!isOpen || !campaign) return null;

  const handleLaunch = () => {
    startLaunchTransition(async () => {
      const res = await launchCampaignAction(campaign.id);
      if (!res.success) {
        showToast(res.error || "Failed to launch campaign broadcast.", "error");
      } else {
        showToast(res.message || "Broadcast queued successfully!");
        loadData();
        if (onStatusChange) onStatusChange();
      }
    });
  };

  const handleRetryFailed = () => {
    startRetryTransition(async () => {
      const res = await retryFailedCampaignMessagesAction(campaign.id);
      if (!res.success) {
        showToast(res.error || "Failed to retry failed messages.", "error");
      } else {
        showToast(res.message || "Failed messages re-queued for retry!");
        loadData();
        if (onStatusChange) onStatusChange();
      }
    });
  };

  const handleToggleStatus = (nextStatus: Campaign["status"]) => {
    startToggleTransition(async () => {
      const res = await toggleCampaignStatusAction(campaign.id, nextStatus);
      if (!res.success) {
        showToast(res.error || "Failed to update campaign status.", "error");
      } else {
        showToast(
          `Campaign broadcast ${nextStatus === "active" ? "resumed" : "paused"} successfully.`
        );
        loadData();
        if (onStatusChange) onStatusChange();
      }
    });
  };

  const getStatusBadge = (status: CampaignMessage["status"]) => {
    switch (status) {
      case "sent":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Sent
          </span>
        );
      case "processing":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 animate-pulse">
            <span className="h-1.5 w-1.5 rounded-full bg-blue-500" />
            Processing
          </span>
        );
      case "retrying":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200 animate-pulse">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            Retrying
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-red-50 text-red-700 border border-red-200">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500" />
            Failed
          </span>
        );
      case "delivered":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
            <span className="h-1.5 w-1.5 rounded-full bg-teal-500" />
            Delivered
          </span>
        );
      case "read":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200">
            <span className="h-1.5 w-1.5 rounded-full bg-indigo-500" />
            Read
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
            Pending / Queued
          </span>
        );
    }
  };

  const total = stats?.total || 0;
  const sent = stats?.sent || 0;
  const delivered = stats?.delivered || 0;
  const read = stats?.read || 0;
  const processing = stats?.processing || 0;
  const retrying = stats?.retrying || 0;
  const failed = stats?.failed || 0;
  const pending = stats?.pending || 0;
  const percentage = stats?.percentage || 0;
  const dispatched = sent + delivered + read;
  const confirmedDelivered = delivered + read;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 bg-slate-900/50 backdrop-blur-xs animate-in fade-in duration-200 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-5xl my-auto rounded-3xl bg-white border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200 flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Toast Alert */}
        {toastMessage && (
          <div
            className={`absolute top-4 right-4 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl shadow-lg text-xs font-bold border animate-in slide-in-from-top-2 ${
              toastMessage.type === "success"
                ? "bg-slate-900 text-white border-slate-800"
                : "bg-red-600 text-white border-red-700"
            }`}
          >
            <span>{toastMessage.text}</span>
          </div>
        )}

        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/70">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shadow-xs">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-5 h-5"
              >
                <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-slate-900">
                  {campaign.name}
                </h3>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    campaign.status === "active"
                      ? "bg-emerald-100 text-emerald-800"
                      : campaign.status === "completed"
                        ? "bg-blue-100 text-blue-800"
                        : campaign.status === "inactive"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-700"
                  }`}
                >
                  {campaign.status === "inactive" ? "Paused" : campaign.status}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Throttled Broadcast Monitor & Real-Time Delivery Tracking
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={loadData}
              title="Refresh Data"
              className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-all cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className={`w-4 h-4 ${isLoading ? "animate-spin" : ""}`}
              >
                <path
                  fillRule="evenodd"
                  d="M15.312 11.424a5.5 5.5 0 01-9.201 2.466l-.312-.311h2.433a.75.75 0 000-1.5H3.75a.75.75 0 00-.75.75v4.482a.75.75 0 001.5 0v-2.433l.312.312a7 7 0 1011.83-3.79.75.75 0 00-1.33.824z"
                  clipRule="evenodd"
                />
              </svg>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-all cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-5 h-5"
              >
                <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Progress Bar & Percentage */}
          <div className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5">
            <div className="flex items-center justify-between mb-2">
              <div>
                <span className="text-xs font-bold text-slate-700">
                  Overall Broadcast Progress
                </span>
                <span className="text-[11px] text-slate-400 block">
                  {dispatched} of {total} messages dispatched ({confirmedDelivered} confirmed delivered)
                </span>
              </div>
              <span className="text-2xl font-black text-slate-900 font-mono">
                {percentage}%
              </span>
            </div>

            {/* Segmented Progress Bar */}
            <div className="w-full h-3 rounded-full bg-slate-200 overflow-hidden flex">
              {total > 0 && (
                <>
                  <div
                    style={{ width: `${(read / total) * 100}%` }}
                    className="bg-indigo-500 transition-all duration-500"
                    title={`Read: ${read}`}
                  />
                  <div
                    style={{ width: `${(delivered / total) * 100}%` }}
                    className="bg-teal-500 transition-all duration-500"
                    title={`Delivered: ${delivered}`}
                  />
                  <div
                    style={{ width: `${(sent / total) * 100}%` }}
                    className="bg-emerald-500 transition-all duration-500"
                    title={`Sent in transit: ${sent}`}
                  />
                  <div
                    style={{ width: `${(processing / total) * 100}%` }}
                    className="bg-blue-500 animate-pulse transition-all duration-500"
                    title={`Processing: ${processing}`}
                  />
                  <div
                    style={{ width: `${(retrying / total) * 100}%` }}
                    className="bg-amber-500 animate-pulse transition-all duration-500"
                    title={`Retrying: ${retrying}`}
                  />
                  <div
                    style={{ width: `${(failed / total) * 100}%` }}
                    className="bg-red-500 transition-all duration-500"
                    title={`Failed: ${failed}`}
                  />
                </>
              )}
            </div>

            {/* Progress Legend */}
            <div className="flex flex-wrap items-center gap-4 mt-3 text-[11px] font-medium text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-indigo-500" />
                Read ({read})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-teal-500" />
                Delivered ({delivered})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                Sent in Transit ({sent})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                Processing ({processing})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-amber-500" />
                Retrying ({retrying})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                Failed ({failed})
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-slate-300" />
                Pending ({pending})
              </span>
            </div>
          </div>

          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            <div className="p-3.5 rounded-2xl bg-white border border-slate-200">
              <span className="text-xl font-bold text-slate-900 font-mono block">
                {total}
              </span>
              <span className="text-[11px] text-slate-500 font-medium">
                Total Audience
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-emerald-50/50 border border-emerald-200/80">
              <span className="text-xl font-bold text-emerald-600 font-mono block">
                {dispatched}
              </span>
              <span className="text-[11px] text-emerald-700 font-medium">
                Total Dispatched
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-teal-50/50 border border-teal-200/80">
              <span className="text-xl font-bold text-teal-600 font-mono block">
                {confirmedDelivered}
              </span>
              <span className="text-[11px] text-teal-700 font-medium">
                Delivered Receipts
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-indigo-50/50 border border-indigo-200/80">
              <span className="text-xl font-bold text-indigo-600 font-mono block">
                {read}
              </span>
              <span className="text-[11px] text-indigo-700 font-medium">
                Read Receipts
              </span>
            </div>
            <div className="p-3.5 rounded-2xl bg-red-50/50 border border-red-200/80">
              <span className="text-xl font-bold text-red-600 font-mono block">
                {failed}
              </span>
              <span className="text-[11px] text-red-700 font-medium">
                Failed
              </span>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900 text-white">
            <div className="flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${campaign.status === "active" ? "bg-emerald-400 animate-ping" : "bg-slate-400"}`} />
              <span className="text-xs font-semibold">
                {campaign.status === "active" ? "Broadcast Active & Dispatching" : campaign.status === "inactive" ? "Broadcast Paused" : "Broadcast Dispatcher"}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {/* Pause / Resume Controls */}
              {campaign.status === "active" ? (
                <button
                  type="button"
                  onClick={() => handleToggleStatus("inactive")}
                  disabled={isTogglingStatus}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{isTogglingStatus ? "Pausing..." : "Pause Broadcast"}</span>
                </button>
              ) : campaign.status === "inactive" ? (
                <button
                  type="button"
                  onClick={() => handleToggleStatus("active")}
                  disabled={isTogglingStatus}
                  className="px-3.5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>{isTogglingStatus ? "Resuming..." : "Resume Broadcast"}</span>
                </button>
              ) : null}

              {total === 0 || campaign.status === "pending" ? (
                <button
                  type="button"
                  onClick={handleLaunch}
                  disabled={isLaunching}
                  className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isLaunching ? "Queueing Jobs..." : "🚀 Launch Broadcast Now"}
                </button>
              ) : null}

              {failed > 0 && (
                <button
                  type="button"
                  onClick={handleRetryFailed}
                  disabled={isRetrying}
                  className="px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold transition-all shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isRetrying ? "Retrying..." : `🔁 Retry Failed (${failed})`}
                </button>
              )}
            </div>
          </div>

          {/* Detailed Recipient Message Log Table */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Recipient Message Log ({messages.length})
              </h4>
              <span className="text-[10px] text-slate-400">
                Sorted by most recent activity
              </span>
            </div>

            {messages.length === 0 ? (
              <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200">
                <p className="text-xs text-slate-500">
                  No recipient messages recorded yet. Click "Launch Broadcast Now" to initialize and queue campaign recipients.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-xs text-slate-600">
                  <thead className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5">Phone Number</th>
                      <th className="px-4 py-2.5">Status</th>
                      <th className="px-4 py-2.5">Meta Message ID</th>
                      <th className="px-4 py-2.5">Retries</th>
                      <th className="px-4 py-2.5">Time</th>
                      <th className="px-4 py-2.5">Diagnostics / Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white font-mono text-[11px]">
                    {messages.map((m) => {
                      return (
                        <tr key={m.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-4 py-2.5 font-bold text-slate-900">
                            {m.customerPhoneNumber}
                          </td>
                          <td className="px-4 py-2.5 whitespace-nowrap">
                            {getStatusBadge(m.status)}
                          </td>
                          <td className="px-4 py-2.5 text-slate-500 truncate max-w-[140px]">
                            {m.metaMessageId || "—"}
                          </td>
                          <td className="px-4 py-2.5 text-slate-600">
                            {m.retryCount > 0 ? (
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 font-bold">
                                {m.retryCount}
                              </span>
                            ) : (
                              "0"
                            )}
                          </td>
                          <td className="px-4 py-2.5 text-slate-400 whitespace-nowrap text-[10px]">
                            {m.sentAt
                              ? new Date(m.sentAt).toLocaleTimeString()
                              : m.failedAt
                                ? new Date(m.failedAt).toLocaleTimeString()
                                : "—"}
                          </td>
                          <td className="px-4 py-2.5 text-red-600 font-sans text-[11px] max-w-xs truncate">
                            {m.errorMessage || "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/70 flex items-center justify-between">
          <span className="text-[11px] text-slate-400">
            Powered by BullMQ with Redis and Meta WhatsApp Cloud API
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs transition-all cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
