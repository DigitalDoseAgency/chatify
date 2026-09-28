"use client";

import React, { useState } from "react";

interface FallbackRule {
  id: string;
  category: string;
  description: string;
  enabled: boolean;
  timeoutSeconds: number;
  primaryChannel: string;
  fallbackChannel: string;
  dltTemplateId: string;
}

const INITIAL_RULES: FallbackRule[] = [
  {
    id: "otp",
    category: "Authentication & Security (2FA)",
    description: "Login codes, OTP verifications, password reset links.",
    enabled: true,
    timeoutSeconds: 30,
    primaryChannel: "WhatsApp (Auth Template)",
    fallbackChannel: "SMS (High Priority Route)",
    dltTemplateId: "1107161829103982",
  },
  {
    id: "orders",
    category: "Order & Shipping Notifications",
    description: "Order confirmation, payment receipts, out-for-delivery tracking.",
    enabled: true,
    timeoutSeconds: 900, // 15 mins
    primaryChannel: "WhatsApp (Utility Template)",
    fallbackChannel: "SMS (Transactional Route)",
    dltTemplateId: "1107161829104421",
  },
  {
    id: "marketing",
    category: "Promotional & Re-engagement",
    description: "Flash sales, abandoned cart recovery, VIP discounts.",
    enabled: false,
    timeoutSeconds: 7200, // 2 hours
    primaryChannel: "WhatsApp (Marketing Template)",
    fallbackChannel: "SMS (Promotional DND Scrubbed)",
    dltTemplateId: "1107161829105590",
  },
];

