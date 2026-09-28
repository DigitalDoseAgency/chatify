"use client";

import React, { useState } from "react";

interface Provider {
  id: string;
  name: string;
  tagline: string;
  logo: string;
  badge: string;
  status: "connected" | "available" | "error";
  isPrimary?: boolean;
  senderId?: string;
  balance?: string;
  deliveryRate?: string;
  avgLatency?: string;
}

const INITIAL_PROVIDERS: Provider[] = [
  {
    id: "twilio",
    name: "Twilio",
    tagline: "Global telecom network with 99.99% uptime and carrier routing.",
    logo: "🔴",
    badge: "Tier 1 Carrier",
    status: "connected",
    isPrimary: true,
    senderId: "DIGDOSE",
    balance: "$84.20",
    deliveryRate: "99.8%",
    avgLatency: "180ms",
  },
  {
    id: "aws-sns",
    name: "Amazon SNS",
    tagline: "Scalable SMS push notifications via AWS infrastructure.",
    logo: "🟧",
    badge: "AWS Cloud",
    status: "connected",
    isPrimary: false,
    senderId: "DOSEOTP",
    balance: "AWS PayG",
    deliveryRate: "99.1%",
    avgLatency: "240ms",
  },
  {
    id: "vonage",
    name: "Vonage (Nexmo)",
    tagline: "High-throughput transactional and 2FA messaging.",
    logo: "⬛",
    badge: "Global Reach",
    status: "available",
  },
  {
    id: "sinch",
    name: "Sinch",
    tagline: "Enterprise mobile messaging with localized carrier direct routes.",
    logo: "🟨",
    badge: "Enterprise",
    status: "available",
  },
  {
    id: "plivo",
    name: "Plivo",
    tagline: "Direct-to-carrier SMS messaging API with cost-effective pricing.",
    logo: "🟦",
    badge: "Developer Choice",
    status: "available",
  },
  {
    id: "smpp",
    name: "Custom SMPP / HTTP Gateway",
    tagline: "Direct bind to telecom BSNL, Airtel, Jio, or local aggregator.",
    logo: "⚙️",
    badge: "Private Gateway",
    status: "available",
  },
];

