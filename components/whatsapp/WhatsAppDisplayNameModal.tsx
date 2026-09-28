"use client";

import React, { useState, useTransition } from "react";

export interface DisplayNameAccountInfo {
  verifiedName?: string | null;
  nameStatus?: string | null;
  newDisplayName?: string | null;
  newNameStatus?: string | null;
  displayPhoneNumber?: string | null;
  phoneNumberId?: string;
}

interface WhatsAppDisplayNameModalProps {
  isOpen: boolean;
  onClose: () => void;
  account: DisplayNameAccountInfo | null;
  onSuccess: (updatedAccount: Partial<DisplayNameAccountInfo>) => void;
  defaultTab?: "update" | "register";
}

export default function WhatsAppDisplayNameModal({
  isOpen,
  onClose,
  account,
  onSuccess,
  defaultTab = "update",
}: WhatsAppDisplayNameModalProps) {
  const [activeTab, setActiveTab] = useState<"update" | "register">(defaultTab);
  const [newDisplayName, setNewDisplayName] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [isSubmittingName, startSubmitName] = useTransition();
  const [isSubmittingPin, startSubmitPin] = useTransition();

  if (!isOpen) return null;

  // Handle Display Name Submission
  const handleSubmitDisplayName = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const trimmed = newDisplayName.trim();
    if (trimmed.length < 2) {
      setStatusMessage({
        type: "error",
        text: "Display name must be at least 2 characters long.",
      });
      return;
    }
    if (trimmed.length > 100) {
      setStatusMessage({
        type: "error",
        text: "Display name cannot exceed 100 characters.",
      });
      return;
    }

    startSubmitName(async () => {
      try {
        const res = await fetch("/api/whatsapp/profile/display-name", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ newDisplayName: trimmed }),
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to update display name.");
        }

        setStatusMessage({
          type: "success",
          text: data.message || "Display name submitted to Meta for review.",
        });
        setNewDisplayName("");

        if (data.account) {
          onSuccess(data.account);
        }
      } catch (err: unknown) {
        setStatusMessage({
          type: "error",
          text: err instanceof Error ? err.message : "An unexpected error occurred.",
        });
      }
    });
  };

  // Handle Re-Registration via 6-digit PIN
  const handleRegisterPhone = (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);

    const trimmedPin = pin.trim();
    if (!/^\d{6}$/.test(trimmedPin)) {
      setStatusMessage({
        type: "error",
        text: "Please enter your valid 6-digit numeric two-factor PIN.",
      });
      return;
    }

    startSubmitPin(async () => {
      try {
        const res = await fetch("/api/whatsapp/profile/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pin: trimmedPin }),
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
          throw new Error(data.error || "Failed to re-register phone number.");
        }

        setStatusMessage({
          type: "success",
          text: data.message || "Phone number re-registered successfully!",
        });
        setPin("");

        if (data.account) {
          onSuccess(data.account);
        }
      } catch (err: unknown) {
        setStatusMessage({
          type: "error",
          text: err instanceof Error ? err.message : "Failed to re-register phone number.",
        });
      }
    });
  };

  const getNameStatusBadge = (status?: string | null) => {
    switch (status?.toUpperCase()) {
      case "APPROVED":
      case "AVAILABLE_WITHOUT_REVIEW":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
            {status === "AVAILABLE_WITHOUT_REVIEW" ? "Available" : "Approved"}
          </span>
        );
      case "PENDING_REVIEW":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
            Pending Meta Review
          </span>
        );
      case "DECLINED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
            <span className="w-1.5 h-1.5 rounded-full bg-red-500" />
            Declined
          </span>
        );
      case "EXPIRED":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            Expired
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
            {status || "Active"}
          </span>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-50 border border-emerald-100 flex items-center justify-center text-emerald-600">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                />
              </svg>
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                WhatsApp Display Name
              </h2>
              <p className="text-xs text-slate-500">
                Official name visible to customers in WhatsApp chats
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-100 px-6 bg-slate-50/30">
          <button
            type="button"
            onClick={() => {
              setActiveTab("update");
              setStatusMessage(null);
            }}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer ${
              activeTab === "update"
                ? "border-emerald-600 text-emerald-700 bg-white"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            Update Display Name
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("register");
              setStatusMessage(null);
            }}
            className={`py-3 px-4 text-xs font-semibold border-b-2 transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeTab === "register"
                ? "border-emerald-600 text-emerald-700 bg-white"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            <span>Re-Register Phone (PIN)</span>
            {account?.newNameStatus === "APPROVED" && (
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            )}
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {/* Status Message */}
          {statusMessage && (
            <div
              className={`p-3.5 rounded-xl text-xs font-medium flex items-start gap-2.5 ${
                statusMessage.type === "success"
                  ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                  : "bg-red-50 border border-red-200 text-red-800"
              }`}
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-4 h-4 mt-0.5 shrink-0"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                {statusMessage.type === "success" ? (
                  <path
                    fillRule="evenodd"
                    d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                    clipRule="evenodd"
                  />
                ) : (
                  <path
                    fillRule="evenodd"
                    d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                    clipRule="evenodd"
                  />
                )}
              </svg>
              <span>{statusMessage.text}</span>
            </div>
          )}

          {/* Current Display Name Card */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">
                Current Verified Name
              </span>
              {getNameStatusBadge(account?.nameStatus)}
            </div>
            <p className="text-base font-bold text-slate-900">
              {account?.verifiedName || "Not Available"}
            </p>
            {account?.displayPhoneNumber && (
              <p className="text-xs text-slate-500">
                Phone: {account.displayPhoneNumber}
              </p>
            )}
          </div>

          {/* Pending Review Notice */}
          {account?.newDisplayName && account?.newNameStatus === "PENDING_REVIEW" && (
            <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                <span>Review In Progress</span>
              </div>
              <p>
                Meta is currently reviewing your requested display name:{" "}
                <span className="font-semibold">&ldquo;{account.newDisplayName}&rdquo;</span>.
                Verification takes between a few minutes to 24 hours.
              </p>
            </div>
          )}

          {/* Approved & Ready for Registration Notice */}
          {account?.newDisplayName && account?.newNameStatus === "APPROVED" && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-bold">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span>New Name Approved by Meta!</span>
              </div>
              <p>
                Your display name <span className="font-semibold">&ldquo;{account.newDisplayName}&rdquo;</span> is approved. You have <strong>14 days</strong> to re-register with your 6-digit PIN below to apply it.
              </p>
            </div>
          )}

          {/* TAB 1: UPDATE DISPLAY NAME FORM */}
          {activeTab === "update" && (
            <form onSubmit={handleSubmitDisplayName} className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="new-display-name"
                    className="text-xs font-bold text-slate-700"
                  >
                    New Display Name
                  </label>
                  <span
                    className={`text-[11px] font-mono ${
                      newDisplayName.length > 100
                        ? "text-red-600 font-bold"
                        : "text-slate-400"
                    }`}
                  >
                    {newDisplayName.length} / 100
                  </span>
                </div>
                <input
                  id="new-display-name"
                  type="text"
                  maxLength={100}
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="e.g. DigitalDose Technologies"
                  className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors"
                  disabled={isSubmittingName}
                />
              </div>

              {/* Guidelines Box */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 space-y-1.5">
                <p className="font-semibold text-slate-700 flex items-center gap-1">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-3.5 h-3.5 text-emerald-600"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Meta Display Name Guidelines:
                </p>
                <ul className="list-disc pl-4 space-y-0.5 text-slate-500">
                  <li>Must directly represent your business, product, or brand.</li>
                  <li>Cannot include URLs, domain suffixes (.com), or standalone symbols.</li>
                  <li>
                    Meta permits changing a display name up to <strong>10 times per 30-day period</strong>.
                  </li>
                  <li>Official Business Accounts (green badge) must submit changes via Meta support.</li>
                </ul>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingName || newDisplayName.trim().length < 2}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  {isSubmittingName ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Submitting to Meta...</span>
                    </>
                  ) : (
                    <span>Submit for Meta Review</span>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: RE-REGISTER PHONE NUMBER (6-DIGIT PIN) */}
          {activeTab === "register" && (
            <form onSubmit={handleRegisterPhone} className="space-y-4 pt-1">
              <div className="space-y-1.5">
                <label
                  htmlFor="register-pin"
                  className="text-xs font-bold text-slate-700"
                >
                  6-Digit Two-Factor PIN
                </label>
                <div className="relative">
                  <input
                    id="register-pin"
                    type={showPin ? "text" : "password"}
                    maxLength={6}
                    value={pin}
                    onChange={(e) =>
                      setPin(e.target.value.replace(/\D/g, "").slice(0, 6))
                    }
                    placeholder="••••••"
                    className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono tracking-widest border border-slate-200 bg-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-colors pr-12"
                    disabled={isSubmittingPin}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin(!showPin)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 font-medium cursor-pointer"
                  >
                    {showPin ? "Hide" : "Show"}
                  </button>
                </div>
                <p className="text-[11px] text-slate-400">
                  The 6-digit PIN created when you registered your WhatsApp Business Account.
                </p>
              </div>

              {/* 14-Day Re-Registration Info */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] text-slate-600 space-y-1.5">
                <p className="font-semibold text-slate-700 flex items-center gap-1">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="w-3.5 h-3.5 text-blue-600"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z"
                      clipRule="evenodd"
                    />
                  </svg>
                  Why re-register?
                </p>
                <p className="text-slate-500">
                  When Meta approves a new display name, you have a <strong>14-day window</strong> to re-register the phone number. Re-registering immediately applies the new name across WhatsApp servers. Re-registering before Meta approval has no effect.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingPin || pin.length !== 6}
                  className="px-5 py-2 rounded-xl text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 transition-colors cursor-pointer flex items-center gap-1.5 shadow-sm"
                >
                  {isSubmittingPin ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Re-registering...</span>
                    </>
                  ) : (
                    <span>Re-Register Phone Number</span>
                  )}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
