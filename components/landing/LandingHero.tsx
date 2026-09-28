import React from "react";
import Link from "next/link";
import { type SessionUser } from "@/lib/auth";

export interface LandingHeroProps {
  user?: SessionUser | null;
  dashboardHref?: string;
}

export default function LandingHero({
  user,
  dashboardHref = "/dashboard",
}: LandingHeroProps) {
  return (
    <section className="relative pt-32 pb-20 sm:pt-40 sm:pb-28 overflow-hidden bg-radial-[at_50%_0%] from-emerald-50/60 via-slate-50/40 to-white">
      {/* Background Ambient Glow Accents */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-gradient-to-tr from-emerald-300/20 via-teal-200/20 to-[#25d366]/10 blur-3xl pointer-events-none -z-10 rounded-full" />
      <div className="absolute top-12 left-10 w-72 h-72 bg-emerald-400/10 blur-2xl pointer-events-none -z-10 rounded-full" />
      <div className="absolute top-20 right-10 w-80 h-80 bg-teal-400/10 blur-2xl pointer-events-none -z-10 rounded-full" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-4xl mx-auto">
          {/* Eyebrow Trust Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100/70 border border-emerald-200/80 text-emerald-900 text-xs sm:text-sm font-semibold mb-6 shadow-xs animate-in fade-in slide-in-from-bottom-2 duration-300">
            <span className="flex h-2 w-2 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#25d366]"></span>
            </span>
            <span>Official Meta Tech Provider</span>
            <span className="text-emerald-400">•</span>
            <span className="text-emerald-800">WhatsApp Business Platform</span>
          </div>

          {/* Main Headline */}
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-slate-900 tracking-tight leading-[1.12] mb-6">
            Scale Customer Conversations on{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#075e54] via-[#128c7e] to-[#25d366]">
              Official WhatsApp
            </span>{" "}
            with Zero Markup
          </h1>

          {/* Subtitle */}
          <p className="text-base sm:text-lg lg:text-xl text-slate-600 max-w-2xl mx-auto leading-relaxed mb-8">
            Empower your team with a multi-agent live chat inbox, launch broadcast marketing campaigns with 98% open rates, and automate sales with visual drag-and-drop flow builders directly via Meta Cloud API.
          </p>

          {/* Action CTAs */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4 mb-10">
            {user ? (
              <>
                <Link
                  href={dashboardHref}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 rounded-2xl text-base font-bold bg-[#075e54] text-white hover:bg-[#064e46] shadow-lg shadow-[#075e54]/25 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="w-5 h-5"
                  >
                    <rect width="7" height="9" x="3" y="3" rx="1" />
                    <rect width="7" height="5" x="14" y="3" rx="1" />
                    <rect width="7" height="9" x="14" y="12" rx="1" />
                    <rect width="7" height="5" x="3" y="16" rx="1" />
                  </svg>
                  <span>Go to Your Dashboard</span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4 text-emerald-300"
                  >
                    <path
                      fillRule="evenodd"
                      d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
                      clipRule="evenodd"
                    />
                  </svg>
                </Link>

                <a
                  href="#features"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-sm font-semibold text-slate-700 bg-white border border-slate-200/90 hover:bg-slate-50 hover:border-slate-300 shadow-xs transition-all duration-150 cursor-pointer"
                >
                  <span>Explore Platform Features</span>
                </a>
              </>
            ) : (
              <>
                <Link
                  href="/register"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-2xl text-base font-bold bg-[#25d366] text-white hover:bg-[#20bd5a] shadow-lg shadow-[#25d366]/30 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
                >
                  <span>Start 14-Day Free Trial</span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4 text-white"
                  >
                    <path
                      fillRule="evenodd"
                      d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                      clipRule="evenodd"
                    />
                  </svg>
                </Link>

                <Link
                  href="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-2xl text-sm font-bold text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 hover:border-slate-400 shadow-xs transition-all duration-150 cursor-pointer"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-4 h-4 text-slate-500"
                  >
                    <path
                      fillRule="evenodd"
                      d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z"
                      clipRule="evenodd"
                    />
                  </svg>
                  <span>Log In to Portal</span>
                </Link>
              </>
            )}
          </div>

          {/* Micro Trust Proofs */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 font-medium">
            <div className="flex items-center gap-1.5">
              <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              <span>No Credit Card Required</span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              <span>2-Minute Embedded Signup</span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              <span>Official Green Tick Ready</span>
            </div>
            <div className="flex items-center gap-1.5">
              <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              <span>99.9% Uptime Guarantee</span>
            </div>
          </div>
        </div>

        {/* Hero Visual Mockup: WhatsApp UI + Floating Real-Time Dashboards */}
        <div className="mt-14 max-w-5xl mx-auto relative">
          {/* Floating Metric 1 - Broadcast Delivery */}
          <div className="hidden lg:flex items-center gap-3.5 absolute -top-6 -left-8 bg-white/95 backdrop-blur-md p-3.5 rounded-2xl border border-slate-200/90 shadow-xl z-20 animate-in fade-in slide-in-from-left-4 duration-500">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-100">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                <path d="m3 11 18-5v12L3 14v-3z" />
                <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-900">Campaign Dispatched</span>
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                </span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">98.4% Delivered in seconds • High-Volume Engine</p>
            </div>
          </div>

          {/* Floating Metric 2 - Multi-Agent Live Chat */}
          <div className="hidden lg:flex items-center gap-3.5 absolute -bottom-6 -right-6 bg-white/95 backdrop-blur-md p-3.5 rounded-2xl border border-slate-200/90 shadow-xl z-20 animate-in fade-in slide-in-from-right-4 duration-500">
            <div className="h-10 w-10 rounded-xl bg-teal-50 text-teal-600 flex items-center justify-center shrink-0 border border-teal-100">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="text-xs font-bold text-slate-900">Multi-Agent Shared Inbox</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 text-teal-800">4 Active</span>
              </div>
              <p className="text-[11px] text-slate-500 font-medium">Avg response time: 38 seconds</p>
            </div>
          </div>

          {/* Main Visual Container */}
          <div className="rounded-3xl border border-slate-200/90 bg-slate-100/90 p-2 sm:p-3 shadow-2xl shadow-slate-900/5">
            <div className="rounded-2xl bg-white overflow-hidden border border-slate-200/70">
              {/* Fake Browser / Portal Window Header */}
              <div className="bg-slate-100/90 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="h-3 w-3 rounded-full bg-red-400" />
                  <div className="h-3 w-3 rounded-full bg-amber-400" />
                  <div className="h-3 w-3 rounded-full bg-emerald-400" />
                  <span className="ml-2 text-xs font-semibold text-slate-500 hidden sm:inline">
                    https://app.chatify.io/dashboard/live-chats
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                    Meta Cloud API Live
                  </span>
                </div>
              </div>

              {/* Showcase Split Grid */}
              <div className="grid grid-cols-1 md:grid-cols-12 min-h-[420px] bg-slate-50">
                {/* Left Mini Sidebar & Conversation List */}
                <div className="hidden md:flex md:col-span-4 bg-white border-r border-slate-200 flex-col">
                  <div className="p-3 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-600">Active Chats</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#075e54] text-white">12 open</span>
                  </div>
                  <div className="divide-y divide-slate-100 flex-1 overflow-hidden">
                    <div className="p-3 bg-emerald-50/60 border-l-4 border-[#25d366] flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-emerald-700 text-white font-bold flex items-center justify-center text-xs shrink-0">
                        AK
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-slate-900 truncate">Alex Kumar</span>
                          <span className="text-[10px] text-slate-400 font-medium">Just now</span>
                        </div>
                        <p className="text-[11px] text-slate-600 truncate mt-0.5">🛍️ Shop Collection</p>
                      </div>
                    </div>
                    <div className="p-3 hover:bg-slate-50 transition-colors flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-slate-300 text-slate-700 font-bold flex items-center justify-center text-xs shrink-0">
                        SJ
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-800 truncate">Sarah Jenkins</span>
                          <span className="text-[10px] text-slate-400 font-medium">2m ago</span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">Can I track order #4891?</p>
                      </div>
                    </div>
                    <div className="p-3 hover:bg-slate-50 transition-colors flex items-center gap-3">
                      <div className="h-9 w-9 rounded-full bg-slate-300 text-slate-700 font-bold flex items-center justify-center text-xs shrink-0">
                        MR
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-slate-800 truncate">Michael Ross</span>
                          <span className="text-[10px] text-slate-400 font-medium">15m ago</span>
                        </div>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">Thanks! The discount worked.</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Right Interactive Chat Canvas */}
                <div className="col-span-12 md:col-span-8 flex flex-col bg-[#efeae2] relative">
                  {/* Subtle WhatsApp wallpaper doodle pattern */}
                  <div className="absolute inset-0 opacity-[0.03] bg-[radial-gradient(#000_1px,transparent_1px)] [background-size:16px_16px] pointer-events-none" />

                  {/* WhatsApp Conversation Header */}
                  <div className="bg-[#075e54] text-white px-4 py-3 flex items-center justify-between shadow-xs z-10">
                    <div className="flex items-center gap-3">
                      <div className="relative">
                        <img
                          src="/logo.png"
                          alt="Brand Avatar"
                          className="h-9 w-9 rounded-full object-cover border border-white/20 bg-white"
                        />
                        <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#25d366] border border-white" />
                      </div>
                      <div className="flex flex-col">
                        <div className="flex items-center gap-1.5">
                          <span className="text-sm font-bold tracking-tight">Chatify Official Store</span>
                          {/* Green Tick Verified Badge */}
                          <svg className="w-3.5 h-3.5 text-[#25d366]" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                          </svg>
                        </div>
                        <span className="text-[10px] text-emerald-200">Verified WhatsApp Business Account</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white/15 text-emerald-100 border border-white/20">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#25d366] animate-pulse" />
                        24h Care Window Active
                      </span>
                      <span className="hidden sm:inline-block px-2.5 py-1 rounded-full text-[10px] font-bold bg-white/10 text-white border border-white/20">
                        Assigned: Priya
                      </span>
                    </div>
                  </div>

                  {/* Messages Canvas */}
                  <div className="flex-1 p-4 space-y-3 overflow-y-auto text-xs sm:text-sm z-10">
                    {/* Timestamp Pill */}
                    <div className="flex justify-center">
                      <span className="bg-white/80 backdrop-blur-xs px-2.5 py-0.5 rounded-md text-[10px] font-semibold text-slate-500 shadow-2xs">
                        Today
                      </span>
                    </div>

                    {/* Outbound Broadcast Rich Template Message */}
                    <div className="flex justify-start max-w-[85%] sm:max-w-[70%]">
                      <div className="bg-white rounded-2xl rounded-tl-xs p-3 shadow-xs border border-slate-200/60 space-y-2">
                        {/* Image Banner */}
                        <div className="h-28 sm:h-32 w-full rounded-xl bg-gradient-to-r from-emerald-600 via-teal-600 to-[#075e54] p-3 text-white flex flex-col justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-white/20 px-2 py-0.5 rounded-full w-max">
                            Flash Sale Exclusive
                          </span>
                          <div>
                            <p className="font-extrabold text-base leading-tight">Flat 30% OFF Everything</p>
                            <p className="text-[11px] text-emerald-100">Use Code: VIP30 at checkout</p>
                          </div>
                        </div>

                        {/* Body Text */}
                        <p className="text-xs text-slate-800 leading-relaxed">
                          Hello Alex! We noticed you left some favorite items in your cart. Claim your VIP discount before midnight.
                        </p>

                        {/* Interactive Buttons */}
                        <div className="pt-1 space-y-1.5 border-t border-slate-100">
                          <div className="w-full text-center py-1.5 rounded-lg bg-emerald-50 text-emerald-800 font-bold text-xs border border-emerald-200 hover:bg-emerald-100 transition-colors cursor-pointer">
                            🛍️ Shop Collection
                          </div>
                          <div className="w-full text-center py-1.5 rounded-lg bg-slate-50 text-slate-700 font-semibold text-xs border border-slate-200 hover:bg-slate-100 transition-colors cursor-pointer">
                            💬 Chat with Human Agent
                          </div>
                        </div>

                        <div className="flex justify-end items-center gap-1 text-[9px] text-slate-400">
                          <span>10:24 AM</span>
                          {/* Read Double Tick */}
                          <svg className="w-3.5 h-3.5 text-[#53bdeb]" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        </div>
                      </div>
                    </div>

                    {/* Customer Reply */}
                    <div className="flex justify-end">
                      <div className="bg-[#d9fdd3] text-slate-900 rounded-2xl rounded-tr-xs p-2.5 px-3 shadow-xs border border-emerald-200/50 max-w-[80%]">
                        <p className="text-xs font-medium">🛍️ Shop Collection</p>
                        <div className="flex justify-end items-center gap-1 text-[9px] text-slate-400 mt-1">
                          <span>10:25 AM</span>
                          <svg className="w-3 h-3 text-[#53bdeb]" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        </div>
                      </div>
                    </div>

                    {/* Automated Bot / Flow Response */}
                    <div className="flex justify-start max-w-[85%] sm:max-w-[70%]">
                      <div className="bg-white rounded-2xl rounded-tl-xs p-3 shadow-xs border border-slate-200/60 space-y-2">
                        <p className="text-xs text-slate-800">
                          Awesome choice! Here are our top 3 bestsellers ready for instant WhatsApp checkout:
                        </p>
                        <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-xs flex items-center justify-between">
                          <span className="font-semibold text-slate-800">Spring Leather Jacket</span>
                          <span className="font-bold text-emerald-700">$89.00</span>
                        </div>
                        <div className="w-full text-center py-1.5 rounded-lg bg-[#25d366] text-white font-bold text-xs hover:bg-[#20bd5a] transition-colors cursor-pointer">
                          📦 View Catalog & Order
                        </div>
                        <div className="flex justify-end items-center gap-1 text-[9px] text-slate-400">
                          <span>10:25 AM</span>
                          <svg className="w-3.5 h-3.5 text-[#53bdeb]" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Input Mockup */}
                  <div className="p-2.5 bg-slate-100 border-t border-slate-200 flex items-center gap-2 z-10">
                    <div className="flex-1 bg-white rounded-xl px-3 py-2 text-xs text-slate-400 border border-slate-200">
                      Type an internal note or reply as Agent Priya...
                    </div>
                    <div className="h-8 w-8 rounded-xl bg-[#075e54] text-white flex items-center justify-center cursor-pointer">
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                        <path d="M10.894 2.553a1 1 0 00-1.788 0l-7 14a1 1 0 001.169 1.409l5-1.429A1 1 0 009 15.571V11a1 1 0 112 0v4.571a1 1 0 00.725.962l5 1.428a1 1 0 001.17-1.408l-7-14z" />
                      </svg>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