export default function VariantA() {
  const [providers, setProviders] = useState<Provider[]>(INITIAL_PROVIDERS);
  const [selectedProvider, setSelectedProvider] = useState<Provider | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Sandbox Test Dispatcher State
  const [testToPhone, setTestToPhone] = useState("+91 98765 43210");
  const [testSenderId, setTestSenderId] = useState("DIGDOSE");
  const [testMessage, setTestMessage] = useState("Your verification code is 482910. Valid for 10 minutes. - Digital Dose");
  const [isSendingTest, setIsSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{
    id: string;
    status: "QUEUED" | "SENT" | "DELIVERED";
    latency: string;
    timestamp: string;
  } | null>(null);

  // Drawer form state
  const [apiKey, setApiKey] = useState("AC_live_98a72b109e44bc601");
  const [apiSecret, setApiSecret] = useState("••••••••••••••••••••••••");
  const [pingStatus, setPingStatus] = useState<"idle" | "testing" | "success">("idle");

  const handleTestPing = () => {
    setPingStatus("testing");
    setTimeout(() => {
      setPingStatus("success");
    }, 900);
  };

  const handleSendTestSms = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSendingTest(true);
    setTestResult(null);

    setTimeout(() => {
      setTestResult({
        id: "SM" + Math.random().toString(36).substring(2, 10).toUpperCase(),
        status: "DELIVERED",
        latency: "148ms",
        timestamp: new Date().toLocaleTimeString(),
      });
      setIsSendingTest(false);
    }, 1200);
  };

  const handleToggleConnection = (providerId: string) => {
    setProviders((prev) =>
      prev.map((p) => {
        if (p.id === providerId) {
          const newStatus = p.status === "connected" ? "available" : "connected";
          return { ...p, status: newStatus, isPrimary: newStatus === "connected" && !prev.some(x => x.isPrimary) };
        }
        return p;
      })
    );
  };

  return (
    <div className="space-y-8 pb-24">
      {/* Top Banner & Architecture Explainer */}
      <div className="bg-gradient-to-r from-blue-900/90 via-slate-900 to-indigo-950 rounded-2xl p-6 text-white border border-blue-500/20 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-blue-500/20 text-blue-300 border border-blue-400/30">
              <span className="w-2 h-2 rounded-full bg-blue-400 animate-pulse"></span>
              Variant A: Provider Marketplace & Gateway Hub
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              SMS Provider Catalog & Direct Bindings
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Connect leading SMS aggregators or your own custom SMPP/HTTP carrier pipeline. Configure dual-provider redundancy with auto-failover if primary gateway latency degrades.
            </p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-950/60 p-3.5 rounded-xl border border-slate-800 text-center">
            <div className="px-3">
              <p className="text-[11px] text-slate-400 uppercase font-medium">Active Gateways</p>
              <p className="text-xl font-bold text-emerald-400">2 Connected</p>
            </div>
            <div className="px-3 border-l border-slate-800">
              <p className="text-[11px] text-slate-400 uppercase font-medium">Avg Latency</p>
              <p className="text-xl font-bold text-blue-400">180 ms</p>
            </div>
            <div className="px-3 border-l border-slate-800">
              <p className="text-[11px] text-slate-400 uppercase font-medium">Monthly Dispatched</p>
              <p className="text-xl font-bold text-white">48,290</p>
            </div>
            <div className="px-3 border-l border-slate-800">
              <p className="text-[11px] text-slate-400 uppercase font-medium">Delivery Rate</p>
              <p className="text-xl font-bold text-emerald-400">99.7%</p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Provider Marketplace Cards + Sandbox Tester */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left 2 Cols: Provider Catalog */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <span>Installed & Available Gateways</span>
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
                {providers.length}
              </span>
            </h2>
            <span className="text-xs text-slate-500">Click any provider to configure credentials</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {providers.map((p) => {
              const isConnected = p.status === "connected";
              return (
                <div
                  key={p.id}
                  onClick={() => setSelectedProvider(p)}
                  className={`group relative rounded-xl p-5 border transition-all cursor-pointer bg-white dark:bg-slate-900 ${
                    isConnected
                      ? "border-emerald-500/40 shadow-sm hover:border-emerald-500 hover:shadow-md"
                      : "border-slate-200 dark:border-slate-800 hover:border-blue-400 hover:shadow-sm"
                  }`}
                >
                  {/* Status Tag */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="text-3xl p-2 rounded-xl bg-slate-100 dark:bg-slate-800/80">
                        {p.logo}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-bold text-slate-900 dark:text-white text-base">
                            {p.name}
                          </h3>
                          {p.isPrimary && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-700">
                              PRIMARY
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400 font-medium">
                          {p.badge}
                        </span>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-semibold ${
                        isConnected
                          ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800"
                          : "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          isConnected ? "bg-emerald-500" : "bg-slate-400"
                        }`}
                      ></span>
                      {isConnected ? "Connected" : "Not Linked"}
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-slate-600 dark:text-slate-400 line-clamp-2 leading-relaxed">
                    {p.tagline}
                  </p>

                  {/* Connected stats row */}
                  {isConnected && (
                    <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-3 gap-2 text-center text-xs">
                      <div>
                        <span className="text-[10px] text-slate-400 block">Sender ID</span>
                        <span className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {p.senderId || "—"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Delivery</span>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                          {p.deliveryRate || "99%"}
                        </span>
                      </div>
                      <div>
                        <span className="text-[10px] text-slate-400 block">Balance</span>
                        <span className="font-semibold text-slate-800 dark:text-slate-200">
                          {p.balance || "Active"}
                        </span>
                      </div>
                    </div>
                  )}

                  <div className="mt-4 flex items-center justify-between pt-2 text-xs">
                    <span className="text-blue-600 dark:text-blue-400 font-semibold group-hover:underline flex items-center gap-1">
                      Configure Settings
                      <span>→</span>
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleConnection(p.id);
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold transition ${
                        isConnected
                          ? "text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40"
                          : "bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                      }`}
                    >
                      {isConnected ? "Disconnect" : "Quick Connect"}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right Col: Live Sandbox Test SMS Console */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
            <div className="flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping"></span>
              <h2 className="font-bold text-slate-900 dark:text-white text-base">
                Interactive Test Dispatcher
              </h2>
            </div>
            <p className="text-xs text-slate-500 mt-2 mb-4 leading-relaxed">
              Verify your active gateway right now by firing a real-time synthetic test SMS through your primary provider route.
            </p>

            <form onSubmit={handleSendTestSms} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Recipient Phone (E.164 format)
                </label>
                <input
                  type="text"
                  value={testToPhone}
                  onChange={(e) => setTestToPhone(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  placeholder="+91 98765 43210"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Route Through
                  </label>
                  <select
                    value={testSenderId}
                    onChange={(e) => setTestSenderId(e.target.value)}
                    className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="DIGDOSE">Twilio (DIGDOSE)</option>
                    <option value="DOSEOTP">AWS SNS (DOSEOTP)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    Encoding
                  </label>
                  <div className="px-2.5 py-2 text-xs rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700 font-mono">
                    GSM-7 (Standard)
                  </div>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Message Body
                  </label>
                  <span className="text-[10px] text-slate-400">
                    {testMessage.length} chars (1 SMS segment)
                  </span>
                </div>
                <textarea
                  rows={3}
                  value={testMessage}
                  onChange={(e) => setTestMessage(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={isSendingTest}
                className="w-full py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 active:scale-98 transition flex items-center justify-center gap-2 shadow-md shadow-blue-600/20 disabled:opacity-50"
              >
                {isSendingTest ? (
                  <>
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8H4z" />
                    </svg>
                    Dispatching via Telecom Carrier...
                  </>
                ) : (
                  <>
                    <span>🚀 Dispatch Live Test SMS</span>
                  </>
                )}
              </button>
            </form>

            {/* Test Results Output */}
            {testResult && (
              <div className="mt-4 p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs space-y-2 animate-in fade-in duration-200">
                <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300 font-bold">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    SMS Handshake Confirmed
                  </span>
                  <span className="font-mono text-[11px]">{testResult.latency}</span>
                </div>
                <div className="font-mono text-[11px] text-slate-700 dark:text-slate-300 bg-white/70 dark:bg-slate-900/70 p-2 rounded border border-emerald-100 dark:border-emerald-900 space-y-1">
                  <div><span className="text-slate-400">Message SID:</span> {testResult.id}</div>
                  <div><span className="text-slate-400">Delivery Status:</span> <span className="text-emerald-600 dark:text-emerald-400 font-bold">{testResult.status}</span></div>
                  <div><span className="text-slate-400">Delivered At:</span> {testResult.timestamp}</div>
                </div>
              </div>
            )}
          </div>

          {/* Redundancy Note */}
          <div className="p-4 rounded-xl bg-slate-100 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-400 space-y-2">
            <span className="font-bold text-slate-800 dark:text-slate-200 block">
              💡 Automated Carrier Failover
            </span>
            <p>
              When both Twilio and AWS SNS are active, any transient 5xx telecom route error will trigger instant failover in under 200ms.
            </p>
          </div>
        </div>

      </div>

      {/* Provider Details Configuration Slide-Over Modal */}
      {selectedProvider && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <span className="text-2xl">{selectedProvider.logo}</span>
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-lg">
                    {selectedProvider.name} Credentials
                  </h3>
                  <span className="text-xs text-slate-400">Gateway API Configuration</span>
                </div>
              </div>
              <button
                onClick={() => setSelectedProvider(null)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Account SID / API Key
                </label>
                <input
                  type="text"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Auth Token / Secret
                </label>
                <input
                  type="password"
                  value={apiSecret}
                  onChange={(e) => setApiSecret(e.target.value)}
                  className="w-full px-3 py-2 font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Inbound Webhook Callback URL
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value="https://api.digitaldose.app/webhooks/sms/inbound"
                    className="w-full px-3 py-2 font-mono text-[11px] rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText("https://api.digitaldose.app/webhooks/sms/inbound");
                      setCopiedWebhook(true);
                      setTimeout(() => setCopiedWebhook(false), 2000);
                    }}
                    className="px-3 py-2 rounded-lg bg-slate-200 dark:bg-slate-700 font-semibold hover:bg-slate-300 text-slate-700 dark:text-slate-200 shrink-0"
                  >
                    {copiedWebhook ? "Copied!" : "Copy"}
                  </button>
                </div>
              </div>

              {/* Ping Connection Test */}
              <div className="pt-2 flex items-center justify-between">
                <button
                  type="button"
                  onClick={handleTestPing}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5"
                >
                  {pingStatus === "testing" ? "Pinging..." : "Test Connection Ping"}
                </button>
                {pingStatus === "success" && (
                  <span className="text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1">
                    ✓ Handshake 200 OK (162ms)
                  </span>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedProvider(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => setSelectedProvider(null)}
                className="px-5 py-2 rounded-xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white shadow-md shadow-blue-600/20"
              >
                Save & Activate
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
