import { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { getActivePublicPlans } from "@/lib/db/queries/plans";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { BookDemoButton } from "@/components/landing/BookDemoButton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Chatify - Turn Conversations into Customers",
  description:
    "The all-in-one WhatsApp SaaS platform to manage chats, automate replies, run campaigns and grow your business — all in one place.",
};

export default async function HomePage() {
  const [user, publicPlans] = await Promise.all([
    getCurrentUser(),
    getActivePublicPlans().catch(() => []),
  ]);

  const dashboardHref = user?.role === "agent" ? "/agent" : "/dashboard";

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-emerald-500 selection:text-white">
      {/* Landing Header */}
      <LandingHeader user={user} dashboardHref={dashboardHref} />

      <main className="flex-1 overflow-hidden">
        {/* ============================================================ */}
        {/* 1. HERO SECTION                                              */}
        {/* ============================================================ */}
        <section className="relative pt-28 pb-10 sm:pt-32 sm:pb-14 lg:pt-36 lg:pb-16 bg-[#f8fafc] overflow-hidden text-slate-900 border-b border-slate-200/70">
          {/* Concentric Stadium Ripple & Luminous Stardust Background Layer (Light WhatsApp Mint/Emerald Theme) */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <svg
              className="absolute inset-0 w-full h-full"
              viewBox="0 0 1600 900"
              preserveAspectRatio="xMaxYMid slice"
              fill="none"
            >
              {/* Concentric Stadium Pill Arches Radiating from the Right */}
              {/* Band 7: Outermost Soft Mint Contour */}
              <path
                d="M 1600 30 L 740 30 A 420 420 0 0 0 740 870 L 1600 870 Z"
                fill="#f0fdf4"
                stroke="#dcfce7"
                strokeWidth="1.5"
              />
              {/* Band 6 */}
              <path
                d="M 1600 90 L 850 90 A 360 360 0 0 0 850 810 L 1600 810 Z"
                fill="#e8fbf0"
                stroke="#bbf7d0"
                strokeWidth="1.5"
              />
              {/* Band 5 */}
              <path
                d="M 1600 150 L 960 150 A 300 300 0 0 0 960 750 L 1600 750 Z"
                fill="#ddf8e8"
                stroke="#86efac"
                strokeWidth="1.5"
              />
              {/* Band 4 */}
              <path
                d="M 1600 210 L 1070 210 A 240 240 0 0 0 1070 690 L 1600 690 Z"
                fill="#d1f4e0"
                stroke="#6ee7b7"
                strokeWidth="1.5"
              />
              {/* Band 3 */}
              <path
                d="M 1600 270 L 1180 270 A 180 180 0 0 0 1180 630 L 1600 630 Z"
                fill="#c2edd7"
                stroke="#34d399"
                strokeWidth="1.5"
              />
              {/* Band 2 */}
              <path
                d="M 1600 325 L 1280 325 A 125 125 0 0 0 1280 575 L 1600 575 Z"
                fill="#b0e5cc"
                stroke="#10b981"
                strokeWidth="1.5"
              />
              {/* Band 1: Core Mint/Emerald Stadium Ripple */}
              <path
                d="M 1600 375 L 1370 375 A 75 75 0 0 0 1370 525 L 1600 525 Z"
                fill="#9ddebe"
                stroke="#059669"
                strokeWidth="2"
              />

              {/* Luminous Stardust Particles in Emerald & Teal Tones */}
              <circle cx="120" cy="180" r="1.5" fill="#059669" opacity="0.3" />
              <circle cx="280" cy="120" r="1.2" fill="#10b981" opacity="0.4" />
              <circle cx="450" cy="90" r="2" fill="#059669" opacity="0.35" />
              <circle cx="210" cy="310" r="1.5" fill="#047857" opacity="0.25" />
              <circle cx="95" cy="460" r="1.2" fill="#10b981" opacity="0.4" />
              <circle cx="340" cy="580" r="1.8" fill="#059669" opacity="0.3" />
              <circle cx="160" cy="720" r="1.2" fill="#10b981" opacity="0.35" />
              <circle cx="260" cy="810" r="2" fill="#059669" opacity="0.4" />
              <circle cx="580" cy="830" r="1.5" fill="#047857" opacity="0.3" />
              <circle cx="720" cy="110" r="1.2" fill="#10b981" opacity="0.35" />
              <circle cx="890" cy="70" r="2.2" fill="#059669" opacity="0.45" />
              <circle cx="1120" cy="100" r="1.5" fill="#10b981" opacity="0.4" />
              <circle cx="1340" cy="160" r="1.2" fill="#059669" opacity="0.35" />
              <circle cx="1490" cy="90" r="2" fill="#047857" opacity="0.4" />
              <circle cx="1540" cy="310" r="1.2" fill="#10b981" opacity="0.35" />
              <circle cx="1450" cy="760" r="1.5" fill="#059669" opacity="0.35" />
              <circle cx="1280" cy="820" r="1.8" fill="#10b981" opacity="0.4" />
              <circle cx="1020" cy="850" r="1.2" fill="#059669" opacity="0.3" />
              <circle cx="850" cy="880" r="1.5" fill="#047857" opacity="0.35" />
              <circle cx="70" cy="240" r="1.2" fill="#10b981" opacity="0.3" />
              <circle cx="390" cy="380" r="1.2" fill="#059669" opacity="0.3" />
              <circle cx="490" cy="260" r="1.2" fill="#10b981" opacity="0.35" />
              <circle cx="620" cy="190" r="1.8" fill="#059669" opacity="0.4" />

              {/* 4-Point Luminous Star Sparkles */}
              <path
                d="M 180 132 Q 180 140 188 140 Q 180 140 180 148 Q 180 140 172 140 Q 180 140 180 132 Z"
                fill="#059669"
                opacity="0.45"
              />
              <path
                d="M 420 184 Q 420 190 426 190 Q 420 190 420 196 Q 420 190 414 190 Q 420 190 420 184 Z"
                fill="#10b981"
                opacity="0.4"
              />
              <path
                d="M 130 672 Q 130 680 138 680 Q 130 680 130 688 Q 130 680 122 680 Q 130 680 130 672 Z"
                fill="#059669"
                opacity="0.4"
              />
              <path
                d="M 310 774 Q 310 780 316 780 Q 310 780 310 786 Q 310 780 304 780 Q 310 780 310 774 Z"
                fill="#047857"
                opacity="0.35"
              />
              <path
                d="M 980 102 Q 980 110 988 110 Q 980 110 980 118 Q 980 110 972 110 Q 980 110 980 102 Z"
                fill="#059669"
                opacity="0.5"
              />
              <path
                d="M 1420 122 Q 1420 130 1428 130 Q 1420 130 1420 138 Q 1420 130 1412 130 Q 1420 130 1420 122 Z"
                fill="#10b981"
                opacity="0.45"
              />
              <path
                d="M 1510 714 Q 1510 720 1516 720 Q 1510 720 1510 726 Q 1510 720 1504 720 Q 1510 720 1510 714 Z"
                fill="#059669"
                opacity="0.4"
              />
              <path
                d="M 680 802 Q 680 810 688 810 Q 680 810 680 818 Q 680 810 672 810 Q 680 810 680 802 Z"
                fill="#047857"
                opacity="0.35"
              />
            </svg>
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-14">
            {/* 2-Column Responsive Hero: Left Side Content, Right Side View */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 xl:gap-12 items-center">
              {/* Left Column: Heading, Value Proposition, Action CTAs & Trust Badges */}
              <div className="lg:col-span-5 xl:col-span-5 text-left space-y-6">
                {/* Main Headline */}
                <h1 className="text-3xl sm:text-4xl md:text-5xl lg:text-[44px] xl:text-[52px] font-black text-slate-900 tracking-tight leading-[1.12]">
                  Turn WhatsApp Conversations into Customers with{" "}
                  <span className="text-[#075e54]">Chatify</span>
                </h1>

                {/* Subheadline Description */}
                <p className="text-sm sm:text-base lg:text-lg text-slate-600 leading-relaxed font-normal">
                  The modern WhatsApp Business platform for growing teams. Unify multi-agent inboxes, automate customer journeys, and run targeted broadcasts directly through official Meta Cloud API infrastructure.
                </p>

                {/* Action Buttons */}
                <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 sm:gap-3.5">
                  <Link
                    href={user ? dashboardHref : "/register"}
                    className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full text-sm font-semibold bg-[#075e54] text-white hover:bg-[#064e46] shadow-sm transition-all duration-150 active:scale-[0.98] cursor-pointer group"
                  >
                    <span>{user ? "Open Dashboard" : "Get Started with Chatify"}</span>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="w-4 h-4 text-emerald-200 group-hover:translate-x-1 transition-transform"
                    >
                      <path
                        fillRule="evenodd"
                        d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </Link>

                  <BookDemoButton />
                </div>

                {/* Trust Checklist & Attributes */}
                <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 font-medium">
                  <div className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span>Official Meta Cloud API</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span>No Setup Fees</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                    <span>Instant Phone Connect</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Enterprise Product Showcase Window View */}
              <div className="lg:col-span-7 xl:col-span-7 relative z-10">
                <div className="rounded-2xl border border-slate-200/90 bg-white shadow-xl shadow-slate-900/5 overflow-hidden">
                  {/* Window Header Bar */}
                  <div className="bg-slate-100/90 border-b border-slate-200 px-4 py-3 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded-full bg-slate-300" />
                      <span className="h-3 w-3 rounded-full bg-slate-300" />
                      <span className="h-3 w-3 rounded-full bg-slate-300" />
                      <span className="ml-3 text-xs font-semibold text-slate-500 hidden sm:inline font-mono">
                        chatify.digitaldose.in/inbox
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Meta Cloud API Connected
                      </span>
                    </div>
                  </div>

                  {/* Window Body: 2-column Compact Workspace */}
                  <div className="grid grid-cols-12 min-h-[420px] bg-slate-50/50">
                    {/* Column 1: Conversation List */}
                    <div className="col-span-12 sm:col-span-5 bg-white border-r border-slate-200 flex flex-col">
                      <div className="p-3 border-b border-slate-100">
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-bold text-xs text-slate-900">All Chats</span>
                          <span className="text-[11px] font-semibold text-slate-500">18 Open</span>
                        </div>
                        <div className="relative">
                          <input
                            type="text"
                            readOnly
                            placeholder="Search chats by tag..."
                            className="w-full text-xs bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-600 focus:outline-hidden"
                          />
                        </div>
                      </div>

                      {/* Chat Item List */}
                      <div className="divide-y divide-slate-100 flex-1 overflow-hidden text-left">
                        {/* Item 1 - Active */}
                        <div className="p-2.5 sm:p-3 bg-emerald-50/60 border-l-4 border-[#075e54] flex items-start gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-[#075e54] text-white flex items-center justify-center font-bold text-xs shrink-0">
                            RS
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-900 truncate">Rahul Sharma</span>
                              <span className="text-[10px] text-emerald-700 font-semibold">Just now</span>
                            </div>
                            <p className="text-[11px] text-slate-700 truncate mt-0.5 font-medium">
                              Can you confirm delivery for Order #9421?
                            </p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-emerald-100 text-emerald-800">
                                Priority
                              </span>
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-slate-100 text-slate-600">
                                eCommerce
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Item 2 */}
                        <div className="p-2.5 sm:p-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
                            PV
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-slate-800 truncate">Priya Verma</span>
                              <span className="text-[10px] text-slate-400">12m ago</span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              Interested in enterprise bulk messaging tier.
                            </p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-slate-100 text-slate-600">
                                Sales Lead
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Item 3 */}
                        <div className="p-2.5 sm:p-3 hover:bg-slate-50 transition-colors flex items-start gap-2.5">
                          <div className="h-8 w-8 rounded-full bg-slate-200 text-slate-700 flex items-center justify-center font-bold text-xs shrink-0">
                            AP
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-semibold text-slate-800 truncate">Amit Patel</span>
                              <span className="text-[10px] text-slate-400">1h ago</span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate mt-0.5">
                              Payment verified via WhatsApp Pay link.
                            </p>
                            <div className="flex items-center gap-1.5 mt-1">
                              <span className="px-1.5 py-0.2 rounded text-[9px] font-semibold bg-emerald-100 text-emerald-800">
                                Completed
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Column 2: Active Conversation Thread */}
                    <div className="col-span-12 sm:col-span-7 bg-white flex flex-col justify-between">
                      {/* Chat Header */}
                      <div className="px-3.5 py-2.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/40">
                        <div className="flex items-center gap-2">
                          <div className="h-7 w-7 rounded-full bg-[#075e54] text-white flex items-center justify-center font-bold text-[11px]">
                            RS
                          </div>
                          <div className="text-left">
                            <div className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
                              Rahul Sharma
                              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title="Online" />
                            </div>
                            <span className="text-[10px] text-slate-400">+91 98765 43210 • Sarah J.</span>
                          </div>
                        </div>

                        <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 text-slate-700">
                          Meta Cloud API
                        </span>
                      </div>

                      {/* Messages Body */}
                      <div className="p-3 sm:p-3.5 space-y-2.5 flex-1 flex flex-col justify-end bg-slate-50/20 text-left">
                        {/* Customer Incoming Message */}
                        <div className="self-start max-w-[90%] bg-white border border-slate-200/80 text-slate-800 text-[11px] sm:text-xs p-2.5 rounded-2xl rounded-tl-xs shadow-2xs leading-relaxed">
                          <p>Hi, I ordered 2 items yesterday under Order #9421. Could you confirm when they will be dispatched?</p>
                          <span className="text-[9px] text-slate-400 block mt-1">10:14 AM</span>
                        </div>

                        {/* System Automation / Workflow Event */}
                        <div className="self-center px-2.5 py-0.5 rounded-full bg-slate-100 text-[9px] font-medium text-slate-600 border border-slate-200">
                          ⚡ Order #9421 matched with Shopify CRM
                        </div>

                        {/* Agent Response */}
                        <div className="self-end max-w-[90%] bg-emerald-50 border border-emerald-200 text-slate-900 text-[11px] sm:text-xs p-2.5 rounded-2xl rounded-tr-xs shadow-2xs leading-relaxed">
                          <p>
                            Hi Rahul! Your package has been packed and scheduled for dispatch at 2:00 PM today via BlueDart Air. Tracking link will be sent automatically.
                          </p>
                          <div className="flex items-center justify-end gap-1 mt-1 text-[9px] text-emerald-800 font-medium">
                            <span>10:15 AM</span>
                            <span className="text-emerald-600 font-bold">✓✓</span>
                          </div>
                        </div>

                        {/* Interactive Quick Action Buttons */}
                        <div className="self-end flex flex-wrap gap-1 pt-0.5">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-slate-200 text-slate-700 shadow-2xs">
                            Track Shipment
                          </span>
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-white border border-slate-200 text-slate-700 shadow-2xs">
                            Download Invoice
                          </span>
                        </div>
                      </div>

                      {/* Chat Input Bar */}
                      <div className="p-2.5 border-t border-slate-100 bg-white flex items-center gap-2">
                        <div className="flex-1 bg-slate-50 border border-slate-200 rounded-full px-3 py-1.5 text-[11px] text-slate-400 flex items-center justify-between text-left">
                          <span>Reply as Sarah J. or type &apos;/&apos;...</span>
                        </div>
                        <button
                          type="button"
                          aria-label="Send message"
                          className="h-7 w-7 rounded-full bg-[#075e54] text-white flex items-center justify-center shrink-0 hover:bg-[#064e46] transition-colors cursor-pointer"
                        >
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                            className="w-3.5 h-3.5"
                          >
                            <path d="M3.105 2.289a.75.75 0 00-.826.95l1.414 4.925A1.5 1.5 0 004.835 9.25h4.915a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 00-1.142 1.086L2.279 16.76a.75.75 0 00.95.826l14.25-6.25a.75.75 0 000-1.372L3.105 2.289z" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 2. "WHY CHATIFY?" FEATURES SECTION                          */}
        {/* ============================================================ */}
        <section id="features" className="relative py-10 sm:py-14 bg-white overflow-hidden">
          {/* Geometric & Constellation Background Art Layer - Darker & High Contrast */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            {/* Ambient Depth Glows */}
            <div className="absolute -top-24 right-1/4 w-[480px] h-[480px] bg-emerald-100/60 rounded-full blur-3xl opacity-70 animate-float" />
            <div className="absolute -bottom-24 left-1/4 w-[480px] h-[480px] bg-teal-100/50 rounded-full blur-3xl opacity-65 animate-float-delay" />

            {/* Art Piece 1: Rotating Concentric Orbital Radar Rings (Top Right) */}
            <div className="absolute -top-32 -right-32 w-[600px] h-[600px] opacity-70 hidden md:block">
              <svg className="w-full h-full animate-spin-slow" viewBox="0 0 600 600" fill="none">
                {/* Outer Dashed Orbit */}
                <circle cx="300" cy="300" r="280" stroke="#64748b" strokeWidth="1.5" strokeDasharray="8 12" />
                {/* Mid Ring */}
                <circle cx="300" cy="300" r="210" stroke="#059669" strokeWidth="1.3" strokeDasharray="6 8" />
                {/* Orbit Satellite Nodes */}
                <circle cx="580" cy="300" r="5" fill="#075e54" />
                <circle cx="300" cy="20" r="4.5" fill="#16a34a" />
                <circle cx="90" cy="300" r="5" fill="#075e54" />
                <circle cx="300" cy="580" r="4.5" fill="#16a34a" />
              </svg>
              {/* Inner Counter-Rotating Orbit */}
              <svg className="absolute inset-0 w-full h-full animate-spin-reverse" viewBox="0 0 600 600" fill="none">
                <circle cx="300" cy="300" r="140" stroke="#475569" strokeWidth="1.3" strokeDasharray="5 7" />
                <circle cx="300" cy="300" r="70" stroke="#075e54" strokeWidth="1.2" opacity="0.6" />
                <circle cx="440" cy="300" r="4" fill="#075e54" />
                <circle cx="160" cy="300" r="4" fill="#16a34a" />
              </svg>
            </div>

            {/* Art Piece 2: Architectural Topographic Wave Lines (Bottom Left) */}
            <div className="absolute -bottom-16 -left-20 w-[640px] h-[320px] opacity-65 hidden sm:block">
              <svg className="w-full h-full animate-wave-pulse" viewBox="0 0 640 320" fill="none">
                <path d="M0 160 C 120 120, 240 200, 360 160 C 480 120, 560 180, 640 150" stroke="#64748b" strokeWidth="1.5" strokeDasharray="6 6" />
                <path d="M0 190 C 130 150, 250 230, 370 190 C 490 150, 570 210, 640 180" stroke="#047857" strokeWidth="1.3" />
                <path d="M0 220 C 140 180, 260 260, 380 220 C 500 180, 580 240, 640 210" stroke="#475569" strokeWidth="1.4" strokeDasharray="4 8" />
                <path d="M0 250 C 150 210, 270 290, 390 250 C 510 210, 590 270, 640 240" stroke="#059669" strokeWidth="1.2" opacity="0.85" />
              </svg>
            </div>

            {/* Art Piece 3: Floating Wireframe Geometric Polyhedra (Center-Left) */}
            <div className="absolute top-1/3 left-4 opacity-60 hidden lg:block animate-float">
              <svg width="120" height="120" viewBox="0 0 120 120" fill="none">
                <path d="M60 15 L105 40 L105 90 L60 115 L15 90 L15 40 Z" stroke="#475569" strokeWidth="1.4" />
                <path d="M60 15 L60 65 L105 90" stroke="#075e54" strokeWidth="1.4" />
                <path d="M60 65 L15 90" stroke="#075e54" strokeWidth="1.4" />
                <path d="M60 15 L60 65" stroke="#16a34a" strokeWidth="1.4" />
                <circle cx="60" cy="65" r="3" fill="#075e54" />
              </svg>
            </div>

            {/* Art Piece 4: Floating Geometric Hexagon (Bottom Right) */}
            <div className="absolute bottom-8 right-8 opacity-55 hidden xl:block animate-float-delay">
              <svg width="90" height="90" viewBox="0 0 90 90" fill="none">
                <polygon points="45,10 80,30 80,70 45,90 10,70 10,30" stroke="#075e54" strokeWidth="1.4" strokeDasharray="4 4" />
                <polygon points="45,25 68,38 68,64 45,76 22,64 22,38" stroke="#16a34a" strokeWidth="1.2" />
                <circle cx="45" cy="10" r="2.5" fill="#075e54" />
                <circle cx="80" cy="70" r="2.5" fill="#16a34a" />
                <circle cx="10" cy="70" r="2.5" fill="#075e54" />
              </svg>
            </div>
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Section Header - Badge Removed */}
            <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-12">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight">
                Everything You Need to Manage WhatsApp, in One Place
              </h2>
              <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
                Powerful, enterprise-grade capabilities built on official Meta Cloud API infrastructure to scale your customer communications effortlessly.
              </p>
            </div>

            {/* Grid: 6 Feature Cards on Left, Animated Automation Engine on Right */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
              {/* Left Column: 6 Features (2x3 Grid) with Proper SVG Icons and Hover Animations */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
                {/* 1. Unified Team Inbox */}
                <div className="group p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300 cursor-pointer">
                  <div className="h-12 w-12 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center mb-4 shadow-2xs">
                    <svg className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                      <path d="M8 9h8" />
                      <path d="M8 13h5" />
                    </svg>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1.5 flex items-center justify-between">
                    <span>Unified Team Inbox</span>
                    <svg className="w-4 h-4 text-slate-300 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[#075e54] transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                    </svg>
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Collaborate in one shared inbox. Route customer inquiries, assign chats, and maintain context across agents.
                  </p>
                </div>

                {/* 2. Automated Workflows */}
                <div className="group p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300 cursor-pointer">
                  <div className="h-12 w-12 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center mb-4 shadow-2xs">
                    <svg className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                    </svg>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1.5 flex items-center justify-between">
                    <span>Automated Workflows</span>
                    <svg className="w-4 h-4 text-slate-300 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[#075e54] transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                    </svg>
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Trigger 24/7 instant replies, interactive list menus, and customer qualifying flows without coding.
                  </p>
                </div>

                {/* 3. Broadcast Campaigns */}
                <div className="group p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300 cursor-pointer">
                  <div className="h-12 w-12 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center mb-4 shadow-2xs">
                    <svg className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 11l18-5v12L3 14v-3z" />
                      <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
                      <path d="M19 6a7 7 0 0 1 0 12" />
                    </svg>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1.5 flex items-center justify-between">
                    <span>Broadcast Campaigns</span>
                    <svg className="w-4 h-4 text-slate-300 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[#075e54] transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                    </svg>
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Reach thousands of opted-in customers with personalized media, product catalogs, and high click-through alerts.
                  </p>
                </div>

                {/* 4. Message Templates */}
                <div className="group p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300 cursor-pointer">
                  <div className="h-12 w-12 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center mb-4 shadow-2xs">
                    <svg className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <path d="M9 13h6" />
                      <path d="M9 17h4" />
                      <path d="m9 9 1 1 3-3" />
                    </svg>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1.5 flex items-center justify-between">
                    <span>Official Meta Templates</span>
                    <svg className="w-4 h-4 text-slate-300 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[#075e54] transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                    </svg>
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Submit, approve, and deploy Meta Cloud API templates with dynamic variables and real-time approval status.
                  </p>
                </div>

                {/* 5. Team Collaboration */}
                <div className="group p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300 cursor-pointer">
                  <div className="h-12 w-12 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center mb-4 shadow-2xs">
                    <svg className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                    </svg>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1.5 flex items-center justify-between">
                    <span>Multi-Agent Routing</span>
                    <svg className="w-4 h-4 text-slate-300 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[#075e54] transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                    </svg>
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Role-based agent access, private internal notes, and automated round-robin assignment to keep queues cleared.
                  </p>
                </div>

                {/* 6. Analytics & Reports */}
                <div className="group p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300 cursor-pointer">
                  <div className="h-12 w-12 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center mb-4 shadow-2xs">
                    <svg className="w-6 h-6 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 3v18h18" />
                      <path d="m19 9-5 5-4-4-3 3" />
                      <circle cx="19" cy="9" r="1.5" fill="currentColor" />
                    </svg>
                  </div>
                  <h3 className="text-base sm:text-lg font-bold text-slate-900 mb-1.5 flex items-center justify-between">
                    <span>Analytics &amp; Insights</span>
                    <svg className="w-4 h-4 text-slate-300 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0 group-hover:text-[#075e54] transition-all duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M9 5l7 7-7 7" />
                    </svg>
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Track delivery benchmarks, customer response times, agent workload, and broadcast conversion metrics in real time.
                  </p>
                </div>
              </div>

              {/* Right Column: Visual Animated Workflow Canvas - Full Height to Match Left 6-Feature Grid */}
              <div className="lg:col-span-5 relative flex flex-col h-full">
                <div className="rounded-3xl bg-slate-50/90 border border-slate-200/90 p-5 sm:p-6 lg:p-7 flex flex-col justify-between h-full shadow-sm relative overflow-hidden">
                  {/* Ambient Depth Background Layers */}
                  <div className="absolute -top-12 -right-12 w-48 h-48 bg-emerald-100/40 rounded-full blur-2xl opacity-60 animate-pulse pointer-events-none" />
                  <div className="absolute -bottom-12 -left-12 w-48 h-48 bg-teal-100/40 rounded-full blur-2xl opacity-50 animate-float pointer-events-none" />

                  {/* Canvas Header with Live Engine Ping & Activity Equalizer */}
                  <div className="flex items-center justify-between pb-3.5 border-b border-slate-200/80 relative z-10">
                    <div className="flex items-center gap-2">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-500 relative flex">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
                      </span>
                      <span className="font-bold text-xs uppercase tracking-wider text-slate-800">
                        Visual Automation Engine
                      </span>
                      {/* Animated Activity Equalizer Bars */}
                      <div className="hidden sm:flex items-end gap-0.5 h-3.5 pl-1.5" title="Engine Active">
                        <span className="w-1 bg-emerald-500 rounded-full animate-bounce h-2 [animation-duration:0.8s]" />
                        <span className="w-1 bg-[#075e54] rounded-full animate-bounce h-3.5 [animation-duration:1.2s] [animation-delay:0.2s]" />
                        <span className="w-1 bg-emerald-400 rounded-full animate-bounce h-2.5 [animation-duration:0.9s] [animation-delay:0.4s]" />
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-800 border border-emerald-200 flex items-center gap-1.5">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                        Live Trigger
                      </span>
                      <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">v21.0 API</span>
                    </div>
                  </div>

                  {/* Flow Node 1: Inbound Customer Message */}
                  <div className="p-4 sm:p-4.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs hover:border-emerald-300 transition-all duration-200 relative z-10 my-2">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-full bg-emerald-50 text-[#075e54] flex items-center justify-center font-bold text-xs border border-emerald-100">
                          RS
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">Rahul Sharma</span>
                            <span className="inline-flex items-center text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200/60">
                              Verified
                            </span>
                          </div>
                          <span className="text-[10px] text-slate-400">+91 98765 43210</span>
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400 font-mono">10:42 AM</span>
                    </div>
                    <p className="text-xs text-slate-700 bg-slate-50 p-2.5 rounded-xl border border-slate-100 leading-relaxed font-medium">
                      &quot;Hi, please share your wholesale catalog &amp; volume pricing for 500+ units.&quot;
                    </p>
                    <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100 text-[10px] text-slate-500">
                      <span className="flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Inbound WhatsApp Webhook
                      </span>
                      <span className="text-emerald-700 font-semibold">Instant Ingestion</span>
                    </div>
                  </div>

                  {/* Animated Connecting Flow Beam 1 */}
                  <div className="flex items-center justify-between px-4 my-0.5 relative z-10">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-0.5 bg-emerald-200 relative overflow-hidden rounded-full">
                        <div className="w-full h-3.5 bg-[#075e54] rounded-full animate-flow-down" />
                      </div>
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60 flex items-center gap-1">
                        <svg className="w-2.5 h-2.5 animate-spin" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <circle cx="12" cy="12" r="10" strokeWidth="4" stroke="currentColor" strokeDasharray="32" strokeLinecap="round" />
                        </svg>
                        Keyword Matched: &quot;Catalog&quot;
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">0.08s</span>
                  </div>

                  {/* Flow Node 2: Logic & Routing Engine */}
                  <div className="p-4 sm:p-4.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs hover:border-emerald-300 transition-all duration-200 relative z-10 my-2">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-lg bg-emerald-50 text-[#075e54] flex items-center justify-center">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
                          </svg>
                        </div>
                        <div>
                          <span className="text-xs font-bold text-slate-900 block">Keyword Routing &amp; Intent AI</span>
                          <span className="text-[10px] text-slate-400">Rule Engine #402</span>
                        </div>
                      </div>
                      <span className="text-[10px] text-emerald-800 font-semibold bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        99.8% Match
                      </span>
                    </div>
                    <div className="bg-slate-50 p-2.5 rounded-xl border border-slate-100 space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-center justify-between">
                        <span>Route Target:</span>
                        <strong className="text-slate-800 font-semibold">Enterprise Sales Queue</strong>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Action:</span>
                        <strong className="text-emerald-700 font-semibold">Attach 2026 PDF Catalog</strong>
                      </div>
                    </div>
                    <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-slate-100 text-[10px] text-slate-500">
                      <span>Condition: Intent == &quot;Wholesale&quot;</span>
                      <span className="text-emerald-700 font-bold">Execution: 0.18s</span>
                    </div>
                  </div>

                  {/* Animated Connecting Flow Beam 2 */}
                  <div className="flex items-center justify-between px-4 my-0.5 relative z-10">
                    <div className="flex items-center gap-2">
                      <div className="h-7 w-0.5 bg-emerald-200 relative overflow-hidden rounded-full">
                        <div className="w-full h-3.5 bg-[#075e54] rounded-full animate-flow-down [animation-delay:0.3s]" />
                      </div>
                      <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60 flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-ping" />
                        Dispatching Meta Cloud Template
                      </span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">0.12s</span>
                  </div>

                  {/* Flow Node 3: Instant Interactive WhatsApp Response */}
                  <div className="p-4 sm:p-4.5 rounded-2xl bg-white border border-emerald-200 shadow-xs relative z-10 my-2">
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-lg bg-[#075e54] text-white flex items-center justify-center">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                            <path d="M22 2L11 13" />
                            <path d="M22 2l-7 20-4-9-9-4 20-7z" />
                          </svg>
                        </div>
                        <div>
                          <span className="text-xs font-bold text-slate-900 block">Instant Bot Auto-Reply</span>
                          <span className="text-[10px] text-slate-400">Template: catalog_wholesale_v2</span>
                        </div>
                      </div>
                      <span className="text-[10px] text-emerald-600 font-bold flex items-center gap-1">
                        Delivered ✓✓
                      </span>
                    </div>
                    <div className="bg-emerald-50/70 p-2.5 rounded-xl border border-emerald-100 text-xs text-slate-800 leading-relaxed font-medium">
                      <p>Hello Rahul! Here is our official 2026 Wholesale Product Catalog with tiered volume pricing.</p>
                      {/* Attached Document Preview Chip */}
                      <div className="mt-2 flex items-center gap-2 p-2 bg-white rounded-lg border border-emerald-200/80">
                        <div className="h-8 w-8 rounded-md bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0">
                          <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                            <polyline points="14 2 14 8 20 8" />
                          </svg>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-[11px] font-bold text-slate-900 truncate">Wholesale_Catalog_2026.pdf</p>
                          <p className="text-[9px] text-slate-500">4.2 MB • Verified PDF</p>
                        </div>
                      </div>
                    </div>
                    {/* Interactive Action Chips */}
                    <div className="flex flex-wrap gap-1.5 pt-2.5">
                      <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white border border-slate-200 text-slate-700 shadow-2xs hover:border-slate-300 cursor-pointer">
                        Download PDF Catalog
                      </span>
                      <span className="px-2.5 py-1 rounded-md text-[11px] font-semibold bg-[#075e54] text-white shadow-2xs hover:bg-[#064e46] cursor-pointer">
                        Speak to Specialist
                      </span>
                    </div>
                  </div>

                  {/* Bottom Canvas Telemetry Bar */}
                  <div className="pt-3.5 border-t border-slate-200/80 flex items-center justify-between text-[11px] text-slate-500 relative z-10">
                    <div className="flex items-center gap-2">
                      <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                      <span className="font-semibold text-slate-700">14,820 Triggers Today</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="hidden sm:inline">Avg Latency: <strong className="text-emerald-700">0.38s</strong></span>
                      <span className="font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        99.99% Uptime
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 3. "BUILT FOR TEAMS THAT WANT TO GROW" (SOCIAL PROOF & STATS)*/}
        {/* ============================================================ */}
        <section id="solutions" className="relative py-12 sm:py-16 bg-slate-50/70 overflow-hidden">
          {/* Subtle Ambient Background Motion */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <div className="absolute top-1/2 -right-32 -translate-y-1/2 w-96 h-96 bg-emerald-100/50 rounded-full blur-3xl opacity-60 animate-pulse" />
            <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-teal-100/40 rounded-full blur-3xl opacity-50 animate-float" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Column: Heading, Value Props & Action */}
              <div className="lg:col-span-5 space-y-6 text-center lg:text-left">
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.12]">
                  Built for Teams That Scale on WhatsApp
                </h2>

                <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                  From high-growth startups to enterprise eCommerce brands, Chatify powers mission-critical WhatsApp customer communications with zero markups and sub-second delivery.
                </p>

                {/* Key Infrastructure Highlights */}
                <div className="space-y-3 pt-1 text-left">
                  <div className="flex items-start gap-3">
                    <div className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 mt-0.5">
                      <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="text-sm">
                      <span className="font-bold text-slate-900">Direct Meta Cloud API:</span>
                      <span className="text-slate-600 ml-1">Official cloud tier infrastructure with zero third-party markups.</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 mt-0.5">
                      <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="text-sm">
                      <span className="font-bold text-slate-900">High-Throughput Dispatch:</span>
                      <span className="text-slate-600 ml-1">Capable of delivering over 1,000+ customer notifications per second.</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 mt-0.5">
                      <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="text-sm">
                      <span className="font-bold text-slate-900">Role-Based Collaboration:</span>
                      <span className="text-slate-600 ml-1">Granular agent permissions, audit trails, and multi-team routing.</span>
                    </div>
                  </div>
                </div>

                <div className="pt-2 flex justify-center lg:justify-start">
                  <Link
                    href={user ? dashboardHref : "/register"}
                    className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#075e54] hover:bg-[#064e46] text-white font-semibold text-sm shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <span>{user ? "Open Dashboard" : "Get Started with Chatify"}</span>
                    <svg className="w-4 h-4 text-emerald-200" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z" clipRule="evenodd" />
                    </svg>
                  </Link>
                </div>
              </div>

              {/* Right Column: 2x2 Bento High-Level Telemetry Cards */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                {/* Metric Card 1 */}
                <div className="group p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300">
                  <div className="flex items-center justify-between">
                    <div className="h-11 w-11 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center shadow-2xs">
                      <svg className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M3 21h18" />
                        <path d="M5 21V7l8-4v18" />
                        <path d="M19 21V11l-6-3" />
                        <path d="M9 9h1" />
                        <path d="M9 13h1" />
                        <path d="M9 17h1" />
                      </svg>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      Global
                    </span>
                  </div>
                  <div className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                    10,000+
                  </div>
                  <div className="text-sm font-bold text-slate-800 mt-1">
                    Active Businesses
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Powering daily WhatsApp operations for verified brands worldwide.
                  </p>
                </div>

                {/* Metric Card 2 */}
                <div className="group p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300">
                  <div className="flex items-center justify-between">
                    <div className="h-11 w-11 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center shadow-2xs">
                      <svg className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M22 2L11 13" />
                        <path d="M22 2l-7 20-4-9-9-4 20-7z" />
                      </svg>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      High Volume
                    </span>
                  </div>
                  <div className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                    1M+
                  </div>
                  <div className="text-sm font-bold text-slate-800 mt-1">
                    Messages Daily
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Automated chats, order updates, and marketing broadcasts processed 24/7.
                  </p>
                </div>

                {/* Metric Card 3 */}
                <div className="group p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300">
                  <div className="flex items-center justify-between">
                    <div className="h-11 w-11 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center shadow-2xs">
                      <svg className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="m9 12 2 2 4-4" />
                      </svg>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                      Engagement
                    </span>
                  </div>
                  <div className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                    98.4%
                  </div>
                  <div className="text-sm font-bold text-slate-800 mt-1">
                    Open &amp; Read Rate
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Consistently outperforming traditional email marketing and SMS click rates.
                  </p>
                </div>

                {/* Metric Card 4 */}
                <div className="group p-5 sm:p-6 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300">
                  <div className="flex items-center justify-between">
                    <div className="h-11 w-11 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center shadow-2xs">
                      <svg className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                        <path d="m9 12 2 2 4-4" />
                      </svg>
                    </div>
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                      SLA Tier
                    </span>
                  </div>
                  <div className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                    99.99%
                  </div>
                  <div className="text-sm font-bold text-slate-800 mt-1">
                    API Uptime Guarantee
                  </div>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Backed by official Meta Cloud API fault-tolerant multi-region cluster.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 4. "WORKS WITH YOUR FAVORITE TOOLS" (INTEGRATIONS)           */}
        {/* ============================================================ */}
        <section id="tools" className="relative py-12 sm:py-16 bg-white overflow-hidden">
          {/* Subtle Ambient Background Motion */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <div className="absolute -top-20 left-1/3 w-96 h-96 bg-emerald-50/70 rounded-full blur-3xl opacity-60 animate-float" />
            <div className="absolute -bottom-20 right-1/4 w-96 h-96 bg-teal-50/50 rounded-full blur-3xl opacity-50 animate-float-delay" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Column: Heading, Subtitle & Ecosystem Highlights */}
              <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
                <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.12]">
                  Works Seamlessly with <br className="hidden sm:inline" />
                  Your Existing Stack
                </h2>

                <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
                  Connect Chatify directly to your payment gateways, marketing campaigns, and backend systems. Automate transactions, collect payments, and trigger WhatsApp notifications with zero code.
                </p>

                {/* Integration Key Capabilities */}
                <div className="space-y-3.5 pt-1 text-left">
                  <div className="flex items-start gap-3">
                    <div className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 mt-0.5">
                      <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="text-sm">
                      <span className="font-bold text-slate-900">Meta Cloud API &amp; Ad Sync:</span>
                      <span className="text-slate-600 ml-1">Capture inbound leads instantly from Click-to-WhatsApp ads and run verified high-volume broadcast campaigns on official Meta infrastructure.</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 mt-0.5">
                      <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="text-sm">
                      <span className="font-bold text-slate-900">Razorpay Payment Workflows:</span>
                      <span className="text-slate-600 ml-1">Generate dynamic payment links inside WhatsApp chat, collect instant UPI/Card payments, and dispatch digital tax receipts on transaction success.</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-3">
                    <div className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 mt-0.5">
                      <svg className="w-3 h-3" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                    </div>
                    <div className="text-sm">
                      <span className="font-bold text-slate-900">Custom Webhooks &amp; REST API:</span>
                      <span className="text-slate-600 ml-1">Trigger personalized automated messages and sync customer profiles directly with your internal CRM, ERP, and database endpoints.</span>
                    </div>
                  </div>
                </div>

                {/* Integration Logo Badges Row with Proper Vector SVGs */}
                <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2.5 pt-2">
                  {/* Meta Suite */}
                  <div className="px-3.5 py-1.5 rounded-full bg-white border border-slate-200 shadow-2xs flex items-center gap-2 text-xs font-semibold text-slate-700 hover:border-emerald-300 transition-colors">
                    <svg className="w-4 h-4 text-[#0081FB]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.082-8-12.356-8-5.096 0-5.096 8 0 8 5.274 0 7.26-8 12.356-8z" />
                    </svg>
                    <span>Meta Suite</span>
                  </div>

                  {/* Razorpay */}
                  <div className="px-3.5 py-1.5 rounded-full bg-white border border-slate-200 shadow-2xs flex items-center gap-2 text-xs font-semibold text-slate-700 hover:border-emerald-300 transition-colors">
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <path d="M22.436 0l-11.91 7.773-1.174 4.276 6.625-4.329L11.7 24h4.485l6.251-24z" fill="#0C2340" />
                      <path d="M1.564 0l6.742 14.81-2.909 2.052L0 8.016 1.564 0z" fill="#3395FF" />
                    </svg>
                    <span>Razorpay</span>
                  </div>

                  {/* Webhooks / API */}
                  <div className="px-3.5 py-1.5 rounded-full bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600 flex items-center gap-1.5">
                    <svg className="w-3.5 h-3.5 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="16 18 22 12 16 6" />
                      <polyline points="8 6 2 12 8 18" />
                    </svg>
                    <span>REST API &amp; Webhooks</span>
                  </div>
                </div>
              </div>

              {/* Right Column: High-Tech Animated Hub-and-Spoke Ecosystem Canvas */}
              <div className="lg:col-span-6 relative flex flex-col items-center justify-center py-6 sm:py-8">
                <div className="relative w-72 h-72 sm:w-80 sm:h-80 md:w-96 md:h-96 flex items-center justify-center">
                  {/* Outer Rotating Orbit Track with Orbital Satellite Beacon */}
                  <div className="absolute inset-0 rounded-full border border-dashed border-emerald-300/80 animate-spin-slow pointer-events-none" />
                  <div className="absolute inset-0 animate-spin-slow pointer-events-none">
                    <span className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 h-2.5 w-2.5 rounded-full bg-emerald-500 shadow-sm" />
                  </div>

                  {/* Middle Counter-Rotating Orbit Track with Secondary Beacon */}
                  <div className="absolute inset-8 sm:inset-10 rounded-full border border-dashed border-slate-300/80 animate-spin-reverse pointer-events-none" />
                  <div className="absolute inset-8 sm:inset-10 animate-spin-reverse pointer-events-none">
                    <span className="absolute bottom-0 right-1/4 h-2 w-2 rounded-full bg-teal-500 shadow-sm" />
                    <span className="absolute top-1/4 left-0 h-2 w-2 rounded-full bg-emerald-400 shadow-sm" />
                  </div>

                  {/* Tri-Axial Animated Spoke Guidelines with Real-Time Travelling Packets */}
                  <svg className="absolute inset-0 w-full h-full pointer-events-none z-0" viewBox="0 0 100 100">
                    {/* Spoke 1: North to Meta Suite */}
                    <line x1="50" y1="50" x2="50" y2="8" stroke="#a7f3d0" strokeWidth="0.9" strokeDasharray="2.5 2.5" />
                    {/* Spoke 2: South-East to Razorpay */}
                    <line x1="50" y1="50" x2="84" y2="76" stroke="#a7f3d0" strokeWidth="0.9" strokeDasharray="2.5 2.5" />
                    {/* Spoke 3: South-West to Webhooks */}
                    <line x1="50" y1="50" x2="16" y2="76" stroke="#a7f3d0" strokeWidth="0.9" strokeDasharray="2.5 2.5" />

                    {/* Outbound Animated Data Packets */}
                    <circle r="1.6" fill="#0081FB">
                      <animateMotion path="M 50 50 L 50 8" dur="2.2s" repeatCount="indefinite" />
                    </circle>
                    <circle r="1.6" fill="#3395FF">
                      <animateMotion path="M 50 50 L 84 76" dur="2.5s" repeatCount="indefinite" />
                    </circle>
                    <circle r="1.6" fill="#075e54">
                      <animateMotion path="M 50 50 L 16 76" dur="2.3s" repeatCount="indefinite" />
                    </circle>

                    {/* Inbound Return Confirmation Flow Packets */}
                    <circle r="1.3" fill="#10b981" opacity="0.85">
                      <animateMotion path="M 50 8 L 50 50" dur="2.2s" repeatCount="indefinite" begin="1.1s" />
                    </circle>
                    <circle r="1.3" fill="#10b981" opacity="0.85">
                      <animateMotion path="M 84 76 L 50 50" dur="2.5s" repeatCount="indefinite" begin="1.25s" />
                    </circle>
                    <circle r="1.3" fill="#10b981" opacity="0.85">
                      <animateMotion path="M 16 76 L 50 50" dur="2.3s" repeatCount="indefinite" begin="1.15s" />
                    </circle>
                  </svg>

                  {/* Center Node: Chatify Brand Hub with Ambient Radar Pings */}
                  <div className="relative z-20 flex items-center justify-center">
                    <div className="absolute -inset-2 rounded-3xl bg-emerald-400/30 animate-ping opacity-60 pointer-events-none [animation-duration:3s]" />
                    <div className="absolute -inset-4 rounded-3xl bg-emerald-100/50 animate-pulse pointer-events-none" />

                    <div className="relative z-20 h-20 w-20 sm:h-24 sm:w-24 rounded-3xl bg-white text-slate-900 flex flex-col items-center justify-center shadow-xl ring-8 ring-emerald-50/90 border border-emerald-200/90 transition-transform duration-300 hover:scale-105">
                      <img
                        src="/logo.png"
                        alt="Chatify Logo"
                        className="h-9 w-9 sm:h-10 sm:w-10 object-contain drop-shadow-xs"
                      />
                      <span className="text-[10px] sm:text-[11px] font-bold tracking-tight mt-1 text-slate-800 flex items-center gap-1">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        Chatify Hub
                      </span>
                    </div>
                  </div>

                  {/* Satellite 1: Meta Suite (Top - North) with Floating Animation & Live Status */}
                  <div className="absolute top-0 left-1/2 transform -translate-x-1/2 -translate-y-1/2 z-30 animate-float">
                    <div className="px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-2xl bg-white border border-slate-200/90 shadow-md hover:shadow-xl hover:border-emerald-300 hover:scale-105 transition-all duration-300 group cursor-pointer flex flex-col items-start gap-1">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-lg bg-blue-50 text-[#0081FB] flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-110 transition-transform">
                          <svg className="w-4 h-4 text-[#0081FB]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.082-8-12.356-8-5.096 0-5.096 8 0 8 5.274 0 7.26-8 12.356-8z" />
                          </svg>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">Meta Suite</span>
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          </div>
                          <span className="text-[10px] text-emerald-700 font-semibold">Active Sync • Cloud v21.0</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Satellite 2: Razorpay (Bottom-Right) with Delayed Floating Animation & Payment State */}
                  <div className="absolute bottom-1 right-0 sm:bottom-2 sm:right-2 transform translate-x-2 translate-y-2 z-30 animate-float-delay">
                    <div className="px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-2xl bg-white border border-slate-200/90 shadow-md hover:shadow-xl hover:border-emerald-300 hover:scale-105 transition-all duration-300 group cursor-pointer flex flex-col items-start gap-1">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-lg bg-sky-50 flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-110 transition-transform">
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none">
                            <path d="M22.436 0l-11.91 7.773-1.174 4.276 6.625-4.329L11.7 24h4.485l6.251-24z" fill="#0C2340" />
                            <path d="M1.564 0l6.742 14.81-2.909 2.052L0 8.016 1.564 0z" fill="#3395FF" />
                          </svg>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">Razorpay</span>
                            <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />
                          </div>
                          <span className="text-[10px] text-blue-700 font-semibold">Instant UPI Pay Links</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Satellite 3: Custom Webhooks & REST API (Bottom-Left) with Floating Animation & Latency */}
                  <div className="absolute bottom-1 left-0 sm:bottom-2 sm:left-2 transform -translate-x-2 translate-y-2 z-30 animate-float">
                    <div className="px-3.5 py-2 sm:px-4 sm:py-2.5 rounded-2xl bg-white border border-slate-200/90 shadow-md hover:shadow-xl hover:border-emerald-300 hover:scale-105 transition-all duration-300 group cursor-pointer flex flex-col items-start gap-1">
                      <div className="flex items-center gap-2">
                        <div className="h-7 w-7 rounded-lg bg-emerald-50 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs group-hover:scale-110 transition-transform">
                          <svg className="w-4 h-4 text-[#075e54]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="16 18 22 12 16 6" />
                            <polyline points="8 6 2 12 8 18" />
                          </svg>
                        </div>
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-bold text-slate-900">Webhooks / API</span>
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                          </div>
                          <span className="text-[10px] text-slate-500 font-semibold">200 OK • 0.08s</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Mini Orbit Node A: Shopify Sync */}
                  <div className="absolute top-1/4 -right-4 sm:-right-6 z-20 animate-float-delay hidden sm:block">
                    <div className="px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-emerald-200 shadow-xs flex items-center gap-1.5 text-[10px] font-semibold text-slate-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                      <span>Shopify Sync</span>
                    </div>
                  </div>

                  {/* Mini Orbit Node B: CRM Webhook */}
                  <div className="absolute top-1/4 -left-4 sm:-left-6 z-20 animate-float hidden sm:block">
                    <div className="px-2.5 py-1 rounded-full bg-white/95 backdrop-blur-xs border border-emerald-200 shadow-xs flex items-center gap-1.5 text-[10px] font-semibold text-slate-700">
                      <span className="h-1.5 w-1.5 rounded-full bg-teal-500 animate-pulse" />
                      <span>CRM Trigger</span>
                    </div>
                  </div>
                </div>

                {/* Telemetry Status Indicator with Live Pulse Wave */}
                <div className="mt-8 inline-flex items-center gap-2.5 px-4 sm:px-5 py-2.5 rounded-full bg-white border border-slate-200/90 shadow-xs text-xs font-semibold text-slate-700 hover:border-emerald-300 transition-colors">
                  <span className="h-2 w-2 rounded-full bg-emerald-500 relative flex">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                  </span>
                  <span>Official Meta Cloud API</span>
                  <span className="text-slate-300">•</span>
                  <span>Razorpay Verified</span>
                  <span className="text-slate-300">•</span>
                  <span className="text-emerald-700 font-bold">Instant Bidirectional Webhooks</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 5. "CLICK-TO-WHATSAPP META ADS" (CUSTOMER ACQUISITION)       */}
        {/* ============================================================ */}
        <section id="meta-ads" className="relative py-14 sm:py-20 lg:py-24 bg-slate-50/70 overflow-hidden">
          {/* Decorative Corner Waves & Glows (Matching Reference Style) */}
          <div className="absolute top-0 right-0 w-48 h-48 sm:w-64 sm:h-64 bg-purple-200/50 rounded-bl-full pointer-events-none select-none blur-xl -z-0" aria-hidden="true" />
          <div className="absolute bottom-0 left-0 w-48 h-48 sm:w-64 sm:h-64 bg-purple-200/50 rounded-tr-full pointer-events-none select-none blur-xl -z-0" aria-hidden="true" />

          {/* Subtle Ambient Background Motion Layer */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <div className="absolute top-1/4 -right-24 w-96 h-96 bg-blue-100/40 rounded-full blur-3xl opacity-60 animate-pulse" />
            <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-indigo-100/40 rounded-full blur-3xl opacity-50 animate-float" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
              {/* Left Column: Heading, 4 Value Points with Proper Colorful Icons & CTA */}
              <div className="lg:col-span-6 space-y-6 text-left">
                {/* Official Meta Cloud Partner Badge */}
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200 text-[#0064e0] text-xs font-bold shadow-2xs">
                  <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                    <path d="M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z" />
                  </svg>
                  <span>Official Meta Ads & WhatsApp Partner</span>
                </div>

                {/* Header with Sunburst Accent */}
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xl sm:text-2xl font-bold text-slate-800">
                      Grow Your Business with
                    </span>
                    {/* Cute hand-drawn sunburst rays accent */}
                    <svg className="w-6 h-6 text-purple-600 animate-pulse shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                      <line x1="12" y1="2" x2="12" y2="6" />
                      <line x1="4.93" y1="4.93" x2="7.76" y2="7.76" />
                      <line x1="19.07" y1="4.93" x2="16.24" y2="7.76" />
                    </svg>
                  </div>
                  
                  {/* Huge Meta Ads Title in Meta Brand Blue & Indigo */}
                  <h2 className="text-5xl sm:text-6xl lg:text-7xl font-black tracking-tight leading-none mt-1">
                    <span className="text-[#0064e0]">Meta</span>{" "}
                    <span className="text-[#5856d6]">Ads</span>
                  </h2>

                  <p className="mt-3 text-base sm:text-lg text-slate-700 font-medium">
                    Reach the right people. Get{" "}
                    <span className="text-slate-900 font-black relative inline-block">
                      real results.
                      <svg className="absolute -bottom-1 left-0 w-full h-2 text-purple-400 pointer-events-none" viewBox="0 0 100 10" preserveAspectRatio="none" fill="currentColor">
                        <path d="M0 6 Q 50 1, 100 5 L 100 9 Q 50 4, 0 8 Z" />
                      </svg>
                    </span>
                  </p>
                </div>

                {/* 4 Feature Items with Proper Colorful Round Icons (Matching Image) */}
                <div className="space-y-4 pt-1">
                  {/* 1. Targeted Audience - Pastel Blue/Indigo Round Icon */}
                  <div className="flex items-start gap-3.5 group p-2.5 rounded-2xl hover:bg-white/80 transition-all duration-300">
                    <div className="h-12 w-12 rounded-full bg-[#e8edff] text-[#3b5998] flex items-center justify-center shrink-0 shadow-2xs border border-indigo-100 group-hover:scale-110 transition-transform">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        Targeted Audience
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-0.5">
                        Reach the people who actually need your services.
                      </p>
                    </div>
                  </div>

                  {/* 2. More Traffic - Pastel Cyan/Sky Round Icon */}
                  <div className="flex items-start gap-3.5 group p-2.5 rounded-2xl hover:bg-white/80 transition-all duration-300">
                    <div className="h-12 w-12 rounded-full bg-[#e0f2fe] text-[#0284c7] flex items-center justify-center shrink-0 shadow-2xs border border-sky-100 group-hover:scale-110 transition-transform">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M18 20V10" />
                        <path d="M12 20V4" />
                        <path d="M6 20v-6" />
                        <path d="m14 8 4-4 4 4" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        More Traffic
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-0.5">
                        Bring the right visitors to your website or page.
                      </p>
                    </div>
                  </div>

                  {/* 3. Better Engagement - Pastel Lavender/Purple Round Icon */}
                  <div className="flex items-start gap-3.5 group p-2.5 rounded-2xl hover:bg-white/80 transition-all duration-300">
                    <div className="h-12 w-12 rounded-full bg-[#f3e8ff] text-[#7c3aed] flex items-center justify-center shrink-0 shadow-2xs border border-purple-100 group-hover:scale-110 transition-transform">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="m3 11 18-5v12L3 14v-3z" />
                        <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        Better Engagement
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-0.5">
                        Get more likes, comments and loyal customers.
                      </p>
                    </div>
                  </div>

                  {/* 4. Higher Conversions - Pastel Magenta/Pink Round Icon */}
                  <div className="flex items-start gap-3.5 group p-2.5 rounded-2xl hover:bg-white/80 transition-all duration-300">
                    <div className="h-12 w-12 rounded-full bg-[#fae8ff] text-[#c026d3] flex items-center justify-center shrink-0 shadow-2xs border border-fuchsia-100 group-hover:scale-110 transition-transform">
                      <svg className="w-5 h-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <circle cx="12" cy="12" r="6" />
                        <circle cx="12" cy="12" r="2" />
                      </svg>
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-slate-900 leading-snug">
                        Higher Conversions
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-0.5">
                        Turn clicks into real business growth.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Pill CTA Button & Tagline (Matching Reference Image) */}
                <div className="pt-2 space-y-2">
                  <Link
                    href={user ? dashboardHref : "/register"}
                    className="inline-flex items-center justify-center gap-3 px-8 py-3.5 rounded-full bg-[#0a192f] hover:bg-[#12233f] text-white font-bold text-sm sm:text-base shadow-lg transition-all hover:scale-105 active:scale-[0.98] cursor-pointer group"
                  >
                    <span>Try Now</span>
                    <span className="text-lg group-hover:translate-x-1.5 transition-transform">➔</span>
                  </Link>
                  <p className="text-[11px] font-bold text-slate-400 tracking-wider uppercase">
                    LET&apos;S TURN YOUR ADS INTO BUSINESS GROWTH.
                  </p>
                </div>
              </div>

              {/* Right Column: 3D Phone Mockup with High-Converting Meta CTWA Preview */}
              <div className="lg:col-span-6 relative flex items-center justify-center py-8 lg:py-6">
                {/* Ambient Soft Glow Accent */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-72 h-72 sm:w-80 sm:h-80 bg-blue-100/60 rounded-full blur-3xl pointer-events-none -z-0" />

                {/* Curved Arrow Vector (pointing towards phone) */}
                <div className="absolute -left-3 sm:left-2 top-1/4 -translate-y-1/2 z-20 pointer-events-none select-none hidden sm:block">
                  <svg className="w-16 h-16 sm:w-20 sm:h-20 text-[#0064e0] animate-pulse drop-shadow-md" viewBox="0 0 80 80" fill="none">
                    <path d="M10 65 C 10 32, 38 18, 62 26" stroke="currentColor" strokeWidth="5.5" strokeLinecap="round" />
                    <polygon points="56,16 74,27 60,38" fill="currentColor" />
                  </svg>
                </div>

                {/* Floating 3D Facebook Icon Tile (Top Left) */}
                <div className="absolute -top-3 sm:-top-5 left-4 sm:left-8 z-20 h-14 w-14 sm:h-16 sm:w-16 rounded-2xl sm:rounded-3xl bg-[#1877f2] text-white flex items-center justify-center shadow-2xl shadow-blue-500/40 border border-blue-400/40 -rotate-6 hover:rotate-0 hover:scale-110 transition-all duration-300 animate-float cursor-pointer">
                  <svg className="w-8 h-8 sm:w-9 sm:h-9 fill-current" viewBox="0 0 24 24">
                    <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
                  </svg>
                </div>

                {/* Floating 3D Instagram Icon Tile (Top Right) */}
                <div className="absolute -top-2 sm:-top-4 right-4 sm:right-8 z-20 h-14 w-14 sm:h-16 sm:w-16 rounded-2xl sm:rounded-3xl bg-[#e1306c] text-white flex items-center justify-center shadow-2xl shadow-rose-500/40 border border-rose-300/40 rotate-12 hover:rotate-0 hover:scale-110 transition-all duration-300 animate-float-delay cursor-pointer">
                  <svg className="w-8 h-8 sm:w-9 sm:h-9 fill-current" viewBox="0 0 24 24">
                    <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                  </svg>
                </div>

                {/* Floating "More Sales" Blue Bubble Tag with Speech Tail (Right Center) */}
                <div className="absolute -right-3 sm:-right-1 top-1/2 -translate-y-8 z-30 px-4 py-3 rounded-2xl bg-[#0064e0] text-white shadow-2xl shadow-blue-600/40 flex items-center gap-2.5 animate-bounce cursor-pointer hover:scale-105 transition-transform">
                  {/* Pointer Tail towards phone */}
                  <div className="absolute -left-2 top-1/2 -translate-y-1/2 w-0 h-0 border-t-8 border-t-transparent border-b-8 border-b-transparent border-r-8 border-r-[#0064e0]" />
                  <div className="h-8 w-8 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <svg className="w-4 h-4 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
                      <polyline points="17 6 23 6 23 12" />
                    </svg>
                  </div>
                  <div className="text-left">
                    <div className="text-sm font-black tracking-tight leading-none">More Sales</div>
                    <div className="text-[10px] text-blue-100 font-bold mt-0.5">+4.8x ROAS</div>
                  </div>
                </div>

                {/* The Smartphone Device Shell */}
                <div className="w-full max-w-[285px] sm:max-w-[320px] rounded-[2.75rem] bg-slate-950 p-3 sm:p-3.5 shadow-2xl border-4 border-slate-800 ring-1 ring-slate-700/60 relative z-10 hover:scale-[1.01] transition-transform duration-300">
                  {/* Speaker Notch / Dynamic Island */}
                  <div className="absolute top-4 left-1/2 -translate-x-1/2 w-24 h-4.5 bg-slate-900 rounded-full z-20 flex items-center justify-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-slate-800 border border-slate-700" />
                    <div className="w-8 h-1 bg-slate-700 rounded-full" />
                  </div>

                  {/* Inner Screen */}
                  <div className="rounded-[2.25rem] bg-white overflow-hidden border border-slate-200 text-left">
                    {/* Screen Header: Meta Ads Bar */}
                    <div className="pt-6 pb-2.5 px-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <svg className="w-6 h-6 text-[#0064e0] fill-current shrink-0" viewBox="0 0 24 24">
                          <path d="M6.915 4.03c-1.968 0-3.683 1.28-4.871 3.113C.704 9.208 0 11.883 0 14.449c0 .706.07 1.369.21 1.973a6.624 6.624 0 0 0 .265.86 5.297 5.297 0 0 0 .371.761c.696 1.159 1.818 1.927 3.593 1.927 1.497 0 2.633-.671 3.965-2.444.76-1.012 1.144-1.626 2.663-4.32l.756-1.339.186-.325c.061.1.121.196.183.3l2.152 3.595c.724 1.21 1.665 2.556 2.47 3.314 1.046.987 1.992 1.22 3.06 1.22 1.075 0 1.876-.355 2.455-.843a3.743 3.743 0 0 0 .81-.973c.542-.939.861-2.127.861-3.745 0-2.72-.681-5.357-2.084-7.45-1.282-1.912-2.957-2.93-4.716-2.93-1.047 0-2.088.467-3.053 1.308-.652.57-1.257 1.29-1.82 2.05-.69-.875-1.335-1.547-1.958-2.056-1.182-.966-2.315-1.303-3.454-1.303zm10.16 2.053c1.147 0 2.188.758 2.992 1.999 1.132 1.748 1.647 4.195 1.647 6.4 0 1.548-.368 2.9-1.839 2.9-.58 0-1.027-.23-1.664-1.004-.496-.601-1.343-1.878-2.832-4.358l-.617-1.028a44.908 44.908 0 0 0-1.255-1.98c.07-.109.141-.224.211-.327 1.12-1.667 2.118-2.602 3.358-2.602zm-10.201.553c1.265 0 2.058.791 2.675 1.446.307.327.737.871 1.234 1.579l-1.02 1.566c-.757 1.163-1.882 3.017-2.837 4.338-1.191 1.649-1.81 1.817-2.486 1.817-.524 0-1.038-.237-1.383-.794-.263-.426-.464-1.13-.464-2.046 0-2.221.63-4.535 1.66-6.088.454-.687.964-1.226 1.533-1.533a2.264 2.264 0 0 1 1.088-.285z" />
                        </svg>
                        <span className="font-black text-base tracking-tight text-slate-900">Meta Ads</span>
                      </div>
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                        Live CTWA
                      </span>
                    </div>

                    {/* Sponsored Ad Post Body */}
                    <div className="p-3 space-y-2.5">
                      {/* Brand Profile Row */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-full bg-[#075e54] text-white flex items-center justify-center font-bold text-xs ring-2 ring-emerald-300">
                            C
                          </div>
                          <div>
                            <div className="flex items-center gap-1 leading-none">
                              <span className="text-xs font-black text-slate-900">chatify.official</span>
                              <span className="text-[10px] text-[#0064e0] font-black">✓</span>
                            </div>
                            <span className="text-[9px] text-slate-400 font-medium">Sponsored • Meta Verified</span>
                          </div>
                        </div>
                        <div className="text-slate-400 text-xs font-bold tracking-widest">•••</div>
                      </div>

                      {/* High-Converting Ad Creative Graphic */}
                      <div className="rounded-xl bg-slate-900 text-white p-3 border border-slate-800 space-y-2 relative overflow-hidden">
                        <div className="flex items-center justify-between">
                          <span className="inline-block px-2 py-0.5 rounded-md bg-[#0064e0] text-[9px] font-black tracking-wider uppercase">
                            Click-to-WhatsApp
                          </span>
                          <span className="text-[9px] font-bold text-emerald-400">+340% Conversions</span>
                        </div>
                        <div className="text-xs font-black leading-snug tracking-tight">
                          Turn Social Ad Traffic directly into WhatsApp Sales
                        </div>
                        <div className="grid grid-cols-2 gap-1.5 pt-1 text-[9px]">
                          <div className="bg-slate-800/80 rounded-md p-1.5 border border-slate-700 text-center">
                            <span className="text-slate-400 block text-[8px] font-medium">Cost Per Lead</span>
                            <span className="text-emerald-400 font-bold">₹12.40 (-58%)</span>
                          </div>
                          <div className="bg-slate-800/80 rounded-md p-1.5 border border-slate-700 text-center">
                            <span className="text-slate-400 block text-[8px] font-medium">First Response</span>
                            <span className="text-blue-300 font-bold">&lt; 0.4s Instant</span>
                          </div>
                        </div>
                      </div>

                      {/* Official Meta CTWA Green Action Button */}
                      <div className="space-y-1">
                        <div className="w-full py-2 px-3 rounded-xl bg-[#25d366] hover:bg-[#20bd5a] text-white font-black text-xs flex items-center justify-between shadow-sm cursor-pointer transition-colors">
                          <div className="flex items-center gap-1.5">
                            <svg className="w-4 h-4 fill-current shrink-0" viewBox="0 0 24 24">
                              <path d="M.057 24l1.687-6.163c-1.041-1.804-1.588-3.849-1.587-5.946.003-6.556 5.338-11.891 11.893-11.891 3.181.001 6.167 1.24 8.413 3.488 2.245 2.248 3.481 5.236 3.48 8.414-.003 6.557-5.338 11.892-11.893 11.892-1.99-.001-3.951-.5-5.688-1.448l-6.305 1.654zm6.597-3.807c1.676.995 3.276 1.591 5.392 1.592 5.448 0 9.886-4.434 9.889-9.885.002-5.462-4.415-9.89-9.881-9.892-5.452 0-9.887 4.434-9.889 9.884-.001 2.225.651 3.891 1.746 5.634l-.999 3.648 3.742-.981z" />
                            </svg>
                            <span>Send WhatsApp Message</span>
                          </div>
                          <span className="text-sm">➔</span>
                        </div>
                        <div className="text-[9px] text-center text-slate-400 font-medium">
                          chatify.official • Typically replies in seconds
                        </div>
                      </div>

                      {/* Live WhatsApp Inbound Conversation Preview */}
                      <div className="p-2 rounded-xl bg-slate-50 border border-slate-200/90 space-y-2">
                        <div className="flex items-center justify-between text-[9px] text-slate-500 font-bold border-b border-slate-200/60 pb-1">
                          <span className="flex items-center gap-1 text-[#075e54]">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                            Instant Inbound Chat
                          </span>
                          <span className="text-slate-400">9:41 AM</span>
                        </div>

                        {/* Customer Message (Right-aligned) */}
                        <div className="flex justify-end">
                          <div className="max-w-[85%] rounded-lg rounded-tr-none bg-[#dcf8c6] text-slate-900 p-1.5 text-[10px] leading-snug border border-emerald-200/60 shadow-2xs">
                            <p>Hi Chatify! Saw your Meta ad. Can I get a free demo?</p>
                            <span className="text-[8px] text-slate-500 float-right mt-0.5 ml-2 font-medium">9:41 AM ✓✓</span>
                          </div>
                        </div>

                        {/* Automated Bot Response (Left-aligned) */}
                        <div className="flex justify-start">
                          <div className="max-w-[88%] rounded-lg rounded-tl-none bg-white text-slate-800 p-1.5 text-[10px] leading-snug border border-slate-200 shadow-2xs space-y-1.5">
                            <p>Hi Sarah! 👋 Thanks for reaching out via Meta Ads! Your demo &amp; trial are ready:</p>
                            <div className="flex flex-wrap gap-1 pt-0.5">
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 font-bold text-[8px] border border-emerald-200">
                                ⚡ Start Free Trial
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 font-bold text-[8px] border border-blue-200">
                                📅 Book Demo
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Social Reaction Bar with Counts */}
                      <div className="pt-0.5 border-t border-slate-100 flex items-center justify-between text-[9px] text-slate-500 px-1">
                        <span className="font-bold text-blue-600">👍 ❤️ 3.8k</span>
                        <span>188 Comments • 45 Shares</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Floating "Facebook Ads ✓ / Instagram Ads ✓" Card (Bottom Left - Matching Reference) */}
                <div className="absolute -left-3 sm:-left-1 -bottom-6 sm:-bottom-8 z-25 p-3 sm:p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xl space-y-1.5 animate-float hover:scale-105 transition-all duration-300 cursor-pointer text-left">
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800">
                    <span className="h-5 w-5 rounded-full bg-[#1877f2] text-white flex items-center justify-center text-xs font-black shadow-xs shrink-0">
                      ✓
                    </span>
                    <span>Facebook Ads</span>
                  </div>
                  <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-slate-800">
                    <span className="h-5 w-5 rounded-full bg-[#1877f2] text-white flex items-center justify-center text-xs font-black shadow-xs shrink-0">
                      ✓
                    </span>
                    <span>Instagram Ads</span>
                  </div>
                </div>

                {/* Bottom Right: Executive Campaign Goals Card (Matching Reference "More Reach / Leads / Growth") */}
                <div className="absolute -right-3 sm:-right-1 -bottom-7 sm:-bottom-9 z-20">
                  <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-slate-200/90 shadow-2xl rotate-2 hover:rotate-0 transition-all duration-300 cursor-pointer text-left">
                    <div className="flex items-center justify-between gap-3 pb-1.5 border-b border-slate-100">
                      <span className="text-[10px] font-black tracking-wider uppercase text-slate-400">Campaign Impact</span>
                      <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded-md border border-emerald-200">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                        Active
                      </span>
                    </div>
                    <div className="text-xs sm:text-sm font-bold text-slate-800 space-y-1 pt-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full bg-blue-50 text-[#0064e0] flex items-center justify-center text-[10px] font-black border border-blue-200 shrink-0">✓</span>
                        <span>More Reach</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full bg-purple-50 text-purple-600 flex items-center justify-center text-[10px] font-black border border-purple-200 shrink-0">✓</span>
                        <span>More Leads</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="w-4 h-4 rounded-full bg-emerald-50 text-[#075e54] flex items-center justify-center text-[10px] font-black border border-emerald-200 shrink-0">✓</span>
                        <span>More Growth</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 6. "CONVERSATIONAL COMMERCE & FLOWS" (INTERACTIVE EXPERIENCE)*/}
        {/* ============================================================ */}
        <section id="flows" className="relative py-12 sm:py-16 bg-white overflow-hidden">
          {/* Subtle Ambient Animated Vector Art */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <div className="absolute top-1/4 -left-20 w-80 h-80 bg-emerald-100/60 rounded-full blur-3xl opacity-50 animate-float" />
            <div className="absolute bottom-10 right-10 w-96 h-96 bg-teal-100/40 rounded-full blur-3xl opacity-50 animate-float-delay" />
            
            {/* Geometric Concentric Radar Accent */}
            <div className="absolute top-10 right-1/4 opacity-40 hidden xl:block animate-spin-very-slow">
              <svg width="220" height="220" viewBox="0 0 220 220" fill="none">
                <circle cx="110" cy="110" r="100" stroke="#cbd5e1" strokeWidth="1" strokeDasharray="4 6" />
                <circle cx="110" cy="110" r="70" stroke="#059669" strokeWidth="1.2" strokeDasharray="2 4" />
                <circle cx="110" cy="110" r="40" stroke="#94a3b8" strokeWidth="1" />
              </svg>
            </div>
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Section Header - Badge Removed per design rules */}
            <div className="text-center max-w-3xl mx-auto mb-10 sm:mb-14">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.12]">
                Interactive WhatsApp Flows &amp; In-Chat Commerce
              </h2>
              <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed">
                Convert inbound inquiries into revenue without redirecting users to external websites. Launch native in-chat booking forms, product catalogs, and 1-click instant checkouts.
              </p>
            </div>

            {/* Two-Column Grid: 4 Core Interactive Pillars on Left (7 cols), Realistic Phone Simulator on Right (5 cols) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
              {/* Left Column: 4 Feature Grid Cards with High-Level SaaS Hierarchy */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-6">
                {/* 1. Native WhatsApp Flows */}
                <div className="group p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/90 shadow-2xs hover:bg-white hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between">
                  <div>
                    <div className="h-11 w-11 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center mb-4 shadow-2xs">
                      <svg className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="3" width="18" height="18" rx="2" />
                        <path d="m9 12 2 2 4-4" />
                        <path d="M7 7h.01" />
                        <path d="M12 7h5" />
                      </svg>
                    </div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-slate-900">
                        Native In-Chat Flows
                      </h3>
                      <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                        3.2x Completion
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Collect lead requirements, book client consultations, and process survey responses inside WhatsApp without slow browser popups.
                    </p>
                  </div>
                </div>

                {/* 2. 1-Tap Quick Replies */}
                <div className="group p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/90 shadow-2xs hover:bg-white hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between">
                  <div>
                    <div className="h-11 w-11 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center mb-4 shadow-2xs">
                      <svg className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M12 8v8" />
                        <path d="m8 12 4 4 4-4" />
                      </svg>
                    </div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-slate-900">
                        Quick-Reply Buttons
                      </h3>
                      <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                        68% CTR
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Eliminate typing friction with structured list menus and action buttons that guide customer inquiries into pre-qualified sales paths.
                    </p>
                  </div>
                </div>

                {/* 3. Conversational Catalogs & Cart */}
                <div className="group p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/90 shadow-2xs hover:bg-white hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between">
                  <div>
                    <div className="h-11 w-11 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center mb-4 shadow-2xs">
                      <svg className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
                        <path d="M3 6h18" />
                        <path d="M16 10a4 4 0 0 1-8 0" />
                      </svg>
                    </div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-slate-900">
                        Catalog &amp; Cart Sync
                      </h3>
                      <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                        Zero Friction
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Display rich product cards with real-time pricing. Allow customers to browse inventory and build active shopping carts in chat.
                    </p>
                  </div>
                </div>

                {/* 4. Automated Follow-Ups & Retargeting */}
                <div className="group p-5 sm:p-6 rounded-2xl bg-slate-50/70 border border-slate-200/90 shadow-2xs hover:bg-white hover:shadow-lg hover:border-emerald-300 hover:-translate-y-1 transition-all duration-300 cursor-pointer flex flex-col justify-between">
                  <div>
                    <div className="h-11 w-11 rounded-xl bg-emerald-50 text-[#075e54] group-hover:bg-[#075e54] group-hover:text-white transition-all duration-300 flex items-center justify-center mb-4 shadow-2xs">
                      <svg className="w-5 h-5 transition-transform duration-300 group-hover:scale-110" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M21.5 2v6h-6" />
                        <path d="M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
                      </svg>
                    </div>
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <h3 className="text-base font-bold text-slate-900">
                        Automated Retargeting
                      </h3>
                      <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 shrink-0">
                        42% Recovery
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                      Automatically trigger personalized WhatsApp recovery prompts when an inquiry goes cold or a checkout link expires.
                    </p>
                  </div>
                </div>
              </div>

              {/* Right Column: High-Fidelity Animated Phone Simulator (5 cols) */}
              <div className="lg:col-span-5 relative flex flex-col items-center justify-center">
                {/* Ambient Glow Backdrop for Phone */}
                <div className="absolute w-72 h-72 bg-emerald-200/40 rounded-full blur-3xl -z-10 pointer-events-none" />

                {/* Smartphone Device Shell */}
                <div className="w-full max-w-[320px] sm:max-w-[340px] md:max-w-[350px] rounded-[2.5rem] bg-slate-900 p-3 shadow-2xl border-4 border-slate-800 ring-1 ring-slate-700/50 relative">
                  {/* Speaker & Dynamic Notch */}
                  <div className="h-4 w-28 bg-slate-800 rounded-full mx-auto mb-2 flex items-center justify-center gap-1.5">
                    <div className="h-1.5 w-1.5 rounded-full bg-slate-700" />
                    <div className="h-1 w-8 rounded-full bg-slate-700" />
                  </div>

                  {/* WhatsApp Screen Display */}
                  <div className="rounded-[2rem] bg-[#efeae2] overflow-hidden border border-slate-300/40 flex flex-col text-left">
                    {/* WhatsApp Top Navigation Bar */}
                    <div className="bg-[#075e54] text-white px-3.5 py-2.5 flex items-center justify-between shadow-xs">
                      <div className="flex items-center gap-2">
                        <svg className="w-4 h-4 text-emerald-100" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
                        </svg>
                        <div className="relative">
                          <img
                            src="/logo.png"
                            alt="Chatify Avatar"
                            className="h-8 w-8 rounded-full bg-white p-0.5 object-contain"
                          />
                          <span className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-1 ring-[#075e54]" />
                        </div>
                        <div>
                          <div className="flex items-center gap-1">
                            <span className="text-xs font-bold leading-tight">Chatify Store</span>
                            <svg className="w-3 h-3 text-emerald-300" viewBox="0 0 20 20" fill="currentColor">
                              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                            </svg>
                          </div>
                          <div className="text-[10px] text-emerald-100 leading-none">Official Business • Online</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 text-emerald-100">
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                        </svg>
                        <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                          <circle cx="12" cy="5" r="1.5" />
                          <circle cx="12" cy="12" r="1.5" />
                          <circle cx="12" cy="19" r="1.5" />
                        </svg>
                      </div>
                    </div>

                    {/* Chat Conversation Scroll Area */}
                    <div className="p-3 space-y-2.5 text-xs">
                      {/* Date Indicator */}
                      <div className="text-center">
                        <span className="px-2.5 py-0.5 rounded-md bg-white/80 text-slate-500 text-[10px] font-medium shadow-2xs">
                          Today
                        </span>
                      </div>

                      {/* 1. Customer Inbound Message */}
                      <div className="flex justify-end">
                        <div className="max-w-[85%] bg-[#d9fdd3] text-slate-800 p-2.5 rounded-2xl rounded-tr-xs shadow-2xs">
                          <p className="leading-snug">Hi! I want to explore your WhatsApp automation plans.</p>
                          <div className="flex items-center justify-end gap-1 text-[9px] text-slate-400 mt-1">
                            <span>10:41 AM</span>
                            <span className="text-[#53bdeb] font-bold">✓✓</span>
                          </div>
                        </div>
                      </div>

                      {/* 2. Interactive Bot Reply with Quick Actions */}
                      <div className="flex justify-start">
                        <div className="max-w-[90%] bg-white text-slate-800 p-2.5 rounded-2xl rounded-tl-xs shadow-2xs space-y-2">
                          <p className="leading-snug">Welcome to Chatify! 🚀 Select a package to customize your account:</p>
                          
                          {/* Quick Reply Action Buttons */}
                          <div className="space-y-1.5 pt-1">
                            <div className="w-full py-1.5 px-3 rounded-lg bg-emerald-50 border border-emerald-200 text-[#075e54] text-xs font-semibold flex items-center justify-between">
                              <span>Growth Suite (₹2,499/mo)</span>
                              <span>→</span>
                            </div>
                            <div className="w-full py-1.5 px-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold flex items-center justify-between">
                              <span>Scale Enterprise (₹5,999/mo)</span>
                              <span>→</span>
                            </div>
                          </div>
                          
                          <div className="text-right text-[9px] text-slate-400">10:41 AM</div>
                        </div>
                      </div>

                      {/* 3. In-Chat WhatsApp Flow Form Card */}
                      <div className="flex justify-start">
                        <div className="w-full bg-white rounded-2xl rounded-tl-xs border border-emerald-200/90 p-3 shadow-2xs space-y-2">
                          <div className="flex items-center justify-between border-b border-slate-100 pb-1.5">
                            <div className="flex items-center gap-1.5">
                              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                              <span className="text-[11px] font-bold text-slate-900">WhatsApp Flow Form</span>
                            </div>
                            <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-1.5 py-0.5 rounded">
                              Verified
                            </span>
                          </div>
                          
                          <div className="bg-slate-50 p-2 rounded-lg text-[11px] space-y-1 text-slate-600">
                            <div className="flex justify-between">
                              <span>Plan Selected:</span>
                              <span className="font-bold text-slate-900">Growth Suite</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Team Seats:</span>
                              <span className="font-bold text-slate-900">5 Support Agents</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Monthly Total:</span>
                              <span className="font-bold text-emerald-700">₹2,499.00</span>
                            </div>
                          </div>

                          {/* Instant CTA Button */}
                          <div className="pt-0.5">
                            <div className="w-full py-2.5 rounded-xl bg-[#075e54] text-white text-xs font-bold flex items-center justify-center gap-2 shadow-xs cursor-pointer hover:bg-[#064e46] transition-colors">
                              <svg className="w-3.5 h-3.5 text-emerald-200" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
                                <rect x="2" y="5" width="20" height="14" rx="2" />
                                <line x1="2" y1="10" x2="22" y2="10" />
                              </svg>
                              <span>Complete Checkout &amp; Pay →</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between text-[9px] text-slate-400 pt-0.5">
                            <span>Instant Activation</span>
                            <span>10:42 AM</span>
                          </div>
                        </div>
                      </div>

                      {/* 4. Live Typing Indicator Animation */}
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/90 w-fit shadow-2xs">
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:0ms]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:150ms]" />
                        <span className="h-1.5 w-1.5 rounded-full bg-slate-400 animate-bounce [animation-delay:300ms]" />
                        <span className="text-[10px] text-slate-400 font-medium ml-1">Chatify is typing...</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 7. "WHAT OUR CUSTOMERS SAY" (CUSTOMER TESTIMONIALS)          */}
        {/* ============================================================ */}
        <section id="testimonials" className="relative py-14 sm:py-20 lg:py-24 bg-slate-50/70 overflow-hidden">
          {/* Subtle Ambient Background Motion */}
          <div className="absolute inset-0 pointer-events-none select-none overflow-hidden" aria-hidden="true">
            <div className="absolute top-1/3 -right-24 w-80 h-80 bg-emerald-50/70 rounded-full blur-3xl opacity-60 animate-float" />
            <div className="absolute -bottom-20 -left-20 w-80 h-80 bg-teal-50/50 rounded-full blur-3xl opacity-50 animate-float-delay" />
          </div>

          <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Section Header (Matching Reference Image) */}
            <div className="text-center max-w-3xl mx-auto mb-14 sm:mb-16">
              <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.15]">
                What Our Customers Say?
              </h2>
            </div>

            {/* Testimonials 3-Card Layout (Matching Reference Image Without Photo Avatars) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-10 items-center max-w-5xl mx-auto">
              {/* Card 1: Solomun (Kapgel Kebap) */}
              <div className="relative group max-w-sm mx-auto w-full">
                {/* Green Accent Backdrop Shape */}
                <div
                  className="absolute -top-3 -left-3.5 -bottom-1 -right-1 bg-[#00a884] rounded-[2.5rem] rounded-bl-[1.25rem] -rotate-2 -z-10 transition-transform duration-300 group-hover:-rotate-3 group-hover:-translate-x-1 shadow-xs"
                  aria-hidden="true"
                />

                {/* White Foreground Card (Slanted Asymmetrical Shape) */}
                <div className="relative bg-white rounded-[2.5rem] rounded-bl-[1rem] p-7 sm:p-8 shadow-xl border border-slate-100 flex flex-col items-center text-center transition-transform duration-300 group-hover:-translate-y-1">
                  {/* Customer Name */}
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                    Solomun
                  </h3>

                  {/* Company / Business */}
                  <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
                    Kapgel Kebap
                  </p>

                  {/* Green Quotation Mark */}
                  <div className="text-[#00a884] text-3xl font-serif font-black leading-none my-2.5 select-none" aria-hidden="true">
                    ”
                  </div>

                  {/* Testimonial Quote */}
                  <p className="text-xs sm:text-sm text-slate-600 italic font-normal leading-relaxed text-center px-1">
                    &quot;Chatify&apos;s automated WhatsApp ordering and quick replies increased our daily delivery orders by 3x. Customers love ordering straight through WhatsApp without friction.&quot;
                  </p>
                </div>
              </div>

              {/* Card 2: Anissa Mat (Hood Snacks) - Featured Elevated Middle Card */}
              <div className="relative group max-w-sm mx-auto w-full md:-translate-y-3 z-10">
                {/* Green Accent Backdrop Shape */}
                <div
                  className="absolute -top-3.5 -right-3.5 -bottom-1 -left-1 bg-[#00a884] rounded-[2.75rem] rounded-bl-[1.5rem] rotate-2 -z-10 transition-transform duration-300 group-hover:rotate-3 group-hover:translate-x-1 shadow-xs"
                  aria-hidden="true"
                />

                {/* White Foreground Card (Elevated & Taller) */}
                <div className="relative bg-white rounded-[2.75rem] rounded-bl-[1.25rem] p-8 sm:p-10 shadow-2xl border border-slate-100 flex flex-col items-center text-center transition-transform duration-300 group-hover:-translate-y-1">
                  {/* Customer Name */}
                  <h3 className="text-xl font-bold text-slate-900 tracking-tight">
                    Anissa Mat
                  </h3>

                  {/* Company / Business */}
                  <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
                    Hood Snacks
                  </p>

                  {/* Green Quotation Mark */}
                  <div className="text-[#00a884] text-3xl font-serif font-black leading-none my-2.5 select-none" aria-hidden="true">
                    ”
                  </div>

                  {/* Testimonial Quote */}
                  <p className="text-xs sm:text-sm text-slate-600 italic font-normal leading-relaxed text-center px-2">
                    &quot;Switching to Chatify&apos;s broadcast flows and instant WhatsApp auto-replies doubled our repeat customer rate. It feels personal, instantaneous, and frictionless for all our buyers.&quot;
                  </p>
                </div>
              </div>

              {/* Card 3: Albert Hoffman (Mamba Burger) */}
              <div className="relative group max-w-sm mx-auto w-full">
                {/* Green Accent Backdrop Shape */}
                <div
                  className="absolute -bottom-3.5 -right-3.5 -top-1 -left-2 bg-[#00a884] rounded-[2.5rem] rounded-br-[1.25rem] -rotate-2 -z-10 transition-transform duration-300 group-hover:-rotate-3 group-hover:translate-x-1 shadow-xs"
                  aria-hidden="true"
                />

                {/* White Foreground Card (Slanted Asymmetrical Shape) */}
                <div className="relative bg-white rounded-[2.5rem] rounded-br-[1rem] p-7 sm:p-8 shadow-xl border border-slate-100 flex flex-col items-center text-center transition-transform duration-300 group-hover:-translate-y-1">
                  {/* Customer Name */}
                  <h3 className="text-lg font-bold text-slate-900 tracking-tight">
                    Albert Hoffman
                  </h3>

                  {/* Company / Business */}
                  <p className="text-xs sm:text-sm text-slate-400 font-medium mt-0.5">
                    Mamba Burger
                  </p>

                  {/* Green Quotation Mark */}
                  <div className="text-[#00a884] text-3xl font-serif font-black leading-none my-2.5 select-none" aria-hidden="true">
                    ”
                  </div>

                  {/* Testimonial Quote */}
                  <p className="text-xs sm:text-sm text-slate-600 italic font-normal leading-relaxed text-center px-1">
                    &quot;Click-to-WhatsApp Meta ads converted 4.2x higher than traditional web pages. We cut our lead acquisition cost in half while doubling daily restaurant order volume.&quot;
                  </p>
                </div>
              </div>
            </div>

            {/* Pagination Dots (Matching Reference Image) */}
            <div className="flex items-center justify-center gap-2.5 mt-12 sm:mt-14" aria-hidden="true">
              <span className="w-3.5 h-3.5 rounded-full border-2 border-[#00a884] bg-white cursor-pointer hover:bg-[#00a884] transition-colors" />
              <span className="w-3 h-3 rounded-full border-2 border-emerald-300 bg-emerald-100 cursor-pointer hover:bg-[#00a884] transition-colors" />
              <span className="w-3 h-3 rounded-full border-2 border-emerald-300 bg-emerald-100 cursor-pointer hover:bg-[#00a884] transition-colors" />
            </div>
          </div>
        </section>

        {/* ============================================================ */}
        {/* 8. FINAL CTA BANNER (READY TO GROW?)                         */}
        {/* ============================================================ */}
        <section className="py-8 sm:py-10 lg:py-12 bg-white w-full">
          <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20">
            <div className="rounded-2xl sm:rounded-3xl bg-[#063d33] text-white px-6 py-8 sm:px-10 sm:py-9 lg:px-12 lg:py-10 relative overflow-hidden shadow-xl border border-emerald-900/40 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 sm:gap-8">
              {/* Background Decorative Wavy Arc on Right */}
              <div className="absolute right-0 top-0 bottom-0 w-96 pointer-events-none overflow-hidden select-none">
                <div className="absolute -right-16 -bottom-20 w-80 h-80 rounded-full bg-emerald-600/10 filter blur-xs" />
                <div className="absolute -right-8 -bottom-32 w-96 h-96 rounded-full bg-emerald-500/10" />
                <svg
                  className="absolute right-0 bottom-0 h-full w-auto text-emerald-700/20"
                  viewBox="0 0 300 150"
                  fill="currentColor"
                  preserveAspectRatio="none"
                >
                  <path d="M100 150 C 70 80, 160 30, 300 0 L 300 150 Z" />
                </svg>
              </div>

              {/* Left Content: Chatify Icon + Heading & Subtitle */}
              <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center gap-4 sm:gap-5 text-left">
                {/* Chatify Mascot / Chat Bubble Icon */}
                <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-[#00a884] text-white flex items-center justify-center shrink-0 shadow-md">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    className="w-7 h-7 sm:w-8 sm:h-8 text-white"
                  >
                    <path d="M12 2C6.48 2 2 6.48 2 12c0 1.95.56 3.77 1.53 5.32L2.5 21.5l4.35-1.01C8.36 21.37 10.12 22 12 22c5.52 0 10-4.48 10-10S17.52 2 12 2zm-2.5 9a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3zm5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3z" />
                  </svg>
                </div>

                <div className="space-y-1.5">
                  <h2 className="text-xl sm:text-2xl lg:text-[28px] font-bold tracking-tight text-white leading-tight">
                    Ready to Grow Your Business <br className="hidden sm:inline" />
                    with Chatify?
                  </h2>
                  <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
                    Start your free trial today and experience the power of Chatify.
                  </p>
                </div>
              </div>

              {/* Right Content: Action Buttons (Get Started Free + Book Demo) */}
              <div className="relative z-10 flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 w-full md:w-auto justify-start sm:justify-end">
                <Link
                  href={user ? dashboardHref : "/register"}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 rounded-full bg-white text-[#075e54] font-semibold text-sm shadow-md hover:bg-emerald-50 transition-all hover:scale-105 active:scale-[0.98] cursor-pointer"
                >
                  <span>Get Started Free</span>
                  <svg
                    className="w-4 h-4 text-[#075e54]"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M14 5l7 7m0 0l-7 7m7-7H3"
                    />
                  </svg>
                </Link>

                <BookDemoButton
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 sm:px-7 py-3 sm:py-3.5 rounded-full bg-emerald-900/70 hover:bg-emerald-900 text-white font-semibold text-sm border border-emerald-400/40 shadow-sm transition-all hover:scale-105 active:scale-[0.98] cursor-pointer"
                >
                  <span>Book Demo</span>
                </BookDemoButton>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
}
