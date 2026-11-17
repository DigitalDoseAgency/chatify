"use client";

import React from "react";
import {
  LuCheck,
  LuCheckCheck,
  LuClock,
  LuZap,
  LuSend,
  LuFilter,
  LuUserCheck,
  LuMessageSquare,
  LuTrendingUp,
  LuShoppingBag,
  LuShare2,
  LuTag,
} from "react-icons/lu";

/**
 * 1. Hero Section Realistic Dashboard Mockup
 * Shows an authentic multi-panel Chatify SaaS workspace view.
 */
export function HeroDashboardMockup() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white shadow-xl overflow-hidden text-left">
      {/* Window Titlebar */}
      <div className="bg-slate-100/90 px-4 py-3 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <div className="w-3 h-3 rounded-full bg-slate-300" />
          <div className="w-3 h-3 rounded-full bg-slate-300" />
          <div className="w-3 h-3 rounded-full bg-slate-300" />
          <span className="ml-2 text-xs font-medium text-slate-500 font-mono">
            chatify.app/workspace/analytics
          </span>
        </div>
      </div>

      {/* Main Workspace Body */}
      <div className="p-4 sm:p-6 bg-slate-50 space-y-4">
        {/* Metric Badges Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="text-xs text-slate-500 font-medium">Broadcast Read Rate</div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">98.4%</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-0.5 flex items-center gap-1">
              <LuTrendingUp className="w-3 h-3" /> +12.3% vs industry
            </div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="text-xs text-slate-500 font-medium">Active Inbound Chats</div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">1,428</div>
            <div className="text-[11px] text-slate-500 font-medium mt-0.5">Across 8 agents</div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="text-xs text-slate-500 font-medium">First Response SLA</div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">38 sec</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-0.5 flex items-center gap-1">
              <LuZap className="w-3 h-3" /> Instant auto-reply
            </div>
          </div>
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-2xs">
            <div className="text-xs text-slate-500 font-medium">Orders Generated</div>
            <div className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">$48.2k</div>
            <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">3.4x catalog ROI</div>
          </div>
        </div>

        {/* Live Conversation & Broadcast Panels */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Active Campaign Box (7 cols) */}
          <div className="md:col-span-7 bg-white rounded-xl border border-slate-200 p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-md border border-emerald-200">
                  Live Campaign
                </span>
                <h4 className="text-sm font-semibold text-slate-900 mt-1">
                  Festive VIP Early Access Broadcast
                </h4>
              </div>
              <span className="text-xs text-slate-400 font-mono">ID: CMP-8902</span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-600">
                <span>Audience Segment: <strong>High LTV Buyers (&gt;$200)</strong></span>
                <span className="font-semibold text-slate-900">4,850 recipients</span>
              </div>
              <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                <div className="bg-[#075e54] h-2 rounded-full w-[94%]" />
              </div>
              <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <div className="text-slate-400 text-[10px]">Delivered</div>
                  <div className="font-bold text-slate-800 text-xs mt-0.5">4,812 (99.2%)</div>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <div className="text-slate-400 text-[10px]">Read</div>
                  <div className="font-bold text-slate-800 text-xs mt-0.5">3,790 (78.8%)</div>
                </div>
                <div className="bg-slate-50 p-2 rounded-lg border border-slate-100">
                  <div className="text-slate-400 text-[10px]">Button Clicks</div>
                  <div className="font-bold text-emerald-700 text-xs mt-0.5">1,402 (37.0%)</div>
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-slate-700 font-medium">Meta Cloud API: Dispatched with 0% markup</span>
              </div>
              <span className="text-slate-500 font-mono text-[11px]">Meta Tier 3 Verified</span>
            </div>
          </div>

          {/* Live Chat Preview (5 cols) */}
          <div className="md:col-span-5 bg-white rounded-xl border border-slate-200 p-4 shadow-2xs flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#075e54] text-white flex items-center justify-center font-bold text-xs">
                    AC
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-900 leading-none">Ananya Sharma</div>
                    <div className="text-[10px] text-emerald-600 font-medium mt-0.5">Inbound from Ad</div>
                  </div>
                </div>
                <span className="text-[10px] bg-slate-100 text-slate-600 px-2 py-0.5 rounded font-medium">
                  Assigned: Sarah
                </span>
              </div>

              {/* Chat Thread */}
              <div className="space-y-2 text-xs">
                <div className="bg-slate-100 text-slate-800 p-2.5 rounded-lg rounded-tl-none max-w-[85%] text-[11px]">
                  Hi! I saw your WhatsApp offer on Instagram. Can you send the summer collection catalog?
                  <div className="text-[9px] text-slate-400 text-right mt-1">11:42 AM</div>
                </div>

                <div className="bg-[#dcf8c6] text-slate-900 p-2.5 rounded-lg rounded-tr-none ml-auto max-w-[88%] text-[11px] border border-emerald-200">
                  <div className="font-semibold text-emerald-950 mb-1">Chatify Quick Reply</div>
                  Hello Ananya! 👋 Here is our 2026 Summer Lookbook. Tap below to browse directly:
                  <div className="mt-2 bg-white rounded-md p-1.5 border border-emerald-300 text-slate-900 font-medium flex items-center justify-between text-[11px]">
                    <span className="flex items-center gap-1.5">
                      <LuShoppingBag className="w-3.5 h-3.5 text-emerald-700" /> View Catalog (14 items)
                    </span>
                    <span className="text-emerald-700 text-[10px] font-bold">Open</span>
                  </div>
                  <div className="text-[9px] text-slate-500 text-right mt-1 flex items-center justify-end gap-1">
                    11:42 AM <LuCheckCheck className="w-3 h-3 text-sky-500" />
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
              <span>Intent: <strong>High Purchase Intent</strong></span>
              <span className="text-emerald-700 font-semibold cursor-pointer">Take over chat &rarr;</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 2. Lead Generation Realistic UI Mockup
 * Shows ad attribution, instant lead capture, and qualification questionnaire.
 */
