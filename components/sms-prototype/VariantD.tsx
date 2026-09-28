"use client";

import React, { useState } from "react";

type CodeLang = "curl" | "node" | "python" | "go";

interface WebhookEvent {
  id: string;
  type: "sms.delivered" | "sms.dispatched" | "sms.failed" | "sms.inbound_reply";
  statusCode: number;
  phone: string;
  carrier: string;
  latencyMs: number;
  timestamp: string;
  payload: any;
}

const INITIAL_EVENTS: WebhookEvent[] = [
  {
    id: "evt_99182a",
    type: "sms.delivered",
    statusCode: 200,
    phone: "+919876543210",
    carrier: "Bharti Airtel (MCC 404 MNC 45)",
    latencyMs: 142,
    timestamp: "15:42:10.820",
    payload: {
      event: "sms.delivered",
      message_id: "sm_live_9812401",
      to: "+919876543210",
      sender_id: "DIGDOS",
      segments: 1,
      encoding: "GSM-7",
      status: "delivered",
      carrier_dlr: "DELIVRD",
      delivered_at: "2026-09-26T15:42:10.810Z",
      cost_usd: 0.0075,
    },
  },
  {
    id: "evt_99182b",
    type: "sms.dispatched",
    statusCode: 200,
    phone: "+919811223344",
    carrier: "Reliance Jio (MCC 405 MNC 840)",
    latencyMs: 98,
    timestamp: "15:41:45.105",
    payload: {
      event: "sms.dispatched",
      message_id: "sm_live_9812400",
      to: "+919811223344",
      sender_id: "DGDOTP",
      segments: 1,
      status: "sent_to_carrier",
      carrier_switch: "JIO_MUM_GATEWAY_3",
    },
  },
  {
    id: "evt_99182c",
    type: "sms.failed",
    statusCode: 422,
    phone: "+919899001122",
    carrier: "Vodafone Idea (MCC 404 MNC 20)",
    latencyMs: 410,
    timestamp: "15:40:12.390",
    payload: {
      event: "sms.failed",
      message_id: "sm_live_9812399",
      to: "+919899001122",
      error_code: "DND_ACTIVE",
      error_message: "Recipient number is registered on National Do Not Call (NDNC) registry.",
      carrier_dlr: "UNDELIV_DND_BLOCK",
    },
  },
  {
    id: "evt_99182d",
    type: "sms.inbound_reply",
    statusCode: 200,
    phone: "+919876543210",
    carrier: "Bharti Airtel",
    latencyMs: 110,
    timestamp: "15:39:50.010",
    payload: {
      event: "sms.inbound_reply",
      from: "+919876543210",
      to_shortcode: "56767",
      body: "YES",
      received_at: "2026-09-26T15:39:50.005Z",
    },
  },
];

