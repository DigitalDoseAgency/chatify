import React from "react";

export default function LandingFeatures() {
  return (
    <section id="features" className="py-20 sm:py-28 bg-white border-y border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs sm:text-sm font-bold tracking-wider text-[#075e54] uppercase bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Enterprise Capabilities
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight">
            Engineered for WhatsApp Business Excellence
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            Scale conversations, automate sales journeys, and deliver instant multi-agent resolutions directly over the official Meta Cloud API.
          </p>
        </div>

        {/* Bento Grid Layout */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8">
          {/* Bento Item 1: Multi-Agent Shared Live Chat Inbox (Span 8) */}
          <div className="md:col-span-12 lg:col-span-8 rounded-3xl bg-slate-50 border border-slate-200/90 p-6 sm:p-8 flex flex-col justify-between hover:border-emerald-300 transition-all duration-200">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <div className="h-11 w-11 rounded-2xl bg-[#075e54] text-white flex items-center justify-center shadow-xs">
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                  </div>
                  <div>
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100/70 px-2.5 py-0.5 rounded-full border border-emerald-200/70">
                      Live Collaboration
                    </span>
                    <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mt-1">
                      Multi-Agent Shared Live Chat Inbox
                    </h3>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-800 bg-emerald-50 px-3 py-1 rounded-xl border border-emerald-200">
                  <span className="h-2 w-2 rounded-full bg-[#25d366]" />
                  <span>24-Hour Window Active</span>
                </div>
              </div>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl mb-6">
                Eliminate support bottlenecks with a unified live inbox for your entire team. Assign conversation tickets, reply with canned snippets, record voice notes, and track SLAs in real time.
              </p>

              {/* Bento Inner Mini Mockup */}
              <div className="rounded-2xl bg-white border border-slate-200/80 p-4 sm:p-5 shadow-xs mb-6 space-y-3">
                <div className="flex items-center justify-between pb-3 border-b border-slate-100 text-xs">
                  <div className="flex items-center gap-2">
                    <div className="h-7 w-7 rounded-full bg-slate-800 text-white font-bold text-xs flex items-center justify-center">
                      JD
                    </div>
                    <div>
                      <span className="font-bold text-slate-900">John Doe</span>
                      <span className="text-slate-400 ml-1.5">+91 98765 43210</span>
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-lg bg-teal-50 text-teal-800 font-semibold border border-teal-200">
                    Assigned: Sarah M.
                  </span>
                </div>

                <div className="flex items-start gap-2.5">
                  <div className="flex-1 bg-slate-50 rounded-xl p-3 text-xs text-slate-800 border border-slate-100">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-semibold text-slate-700">Customer Query</span>
                      <span className="text-[10px] text-slate-400">10:42 AM</span>
                    </div>
                    Can you please verify my order tracking for ID #WA-9921?
                  </div>
                </div>

                {/* Audio Voice Note Player Pill */}
                <div className="flex items-center justify-between bg-emerald-50/70 border border-emerald-200/80 rounded-xl px-3.5 py-2">
                  <div className="flex items-center gap-2.5">
                    <button type="button" aria-label="Play voice note preview" className="h-7 w-7 rounded-lg bg-[#075e54] text-white flex items-center justify-center shadow-xs">
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor" className="w-3.5 h-3.5">
                        <path d="M8 5v14l11-7z" />
                      </svg>
                    </button>
                    <div className="flex items-center gap-1">
                      <span className="h-2 w-1 bg-emerald-600 rounded-full" />
                      <span className="h-4 w-1 bg-emerald-600 rounded-full" />
                      <span className="h-3 w-1 bg-emerald-600 rounded-full" />
                      <span className="h-5 w-1 bg-emerald-600 rounded-full" />
                      <span className="h-2 w-1 bg-emerald-600 rounded-full" />
                      <span className="h-4 w-1 bg-emerald-400 rounded-full" />
                      <span className="h-2 w-1 bg-emerald-300 rounded-full" />
                      <span className="h-3 w-1 bg-emerald-300 rounded-full" />
                    </div>
                    <span className="text-xs font-semibold text-emerald-900 ml-1">Agent Voice Note (0:24)</span>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700">PTT Ready</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-4 border-t border-slate-200/80 text-xs font-semibold text-slate-700">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Live 24h timer alert</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Canned quick replies</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Team internal notes</span>
              </div>
            </div>
          </div>

          {/* Bento Item 2: Broadcast Marketing Campaigns (Span 4) */}
          <div className="md:col-span-12 lg:col-span-4 rounded-3xl bg-slate-50 border border-slate-200/90 p-6 sm:p-8 flex flex-col justify-between hover:border-emerald-300 transition-all duration-200">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="h-11 w-11 rounded-2xl bg-[#075e54] text-white flex items-center justify-center shadow-xs">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                    <path d="m3 11 18-5v12L3 14v-3z" />
                    <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
                  </svg>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100/70 px-2.5 py-0.5 rounded-full border border-emerald-200/70">
                  High Throughput
                </span>
              </div>

              <h3 className="text-xl sm:text-2xl font-bold text-slate-900 mb-2">
                Broadcast Campaigns
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Dispatch personalized marketing broadcasts with 98% open rates using Meta-approved templates. Intelligent queue rate-limiting protects your account standing.
              </p>

              {/* Progress Bar Card */}
              <div className="rounded-2xl bg-white border border-slate-200/80 p-4 shadow-xs space-y-3 mb-6">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-900">Diwali Festive Launch</span>
                  <span className="font-bold text-emerald-700">98.4% Delivered</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5 overflow-hidden">
                  <div className="bg-[#25d366] h-2.5 rounded-full w-[98%]" />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-500 font-medium">
                  <span>14,280 / 14,500 messages</span>
                  <span className="text-emerald-800 font-semibold">Tier 2 Safe Rate</span>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-slate-200/80 text-xs font-semibold text-slate-700">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Automated scheduled dispatches</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Dynamic custom variables</span>
              </div>
            </div>
          </div>

          {/* Bento Item 3: Visual Flow Builder (Span 4) */}
          <div className="md:col-span-12 lg:col-span-4 rounded-3xl bg-slate-50 border border-slate-200/90 p-6 sm:p-8 flex flex-col justify-between hover:border-emerald-300 transition-all duration-200">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="h-11 w-11 rounded-2xl bg-[#075e54] text-white flex items-center justify-center shadow-xs">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M7 7h10" />
                    <path d="M7 12h10" />
                    <path d="M7 17h10" />
                  </svg>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100/70 px-2.5 py-0.5 rounded-full border border-emerald-200/70">
                  No-Code Canvas
                </span>
              </div>

              <h3 className="text-xl font-bold text-slate-900 mb-2">
                Visual Flow Builder
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Automate customer journeys 24/7 with interactive reply buttons, list pickers, and decision branching without touching code.
              </p>

              {/* Flow Steps Preview */}
              <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-xs space-y-2 mb-6 text-xs">
                <div className="p-2 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 font-semibold flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#25d366]" />
                  <span>Trigger: New CTWA Ad Click</span>
                </div>
                <div className="pl-4 text-slate-400 font-bold">↓</div>
                <div className="p-2 rounded-lg bg-slate-50 border border-slate-200 text-slate-800 font-medium">
                  Send: Interactive Product Catalog
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200/80 text-xs font-semibold text-slate-700 space-y-1.5">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Interactive reply buttons & lists</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Click to WhatsApp ad triggers</span>
              </div>
            </div>
          </div>

          {/* Bento Item 4: WhatsApp Catalog Commerce (Span 4) */}
          <div className="md:col-span-12 lg:col-span-4 rounded-3xl bg-slate-50 border border-slate-200/90 p-6 sm:p-8 flex flex-col justify-between hover:border-emerald-300 transition-all duration-200">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="h-11 w-11 rounded-2xl bg-[#075e54] text-white flex items-center justify-center shadow-xs">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                    <circle cx="8" cy="21" r="1" />
                    <circle cx="19" cy="21" r="1" />
                    <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
                  </svg>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100/70 px-2.5 py-0.5 rounded-full border border-emerald-200/70">
                  WhatsApp Commerce
                </span>
              </div>

              <h3 className="text-xl font-bold text-slate-900 mb-2">
                Catalog & In-Chat Orders
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Connect your Meta Catalog to showcase products, send interactive cards, and enable customers to browse items and check out directly inside WhatsApp.
              </p>

              {/* Product Mini Preview */}
              <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-xs mb-6 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-lg">
                    🎧
                  </div>
                  <div>
                    <h4 className="text-xs font-bold text-slate-900">Pro Audio Earbuds</h4>
                    <span className="text-xs font-bold text-emerald-700">₹2,499</span>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#075e54] border border-emerald-200 text-xs font-bold">
                  In Stock
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200/80 text-xs font-semibold text-slate-700 space-y-1.5">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Direct Meta Catalog synchronization</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Native in-chat shopping cart</span>
              </div>
            </div>
          </div>

          {/* Bento Item 5: Audience CRM & Segmentation (Span 4) */}
          <div className="md:col-span-12 lg:col-span-4 rounded-3xl bg-slate-50 border border-slate-200/90 p-6 sm:p-8 flex flex-col justify-between hover:border-emerald-300 transition-all duration-200">
            <div>
              <div className="flex items-center justify-between mb-6">
                <div className="h-11 w-11 rounded-2xl bg-[#075e54] text-white flex items-center justify-center shadow-xs">
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                    <circle cx="9" cy="7" r="4" />
                    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                  </svg>
                </div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-100/70 px-2.5 py-0.5 rounded-full border border-emerald-200/70">
                  Audience CRM
                </span>
              </div>

              <h3 className="text-xl font-bold text-slate-900 mb-2">
                Smart Segmentation
              </h3>
              <p className="text-sm text-slate-600 leading-relaxed mb-6">
                Store custom customer attributes, tag VIP clients, and filter audiences for precision broadcast retargeting. Instant 1-click CSV import with error checks.
              </p>

              {/* Tag Cloud Preview */}
              <div className="rounded-2xl bg-white border border-slate-200/80 p-3.5 shadow-xs mb-6 flex flex-wrap gap-1.5">
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 text-[11px] font-bold border border-emerald-200">
                  ⭐ VIP Customer
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 text-[11px] font-semibold border border-slate-200">
                  🛒 Abandoned Cart
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-teal-50 text-teal-800 text-[11px] font-semibold border border-teal-200">
                  📍 Bangalore
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 text-[11px] font-semibold">
                  ✓ Opted-In
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-slate-200/80 text-xs font-semibold text-slate-700 space-y-1.5">
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Automated opt-out compliance (STOP)</span>
              </div>
              <div className="flex items-center gap-2">
                <svg className="w-4 h-4 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                </svg>
                <span>Bulk CSV importer with error detection</span>
              </div>
            </div>
          </div>

          {/* Bento Item 6: Direct Meta Cloud API & Green Tick Ready (Span 12 Wide) */}
          <div className="md:col-span-12 rounded-3xl bg-slate-900 text-white p-6 sm:p-8 border border-slate-800 flex flex-col md:flex-row items-center justify-between gap-6">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-bold mb-3">
                <span className="h-2 w-2 rounded-full bg-[#25d366]" />
                <span>Zero Middleman Markup</span>
              </div>
              <h3 className="text-xl sm:text-2xl font-bold tracking-tight text-white mb-2">
                Direct Official Meta Cloud API Architecture
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Connect directly to Meta infrastructure without expensive per-message aggregators. Get official Green Tick verified badge guidance, 99.9% uptime SLA, and end-to-end data encryption.
              </p>
            </div>

            <div className="flex flex-wrap sm:flex-nowrap items-center gap-4 w-full md:w-auto shrink-0">
              <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700/80 text-center flex-1 sm:flex-initial min-w-[140px]">
                <span className="block text-2xl font-extrabold text-[#25d366]">0%</span>
                <span className="text-xs text-slate-400 font-medium">Message Markup</span>
              </div>
              <div className="p-4 rounded-2xl bg-slate-800/80 border border-slate-700/80 text-center flex-1 sm:flex-initial min-w-[140px]">
                <span className="block text-2xl font-extrabold text-white">99.9%</span>
                <span className="text-xs text-slate-400 font-medium">Platform Uptime</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