export function LeadGenerationMockup() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm text-left space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-500" />
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Click-to-WhatsApp Funnel
          </span>
        </div>
        <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
          Source: Meta Ads Manager
        </span>
      </div>

      {/* Ad Attribution Card */}
      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center justify-between text-xs">
        <div>
          <div className="text-slate-500 text-[11px]">Campaign Name</div>
          <div className="font-bold text-slate-900">CTWA_RealEstate_LuxuryVillas_Q4</div>
        </div>
        <div className="text-right">
          <div className="text-slate-500 text-[11px]">Lead Qualification Score</div>
          <div className="font-bold text-emerald-700">96 / 100 (High Budget)</div>
        </div>
      </div>

      {/* WhatsApp Chat Qualification Dialogue */}
      <div className="space-y-2.5 bg-slate-50/70 p-3.5 rounded-xl border border-slate-200">
        <div className="bg-white border border-slate-200 text-slate-800 p-3 rounded-xl rounded-tl-none max-w-[85%] text-xs shadow-2xs">
          <div className="text-[10px] font-semibold text-slate-400 mb-0.5">Inbound Prospect (WhatsApp)</div>
          Hi! I'm interested in the 3BHK Penthouse in Downtown. Can I get the floor plan and pricing?
          <div className="text-[9px] text-slate-400 text-right mt-1">10:14 AM</div>
        </div>

        <div className="bg-[#dcf8c6] border border-emerald-200 text-slate-900 p-3 rounded-xl rounded-tr-none ml-auto max-w-[88%] text-xs shadow-2xs">
          <div className="text-[10px] font-semibold text-emerald-900 mb-0.5">Chatify Qualification Bot</div>
          Welcome! We have 2 corner units remaining. To share the verified brochure instantly:
          <div className="mt-2 space-y-1.5">
            <div className="bg-white px-3 py-1.5 rounded-lg border border-emerald-300 font-semibold text-[11px] text-slate-800 flex items-center justify-between">
              <span>1. Download Floor Plan (PDF, 4.2 MB)</span>
              <LuCheck className="w-3.5 h-3.5 text-emerald-600" />
            </div>
            <div className="bg-white px-3 py-1.5 rounded-lg border border-emerald-300 font-semibold text-[11px] text-slate-800 flex items-center justify-between">
              <span>2. Schedule Site Visit for Saturday</span>
              <span className="text-[10px] text-emerald-700 font-bold">Selected</span>
            </div>
          </div>
          <div className="text-[9px] text-slate-500 text-right mt-1.5 flex items-center justify-end gap-1">
            10:14 AM <LuCheckCheck className="w-3 h-3 text-sky-500" />
          </div>
        </div>
      </div>

      {/* Routing Action Alert */}
      <div className="bg-emerald-50 border border-emerald-200 p-2.5 rounded-lg flex items-center justify-between text-xs">
        <div className="flex items-center gap-2">
          <LuUserCheck className="w-4 h-4 text-emerald-700" />
          <span className="text-emerald-900 font-medium">Auto-assigned to Senior Consultant: <strong>Vikram Malhotra</strong></span>
        </div>
        <span className="text-[10px] font-bold text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-300">
          CRM Synced
        </span>
      </div>
    </div>
  );
}

