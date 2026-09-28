"use client";

import React, { useState } from "react";

interface DltHeader {
  id: string;
  header: string;
  type: "Transactional" | "Service Implicit" | "Promotional";
  portal: string;
  status: "APPROVED" | "PENDING" | "REJECTED";
  registeredDate: string;
}

interface DltTemplate {
  id: string;
  templateId: string;
  name: string;
  header: string;
  category: "Auth" | "Service" | "Promo";
  content: string;
  status: "ACTIVE" | "PENDING";
}

const INITIAL_HEADERS: DltHeader[] = [
  {
    id: "h1",
    header: "DIGDOS",
    type: "Service Implicit",
    portal: "Airtel / Smartping",
    status: "APPROVED",
    registeredDate: "12 Jan 2026",
  },
  {
    id: "h2",
    header: "DGDOTP",
    type: "Transactional",
    portal: "Jio DLT",
    status: "APPROVED",
    registeredDate: "14 Jan 2026",
  },
  {
    id: "h3",
    header: "DGDPRM",
    type: "Promotional",
    portal: "Vodafone-Idea DLT",
    status: "PENDING",
    registeredDate: "24 Feb 2026",
  },
];

const INITIAL_TEMPLATES: DltTemplate[] = [
  {
    id: "t1",
    templateId: "1107161829103982",
    name: "Customer OTP Login",
    header: "DGDOTP",
    category: "Auth",
    content: "Your Digital Dose login OTP is {#var#}. Valid for {#var#} mins. Do not share. - DIGDOS",
    status: "ACTIVE",
  },
  {
    id: "t2",
    templateId: "1107161829104421",
    name: "Order Out for Delivery",
    header: "DIGDOS",
    category: "Service",
    content: "Hi {#var#}, order #{#var#} is out for delivery with our executive {#var#}. Track at {#var#}",
    status: "ACTIVE",
  },
  {
    id: "t3",
    templateId: "1107161829105590",
    name: "Weekend Special Discount",
    header: "DGDPRM",
    category: "Promo",
    content: "Flash Sale! Get {#var#}% off on all Digital Dose plans. Use code {#var#}. Opt-out reply STOP",
    status: "PENDING",
  },
];