export default function VariantB() {
  const [rules, setRules] = useState<FallbackRule[]>(INITIAL_RULES);
  const [selectedRule, setSelectedRule] = useState<string>("otp");

  // Simulation state
  const [simStep, setSimStep] = useState<"idle" | "sending-wa" | "wa-failed" | "evaluating-fallback" | "sms-delivered">("idle");

  const handleRunSimulation = () => {
    setSimStep("sending-wa");
    setTimeout(() => {
      setSimStep("wa-failed");
      setTimeout(() => {
        setSimStep("evaluating-fallback");
        setTimeout(() => {
          setSimStep("sms-delivered");
        }, 1200);
      }, 1000);
    }, 1200);
  };

  const handleToggleRule = (id: string) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handleUpdateTimeout = (id: string, newTimeout: number) => {
    setRules((prev) =>
      prev.map((r) => (r.id === id ? { ...r, timeoutSeconds: newTimeout } : r))
    );
  };

  return (
    <div className="space-y-8 pb-24">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-emerald-950 via-slate-900 to-teal-950 rounded-2xl p-6 text-white border border-emerald-500/20 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-400/30">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              Variant B: Dual-Channel Unified Messenger & Fallback Matrix
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Intelligent WhatsApp-to-SMS Failover Engine
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Never lose an OTP or high-value customer notification. If WhatsApp delivery fails, times out, or the 24-hr service window expires, this matrix instantly routes the message through SMS.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleRunSimulation}
              disabled={simStep !== "idle" && simStep !== "sms-delivered"}
              className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs sm:text-sm shadow-lg shadow-emerald-500/25 transition active:scale-95 flex items-center gap-2 disabled:opacity-50"
            >
              <span>⚡</span>
              <span>Test Simulated Failover</span>
            </button>
          </div>
        </div>
      </div>

      {/* Visual Pipeline Canvas */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <span>Visual Failover Routing Pipeline</span>
            <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-medium">
              Live Topology
            </span>
          </h2>
          <span className="text-xs text-slate-500">Autonomous Execution Trace</span>
        </div>

        {/* Pipeline steps */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 relative">
          
          {/* Node 1: Event Trigger */}
          <div className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-[10px] font-mono uppercase font-bold text-slate-400">Trigger Source</span>
                <span className="w-2 h-2 rounded-full bg-blue-500"></span>
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-sm">Application Event</h3>
              <p className="text-xs text-slate-500 mt-1">REST API / Webhook payload received (e.g. OTP verification).</p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 text-[11px] font-mono text-slate-600 dark:text-slate-400">
              Payload: <span className="text-blue-600 dark:text-blue-400">{`{ phone, otp, tag }`}</span>
            </div>
          </div>

          {/* Node 2: Primary Channel (WhatsApp) */}
          <div className={`p-4 rounded-xl border transition-all ${
            simStep === "sending-wa" 
              ? "border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/20" 
              : simStep === "wa-failed" || simStep === "evaluating-fallback" || simStep === "sms-delivered"
              ? "border-red-400 dark:border-red-800 bg-red-50/10"
              : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          }`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono uppercase font-bold text-slate-400">Channel 1 (Primary)</span>
              <span className="text-xs px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 font-bold">
                WhatsApp Cloud API
              </span>
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Meta Delivery Attempt</h3>
            <p className="text-xs text-slate-500 mt-1">
              Dispatched to WhatsApp Business Account. Listens for read receipt or bounce webhook.
            </p>
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">Status:</span>
              {simStep === "sending-wa" && <span className="text-emerald-500 font-semibold animate-pulse">Sending...</span>}
              {simStep === "wa-failed" && <span className="text-red-500 font-bold">Undelivered (Timeout)</span>}
              {simStep === "idle" && <span className="text-slate-600 dark:text-slate-400 font-mono">Standby</span>}
              {(simStep === "evaluating-fallback" || simStep === "sms-delivered") && (
                <span className="text-red-500 font-bold">Failed (Code 131026)</span>
              )}
            </div>
          </div>

          {/* Node 3: Failover Condition Evaluator */}
          <div className={`p-4 rounded-xl border transition-all ${
            simStep === "evaluating-fallback"
              ? "border-amber-500 ring-2 ring-amber-500/30 bg-amber-50/20"
              : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          }`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono uppercase font-bold text-slate-400">Gate</span>
              <span className="text-xs px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 font-bold">
                Fallback Matrix
              </span>
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">SLA & Timeout Audit</h3>
            <p className="text-xs text-slate-500 mt-1">
              Evaluates category policy. Checks if recipient has opt-in and translates template parameters.
            </p>
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">Timeout Threshold:</span>
              <span className="font-mono font-bold text-amber-600 dark:text-amber-400">30 seconds</span>
            </div>
          </div>

          {/* Node 4: Secondary Channel (SMS) */}
          <div className={`p-4 rounded-xl border transition-all ${
            simStep === "sms-delivered"
              ? "border-emerald-500 ring-2 ring-emerald-500/30 bg-emerald-50/20"
              : "border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950"
          }`}>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono uppercase font-bold text-slate-400">Channel 2 (Backup)</span>
              <span className="text-xs px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300 font-bold">
                Carrier SMS
              </span>
            </div>
            <h3 className="font-bold text-slate-900 dark:text-white text-sm">Direct Telecom Push</h3>
            <p className="text-xs text-slate-500 mt-1">
              High-priority GSM telecom route delivers plain text SMS to recipient device.
            </p>
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">SMS Status:</span>
              {simStep === "sms-delivered" ? (
                <span className="text-emerald-500 font-bold flex items-center gap-1">
                  ✓ DELIVERED (140ms)
                </span>
              ) : (
                <span className="text-slate-400">Ready</span>
              )}
            </div>
          </div>

        </div>

        {/* Live Simulation status banner */}
        {simStep !== "idle" && (
          <div className="mt-5 p-3.5 rounded-xl bg-slate-950 text-white text-xs flex items-center justify-between border border-slate-800">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
              <span className="font-mono text-emerald-400">Simulation Stream:</span>
              <span className="text-slate-200">
                {simStep === "sending-wa" && "1. Sending initial WhatsApp template..."}
                {simStep === "wa-failed" && "2. WhatsApp recipient offline (Meta Error 131026) - Timeout triggered!"}
                {simStep === "evaluating-fallback" && "3. Evaluating Rule 'Authentication 2FA': Fallback criteria satisfied. Translating parameters to DLT template..."}
                {simStep === "sms-delivered" && "4. SUCCESS! Dispatched SMS via Carrier Route: Delivered to +91 98765 43210 in 140ms."}
              </span>
            </div>
            <button
              onClick={() => setSimStep("idle")}
              className="text-slate-400 hover:text-white underline text-[11px]"
            >
              Reset
            </button>
          </div>
        )}
      </div>

      {/* Rules Configuration Matrix Table */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Cols: Failover Rules */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Channel Failover Rules by Message Category
            </h2>
            <span className="text-xs text-slate-500">Fine-tune timeouts & priority</span>
          </div>

          <div className="space-y-4">
            {rules.map((rule) => {
              const isSelected = selectedRule === rule.id;
              return (
                <div
                  key={rule.id}
                  onClick={() => setSelectedRule(rule.id)}
                  className={`rounded-2xl p-5 border transition-all bg-white dark:bg-slate-900 cursor-pointer ${
                    isSelected
                      ? "border-emerald-500 shadow-md ring-1 ring-emerald-500/20"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="font-bold text-slate-900 dark:text-white text-base">
                          {rule.category}
                        </h3>
                        {rule.enabled ? (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                            AUTO-FAILOVER ACTIVE
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            DISABLED
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-1">{rule.description}</p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleRule(rule.id);
                      }}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                        rule.enabled ? "bg-emerald-500" : "bg-slate-300 dark:bg-slate-700"
                      }`}
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow ring-0 transition duration-200 ease-in-out ${
                          rule.enabled ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Channel route summary & timeout slider */}
                  <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <span className="text-[11px] font-semibold text-slate-500 block">
                        Channel Handshake Route
                      </span>
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
                        <span className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[11px]">
                          {rule.primaryChannel}
                        </span>
                        <span className="text-emerald-500">➔</span>
                        <span className="px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 font-mono text-[11px]">
                          {rule.fallbackChannel}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-500">
                          WhatsApp Undelivered Timeout
                        </span>
                        <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                          {rule.timeoutSeconds >= 60
                            ? `${Math.round(rule.timeoutSeconds / 60)} min`
                            : `${rule.timeoutSeconds} sec`}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={15}
                        max={rule.id === "otp" ? 120 : 3600}
                        step={15}
                        value={rule.timeoutSeconds}
                        onChange={(e) =>
                          handleUpdateTimeout(rule.id, parseInt(e.target.value, 10))
                        }
                        className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-emerald-500"
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Col: Template Translation Preview */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-sm flex items-center justify-between">
              <span>Automatic Template Translation</span>
              <span className="text-[10px] text-slate-400 font-mono">Dual-Render</span>
            </h3>

            <div className="space-y-3">
              {/* WhatsApp Version Preview */}
              <div className="p-3 rounded-xl bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/60 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-emerald-800 dark:text-emerald-400">
                  <span>📱 WhatsApp Rich Template</span>
                  <span>Interactive</span>
                </div>
                <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-emerald-100 dark:border-emerald-900 text-xs text-slate-800 dark:text-slate-200 shadow-sm leading-relaxed">
                  <p className="font-bold">🔐 Security Alert: Digital Dose</p>
                  <p className="mt-1">
                    Your verification code is <span className="font-mono font-bold text-emerald-600">482910</span>. Do not share this OTP with anyone.
                  </p>
                  <div className="mt-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-center text-[11px] text-emerald-600 font-semibold">
                    [ Copy Code ]
                  </div>
                </div>
              </div>

              {/* Automatic SMS Translation Preview */}
              <div className="p-3 rounded-xl bg-blue-50/50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-900/60 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-blue-800 dark:text-blue-400">
                  <span>✉️ SMS Fallback Translation</span>
                  <span>142 chars • GSM-7</span>
                </div>
                <div className="bg-white dark:bg-slate-900 p-2.5 rounded-lg border border-blue-100 dark:border-blue-900 text-xs text-slate-800 dark:text-slate-200 shadow-sm leading-relaxed font-mono">
                  Your Digital Dose OTP is 482910. Valid for 10 mins. Never share your OTP with anyone. DLT-TE: 1107161829103982
                </div>
              </div>
            </div>

            <div className="pt-2 text-[11px] text-slate-500 leading-relaxed">
              Variables <code className="text-emerald-600">{"{{1}}"}</code> are mapped automatically across both protocols without requiring dual API calls from your application.
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