/**
 * 3. Campaign Broadcast Realistic UI Mockup
 * Shows broadcast scheduler, template approval status, and audience filters.
 */
export function CampaignBroadcastMockup() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm text-left space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-600" />
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Broadcast Campaign Dispatcher
          </span>
        </div>
        <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
          Template: APPROVED_BY_META
        </span>
      </div>

      {/* Target Segment Filter */}
      <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 space-y-2 text-xs">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-slate-700 flex items-center gap-1.5">
            <LuFilter className="w-3.5 h-3.5 text-slate-500" /> Selected Audience Criteria
          </span>
          <span className="font-bold text-slate-900 bg-white px-2 py-0.5 rounded border border-slate-200">
            12,450 Verified Numbers
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5 pt-1">
          <span className="bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium">
            Tag: E-Commerce Buyer
          </span>
          <span className="bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium">
            Order Count &ge; 2
          </span>
          <span className="bg-white border border-slate-200 text-slate-700 px-2 py-0.5 rounded text-[11px] font-medium">
            Country: India (+91)
          </span>
          <span className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-2 py-0.5 rounded text-[11px] font-medium">
            Opt-in Verified
          </span>
        </div>
      </div>

      {/* WhatsApp Message Preview with Dynamic Variables */}
      <div className="border border-slate-200 rounded-xl p-3 bg-slate-50/60 space-y-2">
        <div className="text-[10px] font-mono text-slate-400">Template ID: seasonal_reengagement_v3</div>
        <div className="bg-[#dcf8c6] border border-emerald-200 rounded-xl p-3 text-xs text-slate-900 max-w-[90%] shadow-2xs">
          <p className="font-bold text-slate-900 mb-1">Exclusive Weekend Drop! 🛍️</p>
          <p>
            Hello <span className="bg-white/80 px-1 rounded font-mono text-emerald-800 border border-emerald-300">{"{{customer_name}}"}</span>, 
            as our privileged member, you have early access to our private sale. Enjoy flat 
            <span className="bg-white/80 px-1 rounded font-mono text-emerald-800 border border-emerald-300">{"{{discount_rate}}"}% OFF</span> using code 
            <span className="bg-white/80 px-1 rounded font-mono text-emerald-800 border border-emerald-300">{"{{promo_code}}"}</span>.
          </p>
          <div className="mt-2.5 space-y-1.5">
            <button type="button" className="w-full bg-white hover:bg-slate-50 text-emerald-800 font-bold py-1.5 rounded-lg border border-emerald-300 text-center text-xs">
              Shop Now (1-Tap Web Checkout)
            </button>
            <button type="button" className="w-full bg-white hover:bg-slate-50 text-slate-700 font-medium py-1.5 rounded-lg border border-slate-300 text-center text-xs">
              Chat With Stylist
            </button>
          </div>
        </div>
      </div>

      {/* Real-Time Dispatched Stats */}
      <div className="grid grid-cols-3 gap-2 text-center text-xs">
        <div className="p-2 bg-slate-50 rounded-lg border border-slate-200">
          <div className="text-slate-400 text-[10px]">Speed</div>
          <div className="font-bold text-slate-800 text-xs mt-0.5">1,200 msg/sec</div>
        </div>
        <div className="p-2 bg-slate-50 rounded-lg border border-slate-200">
          <div className="text-slate-400 text-[10px]">Expected Read</div>
          <div className="font-bold text-emerald-700 text-xs mt-0.5">97.8%</div>
        </div>
        <div className="p-2 bg-slate-50 rounded-lg border border-slate-200">
          <div className="text-slate-400 text-[10px]">Platform Surcharge</div>
          <div className="font-bold text-slate-800 text-xs mt-0.5">$0.00 (Zero)</div>
        </div>
      </div>
    </div>
  );
}

