"use client";

import React, { useState, useEffect } from "react";
import { type AdminSubscriptionDetail } from "@/lib/db/queries/subscriptions";

export type AlertPresetType = "3_day_reminder" | "1_day_urgent" | "plan_expired" | "custom";

interface SendSubscriptionAlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  subscription: AdminSubscriptionDetail | null;
  onSuccess?: () => void;
  showToast: (message: string, type?: "success" | "error") => void;
}

export function SendSubscriptionAlertModal({
  isOpen,
  onClose,
  subscription,
  onSuccess,
  showToast,
}: SendSubscriptionAlertModalProps) {
  const [alertType, setAlertType] = useState<AlertPresetType>("3_day_reminder");
  const [subject, setSubject] = useState<string>("");
  const [customNote, setCustomNote] = useState<string>("");
  const [isSending, setIsSending] = useState<boolean>(false);

  const sub = subscription?.subscription;
  const user = subscription?.user;
  const plan = subscription?.plan;

  // Determine effective expiry date (trial end date if trialing, else period end)
  const isTrial = sub?.status === "trialing" || !!sub?.trialEndsAt;
  const effectiveExpiryDate = isTrial && sub?.trialEndsAt ? sub.trialEndsAt : sub?.currentPeriodEnd;
  const planName = plan?.name || "Subscription";
  const recipientEmail = user?.email || subscription?.customer?.billingEmail || "";

  // Auto-populate subject & default message when alertType or subscription changes
  useEffect(() => {
    if (!isOpen || !subscription) return;

    if (alertType === "3_day_reminder") {
      setSubject(`Notice: Your ${planName} plan expires in 3 days`);
      setCustomNote("");
    } else if (alertType === "1_day_urgent") {
      setSubject(`Urgent: Your ${planName} plan expires tomorrow`);
      setCustomNote("");
    } else if (alertType === "plan_expired") {
      setSubject(`Notice: Your ${planName} plan has expired`);
      setCustomNote("");
    } else if (alertType === "custom") {
      setSubject(`Important Notice Regarding Your ${planName} Subscription`);
      setCustomNote("");
    }
  }, [isOpen, alertType, subscription, planName]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSending) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSending, onClose]);

  if (!isOpen || !subscription) return null;

  const formattedExpiry = effectiveExpiryDate
    ? new Date(effectiveExpiryDate).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "—";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recipientEmail) {
      showToast("Cannot send email: tenant email address is missing.", "error");
      return;
    }

    if (!subject.trim()) {
      showToast("Please provide an email subject line.", "error");
      return;
    }

    setIsSending(true);
    try {
      const res = await fetch("/api/admin/subscriptions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send_alert_email",
          subscriptionId: sub?.id,
          alertType,
          customSubject: subject.trim(),
          customNote: customNote.trim() || undefined,
        }),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || "Failed to send email alert.");
      }

      showToast(json.message || `Email alert successfully sent to ${recipientEmail}!`, "success");
      if (onSuccess) onSuccess();
      onClose();
    } catch (err: unknown) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error("[SendSubscriptionAlertModal] Dispatch error:", errorMsg);
      showToast(errorMsg || "Failed to send email alert.", "error");
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="send-email-alert-title"
      className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/30 backdrop-blur-xs animate-in fade-in-50 duration-150"
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-5 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-center text-[#075e54] shrink-0">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h3 id="send-email-alert-title" className="text-sm font-bold text-slate-900">
                Send Subscription Email Alert
              </h3>
              <p className="text-xs text-slate-500">
                Dispatch an email notification regarding plan lifecycle or renewal.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSending}
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition cursor-pointer disabled:opacity-40"
            title="Close"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tenant Summary Banner */}
        <div className="p-3 bg-slate-50 border border-slate-200/90 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
          <div>
            <span className="text-slate-500 block text-[10px] font-semibold uppercase">Recipient</span>
            <span className="font-semibold text-slate-900">{recipientEmail || "No Email Provided"}</span>
          </div>
          <div>
            <span className="text-slate-500 block text-[10px] font-semibold uppercase">Plan &middot; Expiry</span>
            <span className="font-semibold text-slate-900">
              {planName} &middot; <span className="text-amber-700">{formattedExpiry}</span>
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Preset Selector */}
          <div>
            <label htmlFor="alert-type-select" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Alert Template Preset
            </label>
            <select
              id="alert-type-select"
              value={alertType}
              onChange={(e) => setAlertType(e.target.value as AlertPresetType)}
              disabled={isSending}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#075e54]/20 focus:border-[#075e54] transition cursor-pointer"
            >
              <option value="3_day_reminder">3-Day Expiry Reminder (Renewal Notice)</option>
              <option value="1_day_urgent">1-Day Urgent Warning (24 Hours Remaining)</option>
              <option value="plan_expired">Plan Expired Notice (7-Day Grace Period)</option>
              <option value="custom">Custom Administrative Advisory</option>
            </select>
          </div>

          {/* Subject Line */}
          <div>
            <label htmlFor="email-subject-input" className="block text-xs font-semibold text-slate-700 mb-1.5">
              Email Subject Line
            </label>
            <input
              id="email-subject-input"
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              disabled={isSending}
              required
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#075e54]/20 focus:border-[#075e54] transition"
              placeholder="Enter email subject"
            />
          </div>

          {/* Message / Custom Note */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="custom-note-textarea" className="block text-xs font-semibold text-slate-700">
                {alertType === "custom" ? "Message Body" : "Custom Note from Support (Optional)"}
              </label>
              {alertType !== "custom" && (
                <span className="text-[10px] text-slate-400">Appended as a highlighted callout</span>
              )}
            </div>
            <textarea
              id="custom-note-textarea"
              rows={alertType === "custom" ? 4 : 2}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              disabled={isSending}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-normal text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#075e54]/20 focus:border-[#075e54] transition resize-none"
              placeholder={
                alertType === "custom"
                  ? "Type your message to the tenant..."
                  : "e.g. Please update your GST number before the recurring renewal."
              }
            />
          </div>

          {/* Live Preview Pill */}
          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-xl space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Preview Summary</span>
            <div className="flex items-center gap-2">
              <span
                className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                  alertType === "3_day_reminder"
                    ? "bg-amber-100 text-amber-800"
                    : alertType === "1_day_urgent"
                    ? "bg-rose-100 text-rose-800"
                    : alertType === "plan_expired"
                    ? "bg-orange-100 text-orange-800"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {alertType === "3_day_reminder"
                  ? "3 Days Left"
                  : alertType === "1_day_urgent"
                  ? "24 Hours Left"
                  : alertType === "plan_expired"
                  ? "Grace Period"
                  : "Admin Notice"}
              </span>
              <span className="text-xs font-semibold text-slate-800 truncate">{subject}</span>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              disabled={isSending}
              className="px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 font-medium text-xs text-slate-700 transition cursor-pointer disabled:opacity-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSending || !recipientEmail}
              className="px-4 py-2 rounded-xl bg-[#075e54] hover:bg-[#064e46] text-white font-semibold text-xs transition cursor-pointer shadow-sm hover:shadow inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSending ? (
                <>
                  <span className="w-3.5 h-3.5 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                  <span>Dispatching Email...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                  </svg>
                  <span>Send Email Alert</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
