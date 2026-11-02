"use client";

import React, { useState } from "react";
import type { EmailLog } from "@/lib/db/schema/emails";

interface EmailLogDetailModalProps {
  log: EmailLog | null;
  isOpen: boolean;
  onClose: () => void;
}

export function EmailLogDetailModal({ log, isOpen, onClose }: EmailLogDetailModalProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!isOpen || !log) return null;

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const isFailed = log.status === "failed";
  const formattedDate = new Date(log.createdAt).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white rounded-2xl shadow-2xl border border-slate-200/80 overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
                isFailed
                  ? "bg-rose-50 border-rose-200 text-rose-600"
                  : "bg-emerald-50 border-emerald-200 text-emerald-600"
              }`}
            >
              {isFailed ? (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" x2="12" y1="8" y2="12" />
                  <line x1="12" x2="12.01" y1="16" y2="16" />
                </svg>
              ) : (
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                  <polyline points="22 4 12 14.01 9 11.01" />
                </svg>
              )}
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 tracking-tight">
                Email Dispatch Details
              </h2>
              <p className="text-xs text-slate-500 font-mono mt-0.5">
                ID: {log.id}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
          >
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Status & Timing Banner */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Delivery Status
              </span>
              <div className="mt-1 flex items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold uppercase tracking-wider border ${
                    isFailed
                      ? "bg-rose-50 text-rose-700 border-rose-200"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200"
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${isFailed ? "bg-rose-500" : "bg-emerald-500"}`} />
                  {log.status === "sent" ? "Delivered" : "Failed"}
                </span>
                {log.sentAt && (
                  <span className="text-xs text-slate-500">
                    at {new Date(log.sentAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
                  </span>
                )}
              </div>
            </div>

            <div className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-50/50">
              <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider block">
                Dispatched Timestamp
              </span>
              <p className="mt-1 text-xs font-medium text-slate-800">
                {formattedDate}
              </p>
            </div>
          </div>

          {/* Failure Error Message Box */}
          {isFailed && log.errorMessage && (
            <div className="p-4 rounded-xl border border-rose-200 bg-rose-50/60">
              <div className="flex items-center justify-between mb-1.5">
                <div className="flex items-center gap-2 text-rose-800 text-xs font-bold">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" x2="12" y1="8" y2="12" />
                    <line x1="12" x2="12.01" y1="16" y2="16" />
                  </svg>
                  <span>SMTP Delivery Failure Diagnostics</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopy(log.errorMessage || "", "error")}
                  className="text-[11px] text-rose-700 hover:text-rose-900 font-semibold flex items-center gap-1 transition"
                >
                  {copiedKey === "error" ? "Copied" : "Copy error"}
                </button>
              </div>
              <p className="text-xs font-mono text-rose-900 bg-white/70 p-3 rounded-lg border border-rose-200/70 whitespace-pre-wrap break-all leading-relaxed">
                {log.errorMessage}
              </p>
            </div>
          )}

          {/* Delivery Coordinates */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Message Coordinates
            </h3>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200/80 overflow-hidden bg-white">
              {/* Recipient Email */}
              <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs text-slate-500 font-medium">Recipient email</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-900 select-all font-mono">
                    {log.recipientEmail}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(log.recipientEmail, "email")}
                    className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
                    title="Copy recipient email"
                  >
                    {copiedKey === "email" ? (
                      <span className="text-[10px] text-emerald-600 font-semibold">Copied</span>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-3.5 h-3.5">
                        <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {/* Subject */}
              <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs text-slate-500 font-medium">Subject line</span>
                <span className="text-xs font-semibold text-slate-900 sm:text-right max-w-sm">
                  {log.subject}
                </span>
              </div>

              {/* Category & Milestone */}
              <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs text-slate-500 font-medium">Category & milestone</span>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border border-slate-200">
                    {log.category.replace(/_/g, " ")}
                  </span>
                  {log.milestone && (
                    <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                      {log.milestone.replace(/_/g, " ")}
                    </span>
                  )}
                </div>
              </div>

              {/* Linked User ID */}
              {log.recipientUserId && (
                <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 font-medium">Linked tenant user ID</span>
                  <span className="text-xs font-mono text-slate-700 select-all">
                    {log.recipientUserId}
                  </span>
                </div>
              )}

              {/* Admin Sender ID */}
              {log.senderAdminId && (
                <div className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <span className="text-xs text-slate-500 font-medium">Initiating administrator ID</span>
                  <span className="text-xs font-mono text-slate-700 select-all">
                    {log.senderAdminId}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Contextual Metadata JSON */}
          {log.metadata && Object.keys(log.metadata).length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Dispatch Metadata & Audit Context
                </h3>
                <button
                  type="button"
                  onClick={() => handleCopy(JSON.stringify(log.metadata, null, 2), "meta")}
                  className="text-[11px] text-slate-500 hover:text-slate-800 font-semibold flex items-center gap-1 transition"
                >
                  {copiedKey === "meta" ? "Copied" : "Copy JSON"}
                </button>
              </div>
              <pre className="p-3.5 rounded-xl border border-slate-200/80 bg-slate-900 text-slate-100 text-[11px] font-mono overflow-x-auto leading-relaxed">
                {JSON.stringify(log.metadata, null, 2)}
              </pre>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition shadow-2xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