/**
 * 4. Automation Flow Realistic UI Mockup
 * Shows no-code visual bot logic branches and condition triggers.
 */
export function AutomationFlowMockup() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm text-left space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-600" />
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Visual Automation Canvas
          </span>
        </div>
        <span className="text-xs font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
          Status: Active & Live
        </span>
      </div>

      {/* Visual Workflow Nodes */}
      <div className="space-y-3 font-sans text-xs">
        {/* Trigger Node */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
              1. Event Trigger
            </span>
            <span className="text-[11px] text-slate-400">Match Type: Regex Keyword</span>
          </div>
          <div className="mt-1.5 font-semibold text-slate-800">
            Incoming message contains: <code className="bg-white px-1.5 py-0.5 rounded border border-slate-200 text-emerald-800">"appointment" | "demo" | "timing"</code>
          </div>
        </div>

        {/* Connecting Connector Line */}
        <div className="flex justify-center -my-1">
          <div className="w-0.5 h-4 bg-slate-300" />
        </div>

        {/* Condition Branch Node */}
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
              2. Business Logic Rule
            </span>
            <span className="text-[11px] text-slate-500 font-medium">Timezone Check (IST)</span>
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-emerald-50 border border-emerald-200 p-2 rounded-lg">
              <span className="font-bold text-emerald-900 block">Condition: Working Hours</span>
              <span className="text-emerald-700 text-[10px]">Route to Live Specialist directly</span>
            </div>
            <div className="bg-blue-50 border border-blue-200 p-2 rounded-lg">
              <span className="font-bold text-blue-900 block">Condition: After Hours</span>
              <span className="text-blue-700 text-[10px]">Trigger Self-Serve Booking Link</span>
            </div>
          </div>
        </div>

        {/* Connecting Connector Line */}
        <div className="flex justify-center -my-1">
          <div className="w-0.5 h-4 bg-slate-300" />
        </div>

        {/* Action Executed Node */}
        <div className="bg-[#075e54] text-white rounded-xl p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold text-emerald-200">3. Action Executed</span>
            <span className="text-emerald-300 text-[10px]">Latency: 120ms</span>
          </div>
          <p className="mt-1 text-slate-100 text-xs">
            Dispatched calendar booking card + calendar invite PDF to WhatsApp chat.
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * 5. Team Inbox Realistic UI Mockup
 * Shows multi-agent routing, canned responses, SLA timer, and customer drawer.
 */
export function TeamInboxMockup() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm text-left space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-600" />
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            Shared Multi-Agent Team Inbox
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-slate-500">Unresolved: <strong className="text-slate-900">4</strong></span>
          <span className="text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded font-semibold border border-emerald-200">
            SLA Met: 99.4%
          </span>
        </div>
      </div>

      {/* Inbox Split View */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
        {/* Left Agent Queue (5 cols) */}
        <div className="sm:col-span-5 space-y-2">
          <div className="bg-emerald-50 border border-emerald-300 p-2.5 rounded-xl text-xs space-y-1">
            <div className="flex items-center justify-between font-bold text-slate-900">
              <span>Dr. Rajesh Varma</span>
              <span className="text-[10px] text-emerald-800 bg-white px-1.5 py-0.2 rounded border border-emerald-200">Active</span>
            </div>
            <p className="text-[11px] text-slate-600 truncate">Looking to confirm consultation for 4 PM...</p>
            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
              <span>Rep: Dr. Support</span>
              <span className="text-emerald-700 font-semibold flex items-center gap-0.5">
                <LuClock className="w-3 h-3" /> 1m ago
              </span>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 p-2.5 rounded-xl text-xs space-y-1 opacity-75">
            <div className="flex items-center justify-between font-semibold text-slate-800">
              <span>Meera Kapoor</span>
              <span className="text-[10px] text-slate-500">Queue #2</span>
            </div>
            <p className="text-[11px] text-slate-500 truncate">Where is my order tracking number?</p>
            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
              <span>Auto-Bot Answering</span>
              <span>4m ago</span>
            </div>
          </div>
        </div>

        {/* Right Active Chat Workspace (7 cols) */}
        <div className="sm:col-span-7 bg-slate-50 border border-slate-200 rounded-xl p-3 flex flex-col justify-between text-xs space-y-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between border-b border-slate-200 pb-1.5">
              <span className="font-bold text-slate-900">Patient Consultation Queue</span>
              <span className="text-[10px] font-mono text-slate-500">Tag: High Priority</span>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-2 text-[11px] text-slate-800">
              Doctor, I received my blood work PDF on WhatsApp. Can we review via video call?
            </div>

            <div className="bg-[#dcf8c6] border border-emerald-200 rounded-lg p-2 text-[11px] text-slate-900 ml-auto max-w-[90%]">
              Hello Dr. Rajesh. Your vitals are completely stable. I have scheduled your 10-minute follow-up link below:
              <div className="mt-1.5 bg-white p-1 rounded border border-emerald-300 font-bold text-emerald-800 text-[10px] text-center">
                Join Telehealth Room (Code: 849-204)
              </div>
            </div>

            {/* Internal Agent Note (Private) */}
            <div className="bg-amber-50 border border-amber-200 p-2 rounded-lg text-[10px] text-amber-900">
              <span className="font-bold">Private Internal Note:</span> Patient has premium health plan coverage. No follow-up billing required.
            </div>
          </div>

          <div className="pt-2 border-t border-slate-200 flex items-center justify-between text-[11px]">
            <span className="text-slate-500">Quick Reply: <code className="bg-white px-1 border border-slate-200 rounded">/prescribe</code></span>
            <span className="text-emerald-700 font-bold">Transfer to Desk &rarr;</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 6. WhatsApp Commerce Realistic UI Mockup
 * Shows in-chat multi-product catalog, cart checkout, and instant payment notification.
 */
export function WhatsAppCommerceMockup() {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-sm text-left space-y-4">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <span className="w-3 h-3 rounded-full bg-emerald-600" />
          <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">
            WhatsApp Native Commerce & Cart
          </span>
        </div>
        <span className="text-xs font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded border border-emerald-200">
          Sync: Shopify & WooCommerce
        </span>
      </div>

      {/* Product In-Chat Catalog Card */}
      <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-12 h-12 rounded-lg bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-800">
              <LuShoppingBag className="w-6 h-6" />
            </div>
            <div>
              <div className="text-xs font-bold text-slate-900">Ultra-Comfort Running Shoes (White/Teal)</div>
              <div className="text-[11px] text-slate-500">SKU: SHOE-2026-M &bull; Size: 10 UK</div>
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs font-bold text-slate-900">$89.00</div>
            <div className="text-[10px] text-emerald-600 font-semibold">In Stock (24 left)</div>
          </div>
        </div>

        {/* WhatsApp Cart Summary Box */}
        <div className="bg-white border border-slate-200 rounded-lg p-3 space-y-1.5 text-xs">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal (1 item)</span>
            <span>$89.00</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Express Delivery</span>
            <span className="text-emerald-700 font-semibold">FREE</span>
          </div>
          <div className="flex justify-between text-slate-900 font-bold pt-1 border-t border-slate-100">
            <span>Total Payable</span>
            <span className="text-emerald-800 font-bold">$89.00</span>
          </div>
        </div>

        {/* Action Button */}
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className="bg-[#075e54] text-white py-2 px-3 rounded-lg font-bold text-xs hover:bg-[#064e46] transition-colors text-center">
            Complete Order (UPI / Card)
          </button>
          <button type="button" className="bg-white border border-slate-300 text-slate-800 py-2 px-3 rounded-lg font-semibold text-xs hover:bg-slate-50 transition-colors text-center">
            Confirm Cash on Delivery
          </button>
        </div>
      </div>

      {/* Automated Shipping Notification */}
      <div className="bg-[#dcf8c6] border border-emerald-200 p-2.5 rounded-lg text-xs text-slate-900 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <LuCheckCheck className="w-4 h-4 text-sky-600 shrink-0" />
          <span>Automated dispatch: <strong>Tracking link sent to WhatsApp in 2 hours</strong></span>
        </div>
        <span className="text-[10px] font-bold text-emerald-900 bg-white px-2 py-0.5 rounded border border-emerald-300">
          Order #8491
        </span>
      </div>
    </div>
  );
}