export default function VariantC() {
  const [headers, setHeaders] = useState<DltHeader[]>(INITIAL_HEADERS);
  const [templates, setTemplates] = useState<DltTemplate[]>(INITIAL_TEMPLATES);
  const [isNewHeaderModalOpen, setIsNewHeaderModalOpen] = useState(false);
  const [newHeaderName, setNewHeaderName] = useState("");
  const [newHeaderType, setNewHeaderType] = useState<"Transactional" | "Service Implicit" | "Promotional">("Transactional");

  // Character & Encoding Calculator state
  const [calcText, setCalcText] = useState(
    "Hi Sarah, your order #48290 is packed & ready to dispatch! Track delivery here: https://d-dose.link/82x 🎉"
  );

  // Check for non-GSM-7 characters
  const isUnicode = /[^\u0020-\u007E\r\n\t\u00A3\u00A5\u00E8\u00E9\u00F9\u00EC\u00F2\u00C7\u00D8\u00F8\u00C5\u00E5\u0394\u03A6\u0393\u039B\u03A9\u03A0\u03A8\u03A3\u0398\u039E\u00C6\u00E6\u00DF\u00C9\u00A4\u00A1\u00BF]/.test(
    calcText
  );

  const charLength = calcText.length;
  // Calculate segments
  let maxSingle = isUnicode ? 70 : 160;
  let maxMulti = isUnicode ? 67 : 153;
  let segments = 1;
  let remainingInSegment = maxSingle - charLength;

  if (charLength > maxSingle) {
    segments = Math.ceil(charLength / maxMulti);
    remainingInSegment = segments * maxMulti - charLength;
  }

  const handleCleanUnicode = () => {
    // Replace smart quotes and emojis with standard ASCII
    const cleaned = calcText
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201C\u201D]/g, '"')
      .replace(/[\u2013\u2014]/g, "-")
      .replace(/[\u2026]/g, "...")
      .replace(/[^\u0020-\u007E\r\n\t]/g, ""); // strip emojis & non-ascii
    setCalcText(cleaned);
  };

  const handleCreateHeader = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newHeaderName) return;
    const item: DltHeader = {
      id: "h" + Date.now(),
      header: newHeaderName.toUpperCase().substring(0, 6),
      type: newHeaderType,
      portal: "Jio / Airtel DLT",
      status: "PENDING",
      registeredDate: "Just now",
    };
    setHeaders([item, ...headers]);
    setNewHeaderName("");
    setIsNewHeaderModalOpen(false);
  };

  return (
    <div className="space-y-8 pb-24">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-amber-950 via-slate-900 to-orange-950 rounded-2xl p-6 text-white border border-amber-500/20 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-400/30">
              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              Variant C: DLT & Regulatory Compliance Studio
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Telecom Compliance & DLT Governance Studio
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Ensure 100% carrier delivery under TRAI (India) and US A2P 10DLC regulations. Manage Principal Entity registry, 6-character sender headers, and verified template binders.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800 text-center">
            <div className="px-3">
              <p className="text-[11px] text-slate-400 uppercase font-medium">DLT Entity ID</p>
              <p className="text-sm font-mono font-bold text-amber-400">PE_1001492024</p>
            </div>
            <div className="px-3 border-l border-slate-800">
              <p className="text-[11px] text-slate-400 uppercase font-medium">Compliance Health</p>
              <p className="text-base font-bold text-emerald-400">98% (A+)</p>
            </div>
            <div className="px-3 border-l border-slate-800">
              <p className="text-[11px] text-slate-400 uppercase font-medium">Registered Headers</p>
              <p className="text-base font-bold text-white">{headers.length} Approved</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: DLT Management + Live Character & Encoding Counter */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Cols: Registered Headers & Content Templates */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Sender Headers / Alphanumeric Sender IDs */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Registered Telecom Headers (Sender IDs)
                </h2>
                <p className="text-xs text-slate-500">
                  Approved 6-character alphanumeric identifiers passed directly to telecom towers
                </p>
              </div>
              <button
                onClick={() => setIsNewHeaderModalOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs transition shadow-sm"
              >
                + Register Header
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 uppercase text-[10px] font-mono">
                    <th className="py-2.5 px-3">Header (Sender ID)</th>
                    <th className="py-2.5 px-3">Type</th>
                    <th className="py-2.5 px-3">DLT Portal</th>
                    <th className="py-2.5 px-3">Registered</th>
                    <th className="py-2.5 px-3 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                  {headers.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-3 px-3">
                        <span className="font-mono font-bold text-sm text-slate-900 dark:text-white px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
                          {h.header}
                        </span>
                      </td>
                      <td className="py-3 px-3 font-medium text-slate-600 dark:text-slate-300">
                        {h.type}
                      </td>
                      <td className="py-3 px-3 text-slate-500">{h.portal}</td>
                      <td className="py-3 px-3 text-slate-400 font-mono text-[11px]">
                        {h.registeredDate}
                      </td>
                      <td className="py-3 px-3 text-right">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            h.status === "APPROVED"
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                              : "bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                          }`}
                        >
                          {h.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* DLT Content Templates */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Verified DLT Content Templates
                </h2>
                <p className="text-xs text-slate-500">
                  Pre-approved templates with dynamic variable insertion markers <code className="text-amber-600 font-mono">{"{#var#}"}</code>
                </p>
              </div>
              <span className="text-xs text-slate-400 font-mono">
                {templates.length} Active Templates
              </span>
            </div>

            <div className="space-y-3">
              {templates.map((t) => (
                <div
                  key={t.id}
                  className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/60 hover:border-slate-300 dark:hover:border-slate-700 transition"
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-slate-900 dark:text-white text-xs">
                        {t.name}
                      </span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                        {t.category}
                      </span>
                      <span className="text-[10px] font-mono text-slate-400">
                        Header: <span className="font-bold text-slate-700 dark:text-slate-300">{t.header}</span>
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-mono text-slate-400">
                        ID: <span className="text-amber-600 dark:text-amber-400 font-bold">{t.templateId}</span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          t.status === "ACTIVE"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                            : "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                  </div>

                  <p className="text-xs font-mono text-slate-700 dark:text-slate-300 bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-slate-200 dark:border-slate-800/80 leading-relaxed">
                    {t.content}
                  </p>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right Col: Live GSM-7 vs UCS-2 Encoding & Billing Segment Calculator */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h2 className="font-bold text-slate-900 dark:text-white text-sm flex items-center gap-2">
                <span>SMS Encoding & Segment Calculator</span>
              </h2>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                Live Inspector
              </span>
            </div>

            {/* Encoding warning */}
            {isUnicode ? (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-900 text-xs space-y-1">
                <div className="flex items-center justify-between font-bold text-rose-800 dark:text-rose-300">
                  <span>⚠️ UCS-2 Unicode Detected!</span>
                  <span>70 Chars/Segment</span>
                </div>
                <p className="text-rose-700 dark:text-rose-400 text-[11px] leading-relaxed">
                  Your message contains emojis or non-GSM characters. Carrier cost will increase because Unicode limits each SMS segment to 70 characters (instead of 160).
                </p>
                <button
                  type="button"
                  onClick={handleCleanUnicode}
                  className="mt-1 px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-bold text-[11px] transition shadow-sm"
                >
                  ✨ Auto-Strip Emojis & Sanitize to GSM-7
                </button>
              </div>
            ) : (
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-900 text-xs flex items-center justify-between text-emerald-800 dark:text-emerald-300">
                <span className="font-semibold flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  Standard GSM-7 Encoding
                </span>
                <span className="font-mono text-[11px] font-bold">160 Chars/Segment</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Live SMS Content Preview
              </label>
              <textarea
                rows={5}
                value={calcText}
                onChange={(e) => setCalcText(e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-amber-500 focus:outline-none font-mono"
              />
            </div>

            {/* Metrics Breakdown */}
            <div className="grid grid-cols-3 gap-2 text-center text-xs bg-slate-50 dark:bg-slate-800/60 p-3 rounded-xl border border-slate-200 dark:border-slate-800">
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  Characters
                </span>
                <span className="text-base font-bold text-slate-900 dark:text-white font-mono">
                  {charLength}
                </span>
              </div>
              <div className="border-x border-slate-200 dark:border-slate-700 px-1">
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  Billable Parts
                </span>
                <span
                  className={`text-base font-bold font-mono ${
                    segments > 1 ? "text-amber-600 dark:text-amber-400" : "text-emerald-600 dark:text-emerald-400"
                  }`}
                >
                  {segments} {segments === 1 ? "Part" : "Parts"}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 uppercase font-medium block">
                  Remaining
                </span>
                <span className="text-base font-bold text-slate-900 dark:text-white font-mono">
                  {remainingInSegment}
                </span>
              </div>
            </div>

            {/* TRAI Commercial Hours Notice */}
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/60 text-[11px] text-amber-900 dark:text-amber-300 space-y-1">
              <span className="font-bold flex items-center gap-1">
                <span>⏰</span> TRAI Quiet Hours Protection Active
              </span>
              <p className="text-amber-800/80 dark:text-amber-400 leading-relaxed">
                Promotional messages are legally restricted from dispatch between 9:00 PM and 9:00 AM local recipient time. OTP & Transactional alerts remain exempt 24/7.
              </p>
            </div>
          </div>
        </div>

      </div>

      {/* Register New Header Modal */}
      {isNewHeaderModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                Register New Telecom Header
              </h3>
              <button
                onClick={() => setIsNewHeaderModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleCreateHeader} className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Header Name (Exactly 6 Alphabetical Characters)
                </label>
                <input
                  type="text"
                  maxLength={6}
                  value={newHeaderName}
                  onChange={(e) => setNewHeaderName(e.target.value.toUpperCase())}
                  placeholder="DIGSMS"
                  className="w-full px-3 py-2 font-mono uppercase font-bold text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Header Category
                </label>
                <select
                  value={newHeaderType}
                  onChange={(e) => setNewHeaderType(e.target.value as any)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="Transactional">Transactional (OTP, 2FA, Banking alerts)</option>
                  <option value="Service Implicit">Service Implicit (Account updates, Shipping)</option>
                  <option value="Promotional">Promotional (Marketing, Discounts)</option>
                </select>
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsNewHeaderModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-bold"
                >
                  Submit for DLT Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