export default function VariantD() {
  const [activeLang, setActiveLang] = useState<CodeLang>("curl");
  const [apiKeyVisible, setApiKeyVisible] = useState(false);
  const [events, setEvents] = useState<WebhookEvent[]>(INITIAL_EVENTS);
  const [selectedEvent, setSelectedEvent] = useState<WebhookEvent>(INITIAL_EVENTS[0]);
  const [filterType, setFilterType] = useState<string>("all");
  const [copiedCode, setCopiedCode] = useState(false);
  const [isSimulatingDispatch, setIsSimulatingDispatch] = useState(false);

  // Dynamic code parameters
  const targetPhone = "+919876543210";
  const senderId = "DIGDOS";
  const messageBody = "Your Digital Dose security PIN is 849201. Do not share.";

  const getCodeSnippet = () => {
    switch (activeLang) {
      case "curl":
        return `curl -X POST https://api.digitaldose.app/v1/sms/send \\
  -H "Authorization: Bearer sk_live_9a8f2bc0182740e" \\
  -H "Content-Type: application/json" \\
  -d '{
    "to": "${targetPhone}",
    "sender_id": "${senderId}",
    "message": "${messageBody}",
    "dlt_template_id": "1107161829103982",
    "webhook_url": "https://yourapp.com/webhooks/sms/dlr"
  }'`;
      case "node":
        return `import { DigitalDoseSMS } from "@digitaldose/sdk";

const sms = new DigitalDoseSMS({
  apiKey: process.env.DIGITALDOSE_API_KEY,
});

const response = await sms.messages.send({
  to: "${targetPhone}",
  senderId: "${senderId}",
  message: "${messageBody}",
  dltTemplateId: "1107161829103982",
  webhookUrl: "https://yourapp.com/webhooks/sms/dlr",
});

console.log("Dispatched SID:", response.messageId);`;
      case "python":
        return `from digitaldose import SMSClient

client = SMSClient(api_key="sk_live_9a8f2bc0182740e")

message = client.sms.create(
    to="${targetPhone}",
    sender_id="${senderId}",
    body="${messageBody}",
    dlt_template_id="1107161829103982",
    webhook_url="https://yourapp.com/webhooks/sms/dlr"
)

print(f"Message dispatched: {message.id}")`;
      case "go":
        return `package main

import (
    "context"
    "fmt"
    "github.com/digitaldose/sms-go"
)

func main() {
    client := sms.NewClient("sk_live_9a8f2bc0182740e")
    msg, err := client.Send(context.Background(), &sms.SendParams{
        To:            "${targetPhone}",
        SenderID:      "${senderId}",
        Message:       "${messageBody}",
        DLTTemplateID: "1107161829103982",
    })
    if err != nil {
        panic(err)
    }
    fmt.Println("Message SID:", msg.ID)
}`;
    }
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(getCodeSnippet());
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleFireMockEvent = () => {
    setIsSimulatingDispatch(true);
    setTimeout(() => {
      const newEvt: WebhookEvent = {
        id: "evt_" + Math.random().toString(36).substring(2, 8),
        type: "sms.delivered",
        statusCode: 200,
        phone: "+919" + Math.floor(100000000 + Math.random() * 900000000),
        carrier: "Bharti Airtel Direct Route",
        latencyMs: Math.floor(110 + Math.random() * 80),
        timestamp: new Date().toTimeString().split(" ")[0] + "." + Math.floor(100 + Math.random() * 899),
        payload: {
          event: "sms.delivered",
          message_id: "sm_live_" + Math.random().toString(36).substring(2, 9),
          to: "+919876543210",
          sender_id: "DIGDOS",
          segments: 1,
          status: "delivered",
          signature: "sha256=" + Math.random().toString(36).substring(2, 16),
          timestamp: new Date().toISOString(),
        },
      };
      setEvents([newEvt, ...events]);
      setSelectedEvent(newEvt);
      setIsSimulatingDispatch(false);
    }, 700);
  };

  const filteredEvents = events.filter((e) => {
    if (filterType === "all") return true;
    if (filterType === "delivered") return e.type === "sms.delivered";
    if (filterType === "failed") return e.type === "sms.failed";
    if (filterType === "inbound") return e.type === "sms.inbound_reply";
    return true;
  });

  return (
    <div className="space-y-8 pb-24">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-purple-950 via-slate-900 to-indigo-950 rounded-2xl p-6 text-white border border-purple-500/20 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-purple-500/20 text-purple-300 border border-purple-400/30">
              <span className="w-2 h-2 rounded-full bg-purple-400"></span>
              Variant D: Developer API Terminal & Webhook Inspector
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              Developer-First API Terminal & DLR Stream
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Programmatic REST SMS integration built for engineering teams. Test endpoints with auto-generated SDK snippets, configure scoped API tokens, and inspect real-time carrier delivery receipt (DLR) webhook payloads.
            </p>
          </div>

          {/* Quick API Key Box */}
          <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800 text-xs space-y-2 w-full lg:w-auto">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[10px] uppercase font-bold text-slate-400">Production Key</span>
              <button
                onClick={() => setApiKeyVisible(!apiKeyVisible)}
                className="text-[11px] text-purple-400 hover:text-purple-300 font-semibold"
              >
                {apiKeyVisible ? "Hide" : "Reveal"}
              </button>
            </div>
            <div className="font-mono bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-800 text-slate-200 flex items-center justify-between gap-3">
              <span>{apiKeyVisible ? "sk_live_9a8f2bc0182740e9" : "sk_live_••••••••••••••••"}</span>
              <button
                onClick={() => {
                  navigator.clipboard.writeText("sk_live_9a8f2bc0182740e9");
                }}
                className="text-[10px] text-slate-400 hover:text-white"
                title="Copy Key"
              >
                Copy
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split Workbench: Code IDE on Left, Webhook Stream on Right */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Left Col: Interactive Code Snippet IDE */}
        <div className="bg-slate-950 rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col">
          {/* IDE Header */}
          <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-full bg-red-500/80"></span>
                <span className="w-3 h-3 rounded-full bg-yellow-500/80"></span>
                <span className="w-3 h-3 rounded-full bg-green-500/80"></span>
              </div>
              <span className="text-xs font-mono font-semibold text-slate-300 ml-2">
                POST /v1/sms/send
              </span>
            </div>

            {/* Language Switcher Tabs */}
            <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800">
              {(["curl", "node", "python", "go"] as CodeLang[]).map((lang) => (
                <button
                  key={lang}
                  onClick={() => setActiveLang(lang)}
                  className={`px-2.5 py-1 rounded text-xs font-mono transition ${
                    activeLang === lang
                      ? "bg-purple-600 text-white font-bold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {lang === "curl" ? "cURL" : lang === "node" ? "Node.js" : lang === "python" ? "Python" : "Go"}
                </button>
              ))}
            </div>
          </div>

          {/* Code Viewer Block */}
          <div className="p-4 flex-1 font-mono text-xs text-slate-300 overflow-x-auto leading-relaxed bg-slate-950 selection:bg-purple-500/30">
            <pre>
              <code>{getCodeSnippet()}</code>
            </pre>
          </div>

          {/* IDE Footer Actions */}
          <div className="p-3 bg-slate-900/80 border-t border-slate-800 flex items-center justify-between text-xs">
            <span className="text-slate-500 font-mono text-[11px]">
              Response SLA: &lt;150ms • Auto-retry enabled
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyCode}
                className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition"
              >
                {copiedCode ? "✓ Copied" : "Copy Snippet"}
              </button>
              <button
                type="button"
                onClick={handleFireMockEvent}
                disabled={isSimulatingDispatch}
                className="px-4 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold transition flex items-center gap-1.5 shadow-md shadow-purple-600/20"
              >
                {isSimulatingDispatch ? "Executing..." : "▶ Run in Sandbox"}
              </button>
            </div>
          </div>
        </div>

        {/* Right Col: Live Webhook & DLR Stream Inspector */}
        <div className="bg-slate-950 rounded-2xl border border-slate-800 shadow-xl overflow-hidden flex flex-col">
          {/* Header */}
          <div className="px-4 py-3 bg-slate-900 border-b border-slate-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping"></span>
              <h2 className="text-xs font-mono font-bold text-white uppercase tracking-wider">
                Live Webhook & DLR Stream
              </h2>
            </div>

            {/* Filter buttons */}
            <div className="flex items-center gap-1 text-[11px] font-mono">
              {["all", "delivered", "failed", "inbound"].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilterType(f)}
                  className={`px-2 py-0.5 rounded capitalize ${
                    filterType === f
                      ? "bg-slate-800 text-white font-bold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Event Stream List */}
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-900 bg-slate-950 border-b border-slate-800">
            {filteredEvents.map((evt) => {
              const isSelected = selectedEvent?.id === evt.id;
              return (
                <div
                  key={evt.id}
                  onClick={() => setSelectedEvent(evt)}
                  className={`p-3 text-xs cursor-pointer flex items-center justify-between transition ${
                    isSelected
                      ? "bg-purple-950/40 border-l-4 border-purple-500"
                      : "hover:bg-slate-900/60"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                        evt.statusCode === 200
                          ? "bg-emerald-950 text-emerald-400 border border-emerald-800/60"
                          : "bg-rose-950 text-rose-400 border border-rose-800/60"
                      }`}
                    >
                      {evt.statusCode}
                    </span>
                    <div>
                      <span className="font-mono font-bold text-slate-200">{evt.type}</span>
                      <span className="text-slate-500 ml-2 font-mono text-[11px]">
                        {evt.phone}
                      </span>
                    </div>
                  </div>

                  <div className="text-right text-[11px] font-mono text-slate-400">
                    <span className="text-purple-400 font-bold">{evt.latencyMs}ms</span>
                    <span className="ml-2 text-slate-500">{evt.timestamp}</span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* JSON Payload Inspector */}
          <div className="p-4 flex-1 bg-slate-900/50 flex flex-col">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] uppercase font-bold text-slate-400 font-mono">
                Selected Event Payload (JSON)
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                Event ID: {selectedEvent?.id}
              </span>
            </div>

            <pre className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-[11px] font-mono text-emerald-400 overflow-x-auto flex-1">
              {JSON.stringify(selectedEvent?.payload, null, 2)}
            </pre>

            <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>Carrier: {selectedEvent?.carrier}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(JSON.stringify(selectedEvent?.payload, null, 2));
                }}
                className="text-purple-400 hover:text-purple-300 font-semibold"
              >
                Copy JSON Payload
              </button>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
