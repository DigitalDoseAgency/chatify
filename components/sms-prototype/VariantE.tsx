"use client";

import React, { useState } from "react";

interface AudienceSegment {
  id: string;
  name: string;
  count: number;
  description: string;
  badge: string;
}

const SEGMENTS: AudienceSegment[] = [
  {
    id: "cart",
    name: "Abandoned Checkout (Last 48h)",
    count: 1240,
    description: "Shoppers who initiated checkout but did not complete payment.",
    badge: "High Intent",
  },
  {
    id: "vip",
    name: "VIP High-Spenders",
    count: 4820,
    description: "Customers who made 3+ purchases in the last 90 days.",
    badge: "Top Tier",
  },
  {
    id: "wa-inactive",
    name: "WhatsApp Inactive (Last 30 Days)",
    count: 12900,
    description: "Contacts whose WhatsApp messages bounced or went unread.",
    badge: "Omnichannel Re-engage",
  },
  {
    id: "all",
    name: "All Verified SMS Opt-ins",
    count: 48100,
    description: "Full customer database with explicit TRAI/FCC consent.",
    badge: "Full Reach",
  },
];

export default function VariantE() {
  const [campaignName, setCampaignName] = useState("Weekend Flash Sale - 40% OFF");
  const [selectedSegmentId, setSelectedSegmentId] = useState("cart");
  const [senderId, setSenderId] = useState("DIGDOS");
  const [messageBody, setMessageBody] = useState(
    "Hi {{First Name}}, your cart is waiting! Use code FLASH40 for 40% off your order today only: https://d-dose.link/cart-40. Reply STOP to opt out."
  );
  const [shortenLinks, setShortenLinks] = useState(true);
  const [tpsRate, setTpsRate] = useState(150);
  const [walletBalance, setWalletBalance] = useState(520.4);
  const [isLaunching, setIsLaunching] = useState(false);
  const [launchedSuccess, setLaunchedSuccess] = useState(false);

  const selectedSegment =
    SEGMENTS.find((s) => s.id === selectedSegmentId) || SEGMENTS[0];

  const estimatedCost = (selectedSegment.count * 0.0075).toFixed(2);
  const remainingInWallet = (walletBalance - parseFloat(estimatedCost)).toFixed(2);

  const handleInsertTag = (tag: string) => {
    setMessageBody((prev) => prev + " " + tag);
  };

  const handleLaunchCampaign = () => {
    setIsLaunching(true);
    setTimeout(() => {
      setIsLaunching(false);
      setLaunchedSuccess(true);
      setWalletBalance((prev) => prev - parseFloat(estimatedCost));
    }, 1500);
  };

  // Preview replaced text
  const phonePreviewText = messageBody
    .replace(/\{\{First Name\}\}/g, "Alex")
    .replace(/\{\{Discount Code\}\}/g, "FLASH40")
    .replace(/\{\{Order ID\}\}/g, "#48920");

  return (
    <div className="space-y-8 pb-24">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-rose-950 via-slate-900 to-pink-950 rounded-2xl p-6 text-white border border-rose-500/20 shadow-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold bg-rose-500/20 text-rose-300 border border-rose-400/30">
              <span className="w-2 h-2 rounded-full bg-rose-400"></span>
              Variant E: Campaign Broadcast Studio & Handset Cockpit
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
              High-Conversion SMS Marketing Studio
            </h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              Designed for growth and lifecycle marketing. Slice segmented audiences, compose dynamic SMS with automated click-tracking shortlinks, preview on an interactive smartphone handset, and manage prepaid broadcast credits.
            </p>
          </div>

          {/* Prepaid Wallet Widget */}
          <div className="bg-slate-950/80 p-4 rounded-2xl border border-slate-800 text-xs space-y-2 w-full lg:w-72">
            <div className="flex items-center justify-between">
              <span className="text-slate-400 font-medium">SMS Credit Balance</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-800">
                ACTIVE
              </span>
            </div>
            <div className="text-2xl font-extrabold font-mono text-emerald-400">
              ${walletBalance.toFixed(2)}
            </div>
            <div className="text-[11px] text-slate-400 flex items-center justify-between pt-1 border-t border-slate-800/80">
              <span>Capacity:</span>
              <span className="font-mono text-slate-200">
                ~{Math.floor(walletBalance / 0.0075).toLocaleString()} SMS
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Main Studio: Left 2 Cols Campaign Creator, Right Col Phone Mockup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Column (8 cols): Campaign Composer & Controls */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Step 1: Campaign Metadata */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center text-xs">
                1
              </span>
              Campaign & Sender Details
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="md:col-span-2">
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Campaign Title
                </label>
                <input
                  type="text"
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Sender Header
                </label>
                <select
                  value={senderId}
                  onChange={(e) => setSenderId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold"
                >
                  <option value="DIGDOS">DIGDOS (Approved)</option>
                  <option value="DGDPRM">DGDPRM (Promotional)</option>
                </select>
              </div>
            </div>
          </div>

          {/* Step 2: Audience Segment Picker */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center text-xs">
                  2
                </span>
                Target Audience Slicing
              </h2>
              <span className="text-xs text-rose-600 dark:text-rose-400 font-bold">
                {selectedSegment.count.toLocaleString()} Recipients Selected
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SEGMENTS.map((seg) => {
                const isSelected = selectedSegmentId === seg.id;
                return (
                  <div
                    key={seg.id}
                    onClick={() => setSelectedSegmentId(seg.id)}
                    className={`p-4 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? "border-rose-500 bg-rose-50/30 dark:bg-rose-950/20 ring-2 ring-rose-500/20 shadow-sm"
                        : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-xs text-slate-900 dark:text-white">
                        {seg.name}
                      </span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                        {seg.badge}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 leading-relaxed">
                      {seg.description}
                    </p>
                    <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between text-xs">
                      <span className="text-slate-400 text-[11px]">Contacts:</span>
                      <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                        {seg.count.toLocaleString()}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Step 3: Message Composer */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                <span className="w-5 h-5 rounded-full bg-rose-500 text-white flex items-center justify-center text-xs">
                  3
                </span>
                Dynamic Message Composer
              </h2>
              <div className="flex items-center gap-2">
                <span className="text-[11px] text-slate-400 font-mono">
                  {messageBody.length} chars (1 part)
                </span>
              </div>
            </div>

            {/* Smart Merge Tags */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-slate-400">Insert Tag:</span>
              {[
                "{{First Name}}",
                "{{Discount Code}}",
                "{{Order ID}}",
                "https://d-dose.link/cart-40",
              ].map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleInsertTag(tag)}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/60 dark:hover:text-rose-300 font-mono text-[11px] transition"
                >
                  + {tag}
                </button>
              ))}
            </div>

            <textarea
              rows={4}
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              className="w-full p-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white text-xs leading-relaxed focus:ring-2 focus:ring-rose-500 focus:outline-none"
            />

            {/* Shortener toggle & Throttling */}
            <div className="pt-2 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800">
                <div>
                  <span className="font-semibold text-slate-900 dark:text-white block">
                    Smart Click Tracker
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Shortens URLs & tracks CTR
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setShortenLinks(!shortenLinks)}
                  className={`w-9 h-5 rounded-full transition-colors relative ${
                    shortenLinks ? "bg-rose-500" : "bg-slate-300 dark:bg-slate-700"
                  }`}
                >
                  <span
                    className={`block w-4 h-4 rounded-full bg-white transition-transform ${
                      shortenLinks ? "translate-x-4" : "translate-x-0.5"
                    }`}
                  />
                </button>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-800 space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-slate-700 dark:text-slate-300">
                    Carrier Throttle Rate
                  </span>
                  <span className="font-mono font-bold text-rose-600 dark:text-rose-400">
                    {tpsRate} SMS / sec
                  </span>
                </div>
                <input
                  type="range"
                  min={25}
                  max={500}
                  step={25}
                  value={tpsRate}
                  onChange={(e) => setTpsRate(parseInt(e.target.value, 10))}
                  className="w-full h-1.5 bg-slate-200 dark:bg-slate-700 rounded-lg appearance-none cursor-pointer accent-rose-500"
                />
              </div>
            </div>
          </div>

          {/* Launch Strip */}
          <div className="p-5 rounded-2xl bg-slate-900 text-white flex flex-col sm:flex-row items-center justify-between gap-4 border border-slate-800 shadow-xl">
            <div className="space-y-1 text-center sm:text-left">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400">Estimated Dispatch Cost:</span>
                <span className="text-lg font-bold font-mono text-emerald-400">
                  ${estimatedCost}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Wallet after broadcast: <span className="font-mono text-slate-200">${remainingInWallet}</span>
              </p>
            </div>

            <button
              type="button"
              onClick={handleLaunchCampaign}
              disabled={isLaunching || launchedSuccess}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-rose-500 to-pink-500 hover:from-rose-600 hover:to-pink-600 text-white font-extrabold text-xs sm:text-sm shadow-lg shadow-rose-500/25 transition active:scale-95 disabled:opacity-50"
            >
              {isLaunching
                ? "Deploying Campaign Blasts..."
                : launchedSuccess
                ? "✓ Campaign Dispatched!"
                : "🚀 Launch SMS Broadcast Blast"}
            </button>
          </div>

          {launchedSuccess && (
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-800 dark:text-emerald-300 font-medium animate-in fade-in">
              🎉 Broadcast queued successfully! {selectedSegment.count.toLocaleString()} messages dispatched across telecom gateways at {tpsRate} msg/sec.
            </div>
          )}
        </div>

        {/* Right Column (5 cols): Live Smartphone Simulator */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="sticky top-6 w-full max-w-[320px]">
            <div className="text-center mb-3">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400 uppercase tracking-widest">
                Handset Live Simulator
              </span>
            </div>

            {/* Handset Frame */}
            <div className="w-full bg-slate-950 rounded-[44px] p-3.5 shadow-2xl border-4 border-slate-800 ring-1 ring-slate-700/50">
              
              {/* Screen Interior */}
              <div className="w-full bg-slate-100 dark:bg-slate-900 rounded-[34px] overflow-hidden flex flex-col min-h-[560px]">
                
                {/* Phone Status Bar */}
                <div className="px-6 pt-3 pb-2 flex items-center justify-between text-[11px] text-slate-800 dark:text-slate-200 font-semibold select-none">
                  <span>9:41</span>
                  {/* Dynamic Island / Notch */}
                  <div className="w-20 h-4 bg-slate-950 rounded-full"></div>
                  <div className="flex items-center gap-1.5 text-[10px]">
                    <span>5G</span>
                    <span className="w-4 h-2 rounded-sm border border-slate-600 flex items-center p-0.5">
                      <span className="h-full w-full bg-emerald-500 rounded-2xs"></span>
                    </span>
                  </div>
                </div>

                {/* Messages App Header */}
                <div className="px-4 py-3 bg-white/80 dark:bg-slate-800/80 backdrop-blur border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-blue-500 font-bold text-xs">‹</span>
                    <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-slate-600 to-slate-400 flex items-center justify-center text-white text-[10px] font-bold">
                      {senderId.substring(0, 2)}
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-900 dark:text-white leading-tight">
                        {senderId}
                      </h4>
                      <span className="text-[10px] text-slate-400">Verified Sender</span>
                    </div>
                  </div>
                  <span className="text-slate-400 text-xs">ℹ️</span>
                </div>

                {/* Chat Stream Body */}
                <div className="flex-1 p-4 flex flex-col justify-end space-y-3">
                  <div className="text-center">
                    <span className="text-[10px] text-slate-400 px-2 py-0.5 rounded-full bg-slate-200/60 dark:bg-slate-800/60">
                      Today 9:41 AM
                    </span>
                  </div>

                  {/* Incoming SMS Bubble */}
                  <div className="max-w-[90%] bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100 rounded-2xl rounded-tl-sm p-3.5 text-xs leading-relaxed shadow-sm space-y-2">
                    <p className="whitespace-pre-wrap">{phonePreviewText}</p>
                    
                    {shortenLinks && (
                      <div className="p-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-[11px] text-blue-600 dark:text-blue-400 font-medium">
                        🔗 Preview: d-dose.link/cart-40
                      </div>
                    )}

                    <div className="text-right text-[9px] text-slate-400">
                      via SMS
                    </div>
                  </div>
                </div>

                {/* Mock Phone Bottom Input */}
                <div className="p-3 bg-white dark:bg-slate-800 border-t border-slate-200 dark:border-slate-700/60 flex items-center gap-2">
                  <div className="flex-1 px-3 py-1.5 rounded-full bg-slate-100 dark:bg-slate-900 text-[11px] text-slate-400 border border-slate-200 dark:border-slate-800">
                    Text Message
                  </div>
                  <div className="w-6 h-6 rounded-full bg-blue-500 text-white flex items-center justify-center text-xs">
                    ↑
                  </div>
                </div>

                {/* Home Indicator bar */}
                <div className="pb-2 pt-1 flex justify-center bg-white dark:bg-slate-800">
                  <div className="w-28 h-1 bg-slate-400 dark:bg-slate-600 rounded-full"></div>
                </div>

              </div>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
