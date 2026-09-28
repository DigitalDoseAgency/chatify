"use client";

import React, { useState, useEffect } from "react";
import { type SessionUser } from "@/lib/auth";
import { type BusinessCredential } from "@/lib/db/schema";
import {
  type DaySchedule,
  type BusinessSettings,
  DEFAULT_DAYS,
  DEFAULT_WELCOME_MESSAGE,
  DEFAULT_OFF_HOURS_MESSAGE,
  DEFAULT_TIMEZONE,
} from "@/lib/db/schema/business-settings";

export { type DaySchedule, DEFAULT_DAYS };

export interface BusinessSettingsTabProps {
  user?: SessionUser;
  credential?: BusinessCredential | null;
  isConnected?: boolean;
  showToast?: (message: string) => void;
  initialSettings?: BusinessSettings | null;
}

export default function BusinessSettingsTab({
  showToast: externalShowToast,
  initialSettings,
}: BusinessSettingsTabProps) {
  // Toast notification fallback
  const [internalToast, setInternalToast] = useState<string | null>(null);

  const notify = (msg: string) => {
    if (externalShowToast) {
      externalShowToast(msg);
    } else {
      setInternalToast(msg);
      setTimeout(() => setInternalToast(null), 3500);
    }
  };

  // Live Chat Auto-Replies State
  const [welcomeEnabled, setWelcomeEnabled] = useState(
    initialSettings?.welcomeEnabled ?? false
  );
  const [welcomeMessage, setWelcomeMessage] = useState(
    initialSettings?.welcomeMessage || DEFAULT_WELCOME_MESSAGE
  );

  const [offHoursEnabled, setOffHoursEnabled] = useState(
    initialSettings?.offHoursEnabled ?? false
  );
  const [offHoursMessage, setOffHoursMessage] = useState(
    initialSettings?.offHoursMessage || DEFAULT_OFF_HOURS_MESSAGE
  );

  // Working Hours State
  const [timezone, setTimezone] = useState(
    initialSettings?.timezone || DEFAULT_TIMEZONE
  );
  const [schedules, setSchedules] = useState<DaySchedule[]>(
    initialSettings?.schedules && initialSettings.schedules.length > 0
      ? initialSettings.schedules
      : DEFAULT_DAYS
  );

  // Saving States
  const [isSavingHours, setIsSavingHours] = useState(false);
  const [isSavingModal, setIsSavingModal] = useState(false);

  // Modal State for Configure
  const [editingModal, setEditingModal] = useState<"welcome" | "offhours" | null>(null);
  const [tempModalText, setTempModalText] = useState("");

  // Sync state if initialSettings prop changes
  useEffect(() => {
    if (initialSettings) {
      if (typeof initialSettings.welcomeEnabled === "boolean") {
        setWelcomeEnabled(initialSettings.welcomeEnabled);
      }
      if (initialSettings.welcomeMessage) {
        setWelcomeMessage(initialSettings.welcomeMessage);
      }
      if (typeof initialSettings.offHoursEnabled === "boolean") {
        setOffHoursEnabled(initialSettings.offHoursEnabled);
      }
      if (initialSettings.offHoursMessage) {
        setOffHoursMessage(initialSettings.offHoursMessage);
      }
      if (initialSettings.timezone) {
        setTimezone(initialSettings.timezone);
      }
      if (Array.isArray(initialSettings.schedules) && initialSettings.schedules.length > 0) {
        setSchedules(initialSettings.schedules);
      }
    }
  }, [initialSettings]);

  // One-time client fetch fallback & local storage migration if DB not customized
  useEffect(() => {
    if (!initialSettings) {
      fetch("/api/manage/business-settings")
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.settings) {
            const s = data.settings;
            setWelcomeEnabled(s.welcomeEnabled ?? false);
            setWelcomeMessage(s.welcomeMessage || DEFAULT_WELCOME_MESSAGE);
            setOffHoursEnabled(s.offHoursEnabled ?? false);
            setOffHoursMessage(s.offHoursMessage || DEFAULT_OFF_HOURS_MESSAGE);
            setTimezone(s.timezone || DEFAULT_TIMEZONE);
            if (Array.isArray(s.schedules) && s.schedules.length > 0) {
              setSchedules(s.schedules);
            }
          }
        })
        .catch(() => {});
    }
  }, [initialSettings]);

  // Persist helper sending PUT to API
  const saveToApi = async (
    patch: Partial<BusinessSettings>,
    successMsg?: string
  ): Promise<BusinessSettings | undefined> => {
    try {
      const res = await fetch("/api/manage/business-settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to save settings to database");
      }
      if (successMsg) {
        notify(successMsg);
      }
      return data.settings;
    } catch (err: any) {
      console.error("[BusinessSettings save error]:", err);
      notify(`Save error: ${err.message || "Failed to update database"}`);
      throw err;
    }
  };

  const handleToggleWelcome = async () => {
    const next = !welcomeEnabled;
    setWelcomeEnabled(next);
    try {
      await saveToApi(
        { welcomeEnabled: next },
        next ? "Welcome auto-reply enabled" : "Welcome auto-reply disabled"
      );
    } catch {
      setWelcomeEnabled(!next); // revert on error
    }
  };

  const handleToggleOffHours = async () => {
    const next = !offHoursEnabled;
    setOffHoursEnabled(next);
    try {
      await saveToApi(
        { offHoursEnabled: next },
        next ? "Off-hours auto-reply enabled" : "Off-hours auto-reply disabled"
      );
    } catch {
      setOffHoursEnabled(!next); // revert on error
    }
  };

  const openConfigure = (type: "welcome" | "offhours") => {
    setEditingModal(type);
    setTempModalText(type === "welcome" ? welcomeMessage : offHoursMessage);
  };

  const saveConfigure = async () => {
    if (!editingModal) return;
    setIsSavingModal(true);
    try {
      if (editingModal === "welcome") {
        setWelcomeMessage(tempModalText);
        await saveToApi({ welcomeMessage: tempModalText }, "Welcome message updated successfully");
      } else if (editingModal === "offhours") {
        setOffHoursMessage(tempModalText);
        await saveToApi({ offHoursMessage: tempModalText }, "Off-hours message updated successfully");
      }
      setEditingModal(null);
    } catch {
      // notification already handled in saveToApi
    } finally {
      setIsSavingModal(false);
    }
  };

  const handleSaveWorkingHours = async () => {
    setIsSavingHours(true);
    try {
      await saveToApi({ timezone, schedules }, "Working hours saved successfully");
    } catch {
      // notification already handled in saveToApi
    } finally {
      setIsSavingHours(false);
    }
  };

  const handleDayToggle = (index: number) => {
    setSchedules((prev) =>
      prev.map((s, i) => (i === index ? { ...s, enabled: !s.enabled } : s))
    );
  };

  const handleDayTimeChange = (
    index: number,
    field: "startTime" | "endTime",
    val: string
  ) => {
    setSchedules((prev) =>
      prev.map((s, i) => (i === index ? { ...s, [field]: val } : s))
    );
  };

  const handleCopyMondayToWeekdays = () => {
    const monday = schedules.find((s) => s.day === "Monday");
    if (!monday) return;
    setSchedules((prev) =>
      prev.map((s) =>
        ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"].includes(s.day)
          ? { ...s, enabled: true, startTime: monday.startTime, endTime: monday.endTime }
          : s
      )
    );
    notify("Copied Monday hours to all weekdays (Mon-Fri). Remember to click Save!");
  };

  return (
    <div className="space-y-6 max-w-5xl animate-in fade-in duration-150">
      {/* Toast Notification (Fallback when no external toast is provided) */}
      {internalToast && !externalShowToast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#075e54] text-white shadow-xl text-xs font-semibold animate-in slide-in-from-bottom-2 duration-200">
          <svg className="w-4 h-4 text-emerald-300 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
          </svg>
          <span>{internalToast}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Business Settings
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Configure business availability hours, automated instant responses, and timezone preferences
          </p>
        </div>
      </div>

      {/* Top 2 Cards: Welcome Message & Off Hours Message */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Card 1: Welcome Message */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-5 transition-all hover:border-slate-300">
          <div className="space-y-4">
            {/* Header: Title + Status + Toggle */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0 border border-emerald-200/60">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Welcome Message
                    </h3>
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed pt-1">
                  Configure automated reply for user&apos;s first query during working hours
                </p>
              </div>

              {/* Toggle Switch */}
              <button
                type="button"
                onClick={handleToggleWelcome}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  welcomeEnabled ? "bg-[#075e54]" : "bg-slate-300"
                }`}
                role="switch"
                aria-checked={welcomeEnabled}
                title={welcomeEnabled ? "Disable Welcome Message" : "Enable Welcome Message"}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    welcomeEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* WhatsApp Chat Bubble Mockup */}
            <div className="rounded-xl bg-[#efeae2]/60 border border-slate-200/70 p-4 space-y-3 relative overflow-hidden">
              <div className="flex items-start gap-2.5">
                {/* WhatsApp Brand Icon */}
                <div className="h-7 w-7 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
                  </svg>
                </div>
                {/* Speech Bubble with timestamp */}
                <div className="bg-white rounded-2xl rounded-tl-xs border border-slate-200/80 p-3 shadow-2xs max-w-sm text-xs text-slate-800 leading-relaxed font-normal relative">
                  <p>{welcomeMessage}</p>
                  <span className="text-[10px] text-slate-400 block text-right mt-1 font-mono">
                    10:00 AM
                  </span>
                </div>
              </div>

              {/* Status pill inside mockup */}
              <div className="flex items-center justify-center pt-1">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                    welcomeEnabled
                      ? "bg-emerald-100/80 text-emerald-800"
                      : "bg-slate-200/80 text-slate-600"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      welcomeEnabled ? "bg-emerald-600" : "bg-slate-400"
                    }`}
                  />
                  {welcomeEnabled ? "Your auto response is enabled" : "Your auto response is disabled"}
                </span>
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">
              {welcomeEnabled ? "Active during working hours" : "Currently disabled"}
            </span>
            <button
              type="button"
              onClick={() => openConfigure("welcome")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer shadow-2xs"
            >
              <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
              <span>Configure</span>
            </button>
          </div>
        </div>

        {/* Card 2: Off Hours Message */}
        <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-5 transition-all hover:border-slate-300">
          <div className="space-y-4">
            {/* Header: Title + Status + Toggle */}
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <div className="h-8 w-8 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200/60">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                    </svg>
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-slate-900">
                      Off Hours Message
                    </h3>
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed pt-1">
                  Configure automated reply for user&apos;s first query during off hours
                </p>
              </div>

              {/* Toggle Switch */}
              <button
                type="button"
                onClick={handleToggleOffHours}
                className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                  offHoursEnabled ? "bg-[#075e54]" : "bg-slate-300"
                }`}
                role="switch"
                aria-checked={offHoursEnabled}
                title={offHoursEnabled ? "Disable Off Hours Message" : "Enable Off Hours Message"}
              >
                <span
                  className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${
                    offHoursEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            {/* WhatsApp Chat Bubble Mockup */}
            <div className="rounded-xl bg-[#efeae2]/60 border border-slate-200/70 p-4 space-y-3 relative overflow-hidden">
              <div className="flex items-start gap-2.5">
                {/* WhatsApp Brand Icon */}
                <div className="h-7 w-7 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                  <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                    <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
                  </svg>
                </div>
                {/* Speech Bubble with timestamp */}
                <div className="bg-white rounded-2xl rounded-tl-xs border border-slate-200/80 p-3 shadow-2xs max-w-sm text-xs text-slate-800 leading-relaxed font-normal relative">
                  <p>{offHoursMessage}</p>
                  <span className="text-[10px] text-slate-400 block text-right mt-1 font-mono">
                    09:15 PM
                  </span>
                </div>
              </div>

              {/* Status pill inside mockup */}
              <div className="flex items-center justify-center pt-1">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                    offHoursEnabled
                      ? "bg-emerald-100/80 text-emerald-800"
                      : "bg-slate-200/80 text-slate-600"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      offHoursEnabled ? "bg-emerald-600" : "bg-slate-400"
                    }`}
                  />
                  {offHoursEnabled ? "Your auto response is enabled" : "Your auto response is disabled"}
                </span>
              </div>
            </div>
          </div>

          {/* Action Row */}
          <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
            <span className="text-xs text-slate-500 font-medium">
              {offHoursEnabled ? "Active outside working hours" : "Currently disabled"}
            </span>
            <button
              type="button"
              onClick={() => openConfigure("offhours")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-colors cursor-pointer shadow-2xs"
            >
              <svg className="w-3.5 h-3.5 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
              </svg>
              <span>Configure</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Card: Working Hours */}
      <div className="rounded-2xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-6">
        {/* Card Header & Timezone Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5">
              <div className="h-8 w-8 rounded-xl bg-slate-100 text-slate-700 flex items-center justify-center shrink-0 border border-slate-200">
                <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <h3 className="text-base font-semibold text-slate-900">
                Working Hours
              </h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              Configure day-wise operational schedules to automatically switch between Welcome and Off-hours messages
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50/80">
              <svg className="w-3.5 h-3.5 text-slate-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 104 0 2 2 0 012-2h1.064M15 20.488V18a2 2 0 012-2h3.064M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              <label htmlFor="timezone-select" className="text-xs font-semibold text-slate-600 whitespace-nowrap">
                Timezone:
              </label>
              <select
                id="timezone-select"
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none cursor-pointer"
              >
                <option value="Asia/Calcutta (+05:30)">Asia/Calcutta (+05:30)</option>
                <option value="UTC (00:00)">UTC (00:00)</option>
                <option value="America/New_York (-05:00)">America/New_York (-05:00)</option>
                <option value="Europe/London (+00:00)">Europe/London (+00:00)</option>
                <option value="Asia/Dubai (+04:00)">Asia/Dubai (+04:00)</option>
                <option value="Asia/Singapore (+08:00)">Asia/Singapore (+08:00)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Quick Action Helper */}
        <div className="flex items-center justify-between bg-slate-50/70 border border-slate-100 rounded-xl px-4 py-2.5">
          <span className="text-xs text-slate-600 font-medium">
            Standard Business Week (Mon - Fri)
          </span>
          <button
            type="button"
            onClick={handleCopyMondayToWeekdays}
            className="text-xs font-semibold text-[#075e54] hover:text-[#064e46] transition-colors cursor-pointer flex items-center gap-1"
          >
            <span>Copy Monday hours to Mon–Fri</span>
            <span>→</span>
          </button>
        </div>

        {/* Day-wise schedule list */}
        <div className="divide-y divide-slate-100">
          {schedules.map((schedule, idx) => (
            <div
              key={schedule.day}
              className={`py-3.5 px-3 rounded-xl transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                schedule.enabled ? "hover:bg-slate-50/60" : "bg-slate-50/30 opacity-75"
              }`}
            >
              {/* Day checkbox and label */}
              <div className="flex items-center gap-3 w-40">
                <input
                  type="checkbox"
                  checked={schedule.enabled}
                  onChange={() => handleDayToggle(idx)}
                  id={`day-${schedule.day}`}
                  className="h-4 w-4 rounded border-slate-300 text-[#075e54] focus:ring-emerald-500 cursor-pointer accent-[#075e54]"
                />
                <label
                  htmlFor={`day-${schedule.day}`}
                  className={`font-semibold cursor-pointer text-sm ${
                    schedule.enabled ? "text-slate-900" : "text-slate-400 line-through"
                  }`}
                >
                  {schedule.day}
                </label>
                {schedule.enabled ? (
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/50">
                    Open
                  </span>
                ) : (
                  <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-500">
                    Closed
                  </span>
                )}
              </div>

              {/* Time Pickers or Closed state */}
              {schedule.enabled ? (
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">From</span>
                    <input
                      type="time"
                      aria-label={`${schedule.day} Start Time`}
                      value={schedule.startTime}
                      onChange={(e) =>
                        handleDayTimeChange(idx, "startTime", e.target.value)
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#075e54]/20 focus:border-[#075e54] shadow-2xs"
                    />
                  </div>
                  <span className="text-slate-300 font-bold">—</span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-400 font-medium uppercase tracking-wider">To</span>
                    <input
                      type="time"
                      aria-label={`${schedule.day} End Time`}
                      value={schedule.endTime}
                      onChange={(e) =>
                        handleDayTimeChange(idx, "endTime", e.target.value)
                      }
                      className="px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 bg-white focus:outline-none focus:ring-2 focus:ring-[#075e54]/20 focus:border-[#075e54] shadow-2xs"
                    />
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-slate-400 text-xs italic">
                  <svg className="w-3.5 h-3.5 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" />
                  </svg>
                  <span>Closed (Off hours message will be active all day)</span>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Save Working Hours Footer */}
        <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
          <p className="text-xs text-slate-400">
            Changes to working hours apply immediately to live customer chats.
          </p>
          <button
            type="button"
            onClick={handleSaveWorkingHours}
            disabled={isSavingHours}
            className="px-5 py-2.5 rounded-xl bg-[#075e54] hover:bg-[#064e46] text-white text-xs font-semibold shadow-xs transition-all cursor-pointer flex items-center gap-2 disabled:opacity-60"
          >
            {isSavingHours ? (
              <svg className="w-4 h-4 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
              </svg>
            ) : (
              <svg className="w-4 h-4 text-emerald-300" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
              </svg>
            )}
            <span>{isSavingHours ? "Saving..." : "Save Working Hours"}</span>
          </button>
        </div>
      </div>

      {/* CONFIGURE MESSAGE MODAL */}
      {editingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150 flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
              <div className="flex items-center gap-2.5">
                <div className="h-7 w-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {editingModal === "welcome" ? "Configure Welcome Message" : "Configure Off Hours Message"}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {editingModal === "welcome"
                      ? "Triggered on the first message received during working hours"
                      : "Triggered on messages received outside of working hours"}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditingModal(null)}
                className="text-slate-400 hover:text-slate-600 text-sm p-1.5 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-4 overflow-y-auto">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Message Content
                </label>
                <textarea
                  rows={4}
                  value={tempModalText}
                  onChange={(e) => setTempModalText(e.target.value)}
                  placeholder="Enter automated reply text..."
                  className="w-full rounded-xl border border-slate-200 p-3 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#075e54]/20 focus:border-[#075e54] transition-all leading-relaxed"
                />
                <div className="flex items-center justify-between text-[11px] text-slate-400">
                  <span>Keep message concise and friendly</span>
                  <span>{tempModalText.length} characters</span>
                </div>
              </div>

              {/* Live Preview Inside Modal */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                  Live Preview
                </span>
                <div className="rounded-xl bg-[#efeae2]/70 border border-slate-200/80 p-3.5">
                  <div className="flex items-start gap-2">
                    <div className="h-6 w-6 rounded-full bg-[#25D366] text-white flex items-center justify-center shrink-0 shadow-xs mt-0.5">
                      <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                        <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
                      </svg>
                    </div>
                    <div className="bg-white rounded-xl rounded-tl-none border border-slate-200/80 p-2.5 shadow-2xs max-w-sm text-xs text-slate-800 leading-relaxed">
                      {tempModalText || (
                        <span className="italic text-slate-400">Message preview will appear here...</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-slate-100 bg-slate-50/50">
              <button
                type="button"
                onClick={() => setEditingModal(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={saveConfigure}
                disabled={isSavingModal}
                className="px-4 py-2 rounded-xl bg-[#075e54] hover:bg-[#064e46] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
              >
                {isSavingModal && (
                  <svg className="w-3.5 h-3.5 animate-spin text-white" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                  </svg>
                )}
                <span>{isSavingModal ? "Saving..." : "Save Message"}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


// Backward-compatible export aliases
export { BusinessSettingsTab as LiveChatSettingsTab, type BusinessSettingsTabProps as LiveChatSettingsTabProps };
