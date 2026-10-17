"use client";

import React, { useState, useEffect } from "react";
import { type SessionUser } from "@/lib/auth";
import { type BusinessCredential } from "@/lib/db/schema";

export interface OptinManagementTabProps {
  user?: SessionUser;
  credential?: BusinessCredential | null;
  isConnected?: boolean;
  showToast?: (message: string) => void;
}

export default function OptinManagementTab({
  showToast: externalShowToast,
}: OptinManagementTabProps) {
  // Toast fallback
  const [internalToast, setInternalToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    if (externalShowToast) {
      externalShowToast(msg);
    } else {
      setInternalToast(msg);
      setTimeout(() => setInternalToast(null), 3500);
    }
  };

  // Section 1: API Campaign Opt-out (Default: Enabled / true, as in screenshot 2)
  const [apiCampaignOptout, setApiCampaignOptout] = useState(true);

  // Section 2: Opt-out Settings
  const [optoutKeywords, setOptoutKeywords] = useState<string[]>(["Stop"]);
  const [newOptoutInput, setNewOptoutInput] = useState("");
  const [isAddingOptout, setIsAddingOptout] = useState(false);
  const [optoutResponseEnabled, setOptoutResponseEnabled] = useState(false);
  const [optoutResponseMessage, setOptoutResponseMessage] = useState(
    "You have been opted-out of your future communications"
  );

  // Section 3: Opt-in Settings
  const [optinKeywords, setOptinKeywords] = useState<string[]>(["Allow"]);
  const [newOptinInput, setNewOptinInput] = useState("");
  const [isAddingOptin, setIsAddingOptin] = useState(false);
  const [optinResponseEnabled, setOptinResponseEnabled] = useState(false);
  const [optinResponseMessage, setOptinResponseMessage] = useState(
    "Thanks, You have been opted-in of your future communications"
  );

  // Modal State for Configure
  const [editingModal, setEditingModal] = useState<"optout" | "optin" | null>(
    null
  );
  const [tempModalText, setTempModalText] = useState("");

  // Load saved preferences from API and fallback to localStorage on mount
  useEffect(() => {
    async function loadFromDb() {
      try {
        const res = await fetch("/api/user/profile");
        if (res.ok) {
          const json = await res.json();
          if (json.success && json.data) {
            if (Array.isArray(json.data.optOutKeywords) && json.data.optOutKeywords.length > 0) {
              setOptoutKeywords(json.data.optOutKeywords);
            }
            if (json.data.optOutMessage) {
              setOptoutResponseMessage(json.data.optOutMessage);
            }
          }
        }
      } catch {}
    }
    loadFromDb();

    try {
      const saved = localStorage.getItem("chatify_optin_settings");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.apiCampaignOptout === "boolean") {
          setApiCampaignOptout(parsed.apiCampaignOptout);
        }
        if (Array.isArray(parsed.optinKeywords) && parsed.optinKeywords.length > 0) {
          setOptinKeywords(parsed.optinKeywords);
        }
        if (typeof parsed.optinResponseEnabled === "boolean") {
          setOptinResponseEnabled(parsed.optinResponseEnabled);
        }
        if (parsed.optinResponseMessage) {
          setOptinResponseMessage(parsed.optinResponseMessage);
        }
      }
    } catch {}
  }, []);

  // Helper to persist settings to localStorage
  const saveState = (overrides: Record<string, unknown> = {}) => {
    try {
      const payload = {
        apiCampaignOptout,
        optoutKeywords,
        optoutResponseEnabled,
        optoutResponseMessage,
        optinKeywords,
        optinResponseEnabled,
        optinResponseMessage,
        ...overrides,
      };
      localStorage.setItem("chatify_optin_settings", JSON.stringify(payload));
    } catch {}
  };

  // Toggle API Campaign Opt-out
  const handleToggleApiCampaign = () => {
    const next = !apiCampaignOptout;
    setApiCampaignOptout(next);
    saveState({ apiCampaignOptout: next });
    notify(
      next
        ? "API Campaign Opt-out enabled"
        : "API Campaign Opt-out disabled"
    );
  };

  // Toggle Opt-out Response
  const handleToggleOptoutResponse = () => {
    const next = !optoutResponseEnabled;
    setOptoutResponseEnabled(next);
    saveState({ optoutResponseEnabled: next });
    notify(
      next
        ? "Opt-out auto response enabled"
        : "Opt-out auto response disabled"
    );
  };

  // Toggle Opt-in Response
  const handleToggleOptinResponse = () => {
    const next = !optinResponseEnabled;
    setOptinResponseEnabled(next);
    saveState({ optinResponseEnabled: next });
    notify(
      next
        ? "Opt-in auto response enabled"
        : "Opt-in auto response disabled"
    );
  };

  // Add Opt-out Keyword
  const handleAddOptoutKeyword = () => {
    const val = newOptoutInput.trim();
    if (!val) return;
    if (optoutKeywords.some((k) => k.toLowerCase() === val.toLowerCase())) {
      notify(`"${val}" is already added.`);
      return;
    }
    const updated = [...optoutKeywords, val];
    setOptoutKeywords(updated);
    setNewOptoutInput("");
    setIsAddingOptout(false);
    saveState({ optoutKeywords: updated });
    notify(`Keyword "${val}" added.`);
  };

  // Remove Opt-out Keyword
  const handleRemoveOptoutKeyword = (index: number) => {
    if (optoutKeywords.length <= 1) {
      notify("At least one opt-out keyword is required.");
      return;
    }
    const updated = optoutKeywords.filter((_, i) => i !== index);
    setOptoutKeywords(updated);
    saveState({ optoutKeywords: updated });
  };

  // Add Opt-in Keyword
  const handleAddOptinKeyword = () => {
    const val = newOptinInput.trim();
    if (!val) return;
    if (optinKeywords.some((k) => k.toLowerCase() === val.toLowerCase())) {
      notify(`"${val}" is already added.`);
      return;
    }
    const updated = [...optinKeywords, val];
    setOptinKeywords(updated);
    setNewOptinInput("");
    setIsAddingOptin(false);
    saveState({ optinKeywords: updated });
    notify(`Keyword "${val}" added.`);
  };

  // Remove Opt-in Keyword
  const handleRemoveOptinKeyword = (index: number) => {
    if (optinKeywords.length <= 1) {
      notify("At least one opt-in keyword is required.");
      return;
    }
    const updated = optinKeywords.filter((_, i) => i !== index);
    setOptinKeywords(updated);
    saveState({ optinKeywords: updated });
  };

  // Save Settings for Opt-out
  const handleSaveOptoutSettings = async () => {
    saveState();
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          optOutKeywords: optoutKeywords,
          optOutMessage: optoutResponseMessage,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to sync with user account.");
      }
      notify("Opt-out settings synchronized with your account.");
    } catch (err: any) {
      notify(err.message || "Opt-out settings saved locally.");
    }
  };

  // Save Settings for Opt-in
  const handleSaveOptinSettings = () => {
    saveState();
    notify("Opt-in settings saved successfully.");
  };

  // Configure modal openers
  const openConfigure = (type: "optout" | "optin") => {
    setEditingModal(type);
    setTempModalText(
      type === "optout" ? optoutResponseMessage : optinResponseMessage
    );
  };

  // Save configure modal text
  const handleSaveConfigureModal = async () => {
    if (editingModal === "optout") {
      setOptoutResponseMessage(tempModalText);
      saveState({ optoutResponseMessage: tempModalText });
      try {
        await fetch("/api/user/profile", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            optOutMessage: tempModalText.trim(),
          }),
        });
      } catch {}
      notify("Opt-out response message updated.");
    } else if (editingModal === "optin") {
      setOptinResponseMessage(tempModalText);
      saveState({ optinResponseMessage: tempModalText });
      notify("Opt-in response message updated.");
    }
    setEditingModal(null);
  };

  return (
    <div className="space-y-6 max-w-5xl animate-in fade-in duration-150">
      {/* Fallback Toast */}
      {internalToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#008069] text-white shadow-xl text-xs font-semibold animate-in slide-in-from-bottom-2 duration-200">
          <svg
            className="w-4 h-4 text-emerald-300 shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.5}
              d="M5 13l4 4L19 7"
            />
          </svg>
          <span>{internalToast}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-800 tracking-tight">
            Opt-in & Consent Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Manage customer consent keywords, automated opt-out compliance, and response messages
          </p>
        </div>
      </div>

      {/* CARD 1: API Campaign Opt-out */}
      <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs">
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-800">
              API Campaign Opt-out
            </h3>
            <p className="text-xs sm:text-sm text-slate-500">
              Enable this if you don&apos;t wish to send api campaign to opted-out contacts
            </p>
          </div>

          {/* Toggle Switch */}
          <button
            type="button"
            onClick={handleToggleApiCampaign}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
              apiCampaignOptout ? "bg-[#008069]" : "bg-slate-300"
            }`}
            role="switch"
            aria-checked={apiCampaignOptout}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                apiCampaignOptout ? "translate-x-5" : "translate-x-0"
              }`}
            />
          </button>
        </div>
      </div>

      {/* CARD 2: Opt-out Keywords & Opt-out Response */}
      <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column: Opt-out Keywords */}
          <div className="space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <h3 className="text-base font-semibold text-slate-800">
                  Opt-out Keywords
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  The user will have to type exactly one of these messages on which they should be automatically opted-out
                </p>
              </div>

              {/* Keywords List */}
              <div className="space-y-2 pt-2">
                {optoutKeywords.map((kw, idx) => (
                  <div
                    key={`${kw}-${idx}`}
                    className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-slate-100 text-slate-800 text-sm font-medium w-full sm:w-64 max-w-sm group border border-slate-200/60 shadow-2xs"
                  >
                    <span>{kw}</span>
                    {optoutKeywords.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveOptoutKeyword(idx)}
                        className="text-slate-400 hover:text-rose-600 transition-colors ml-2 cursor-pointer p-0.5"
                        title="Remove keyword"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* + Add more button & inline form */}
              {isAddingOptout ? (
                <div className="flex items-center gap-2 pt-1 w-full sm:w-72">
                  <input
                    type="text"
                    value={newOptoutInput}
                    onChange={(e) => setNewOptoutInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddOptoutKeyword();
                      } else if (e.key === "Escape") {
                        setIsAddingOptout(false);
                      }
                    }}
                    placeholder="Enter keyword (e.g. Stop)"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069]"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleAddOptoutKeyword}
                    className="px-3 py-1.5 rounded-lg bg-[#008069] text-white text-xs font-semibold hover:bg-[#006a57] transition-colors cursor-pointer"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingOptout(false);
                      setNewOptoutInput("");
                    }}
                    className="px-2 py-1.5 rounded-lg text-slate-400 hover:text-slate-600 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={() => setIsAddingOptout(true)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#008069] hover:text-[#006a57] transition-colors cursor-pointer pt-1"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 4v16m8-8H4"
                      />
                    </svg>
                    <span>Add more</span>
                  </button>
                </div>
              )}
            </div>

            {/* Save Settings Button */}
            <div className="pt-4">
              <button
                type="button"
                onClick={handleSaveOptoutSettings}
                className="px-5 py-2.5 rounded-lg bg-[#008069] hover:bg-[#006a57] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Save Settings
              </button>
            </div>
          </div>

          {/* Right Column: Opt-out Response */}
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-800">
                  Opt-out Response
                </h3>
                <div className="flex items-center gap-3">
                  {/* Switch Toggle */}
                  <button
                    type="button"
                    onClick={handleToggleOptoutResponse}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      optoutResponseEnabled ? "bg-[#008069]" : "bg-slate-300"
                    }`}
                    role="switch"
                    aria-checked={optoutResponseEnabled}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        optoutResponseEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>

                  {/* Configure Button */}
                  <button
                    type="button"
                    onClick={() => openConfigure("optout")}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shadow-2xs"
                  >
                    <svg
                      className="w-3.5 h-3.5 text-slate-600"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                      />
                    </svg>
                    <span>Configure</span>
                  </button>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Setup a response message for opt-out user keywords
              </p>
            </div>

            {/* WhatsApp Speech Bubble Preview */}
            <div className="pt-2 flex flex-col items-center">
              <div className="flex items-start gap-2.5 w-full max-w-sm">
                {/* WhatsApp Green Icon */}
                <div className="h-7 w-7 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
                  </svg>
                </div>
                {/* Speech Bubble */}
                <div className="bg-white rounded-xl rounded-tl-none border border-slate-200/90 p-3.5 shadow-2xs flex-1 text-xs sm:text-sm text-slate-800 leading-relaxed font-normal">
                  {optoutResponseMessage}
                </div>
              </div>

              {/* Status Note Below Bubble */}
              <p
                className={`text-xs font-medium text-center pt-3 ${
                  optoutResponseEnabled ? "text-emerald-700" : "text-slate-500"
                }`}
              >
                {optoutResponseEnabled
                  ? "Auto response is enabled"
                  : "Auto response is disabled"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* CARD 3: Opt-in Keywords & Opt-in Response */}
      <div className="rounded-xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Column: Opt-in Keywords */}
          <div className="space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <h3 className="text-base font-semibold text-slate-800">
                  Opt-in Keywords
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-1">
                  The user will have to type exactly one of these messages on which they should be automatically opted-in
                </p>
              </div>

              {/* Keywords List */}
              <div className="space-y-2 pt-2">
                {optinKeywords.map((kw, idx) => (
                  <div
                    key={`${kw}-${idx}`}
                    className="flex items-center justify-between px-4 py-2.5 rounded-lg bg-slate-100 text-slate-800 text-sm font-medium w-full sm:w-64 max-w-sm group border border-slate-200/60 shadow-2xs"
                  >
                    <span>{kw}</span>
                    {optinKeywords.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveOptinKeyword(idx)}
                        className="text-slate-400 hover:text-rose-600 transition-colors ml-2 cursor-pointer p-0.5"
                        title="Remove keyword"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {/* + Add more button & inline form */}
              {isAddingOptin ? (
                <div className="flex items-center gap-2 pt-1 w-full sm:w-72">
                  <input
                    type="text"
                    value={newOptinInput}
                    onChange={(e) => setNewOptinInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddOptinKeyword();
                      } else if (e.key === "Escape") {
                        setIsAddingOptin(false);
                      }
                    }}
                    placeholder="Enter keyword (e.g. Allow)"
                    className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069]"
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={handleAddOptinKeyword}
                    className="px-3 py-1.5 rounded-lg bg-[#008069] text-white text-xs font-semibold hover:bg-[#006a57] transition-colors cursor-pointer"
                  >
                    Add
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsAddingOptin(false);
                      setNewOptinInput("");
                    }}
                    className="px-2 py-1.5 rounded-lg text-slate-400 hover:text-slate-600 text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <div>
                  <button
                    type="button"
                    onClick={() => setIsAddingOptin(true)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#008069] hover:text-[#006a57] transition-colors cursor-pointer pt-1"
                  >
                    <svg
                      className="w-4 h-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2.5}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M12 4v16m8-8H4"
                      />
                    </svg>
                    <span>Add more</span>
                  </button>
                </div>
              )}
            </div>

            {/* Save Settings Button */}
            <div className="pt-4">
              <button
                type="button"
                onClick={handleSaveOptinSettings}
                className="px-5 py-2.5 rounded-lg bg-[#008069] hover:bg-[#006a57] text-white text-sm font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Save Settings
              </button>
            </div>
          </div>

          {/* Right Column: Opt-in Response */}
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold text-slate-800">
                  Opt-in Response
                </h3>
                <div className="flex items-center gap-3">
                  {/* Switch Toggle */}
                  <button
                    type="button"
                    onClick={handleToggleOptinResponse}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                      optinResponseEnabled ? "bg-[#008069]" : "bg-slate-300"
                    }`}
                    role="switch"
                    aria-checked={optinResponseEnabled}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                        optinResponseEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>

                  {/* Configure Button */}
                  <button
                    type="button"
                    onClick={() => openConfigure("optin")}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-slate-300 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer shadow-2xs"
                  >
                    <svg
                      className="w-3.5 h-3.5 text-slate-600"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={2}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
                      />
                    </svg>
                    <span>Configure</span>
                  </button>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-500 mt-1">
                Setup a response message for opt-in user keywords
              </p>
            </div>

            {/* WhatsApp Speech Bubble Preview */}
            <div className="pt-2 flex flex-col items-center">
              <div className="flex items-start gap-2.5 w-full max-w-sm">
                {/* WhatsApp Green Icon */}
                <div className="h-7 w-7 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
                  </svg>
                </div>
                {/* Speech Bubble */}
                <div className="bg-white rounded-xl rounded-tl-none border border-slate-200/90 p-3.5 shadow-2xs flex-1 text-xs sm:text-sm text-slate-800 leading-relaxed font-normal">
                  {optinResponseMessage}
                </div>
              </div>

              {/* Status Note Below Bubble */}
              <p
                className={`text-xs font-medium text-center pt-3 ${
                  optinResponseEnabled ? "text-emerald-700" : "text-slate-500"
                }`}
              >
                {optinResponseEnabled
                  ? "Auto response is enabled"
                  : "Auto response is disabled"}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* CONFIGURE MESSAGE MODAL */}
      {editingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-emerald-950/40 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden p-6 space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-sm font-bold text-slate-800">
                {editingModal === "optout"
                  ? "Configure Opt-out Response Message"
                  : "Configure Opt-in Response Message"}
              </h3>
              <button
                type="button"
                onClick={() => setEditingModal(null)}
                className="text-slate-400 hover:text-slate-600 text-sm p-1 rounded-lg cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2">
              <label className="text-xs font-semibold text-slate-700">
                Response Message Content
              </label>
              <textarea
                rows={4}
                value={tempModalText}
                onChange={(e) => setTempModalText(e.target.value)}
                placeholder="Enter response message text..."
                className="w-full rounded-xl border border-slate-200 p-3 text-xs sm:text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#008069]/20 focus:border-[#008069]"
              />
              <span className="text-[10px] text-slate-400 block text-right">
                {tempModalText.length} characters
              </span>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setEditingModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveConfigureModal}
                className="px-4 py-2 rounded-xl bg-[#008069] hover:bg-[#006a57] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                Save Message
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
