"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  LuArrowRight,
  LuTarget,
  LuMegaphone,
  LuBot,
  LuHeadphones,
  LuShoppingBag,
  LuCheck,
} from "react-icons/lu";
import {
  LeadGenerationMockup,
  CampaignBroadcastMockup,
  AutomationFlowMockup,
  TeamInboxMockup,
  WhatsAppCommerceMockup,
} from "./solutions-mockups";

interface BusinessGoalsSectionProps {
  onOpenDemoModal: () => void;
}

export function BusinessGoalsSection({
  onOpenDemoModal,
}: BusinessGoalsSectionProps) {
  const [visibleGoals, setVisibleGoals] = useState<Record<string, boolean>>({});
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") {
      setVisibleGoals({
        header: true,
        "goal-leads": true,
        "goal-engage": true,
        "goal-automate": true,
        "goal-cx": true,
        "goal-sales": true,
      });
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const id = entry.target.getAttribute("data-animate-id");
            if (id) {
              setVisibleGoals((prev) => ({ ...prev, [id]: true }));
              observer.unobserve(entry.target);
            }
          }
        });
      },
      { threshold: 0.12, rootMargin: "60px" },
    );

    const targets = sectionRef.current?.querySelectorAll("[data-animate-id]");
    targets?.forEach((el) => observer.observe(el));

    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="solutions-goals"
      ref={sectionRef}
      className="relative overflow-hidden py-10 sm:py-14 bg-slate-50/40"
    >
      {/* Concentric Stadium Pill Arches & Luminous Stardust Layer (Zero Gradients per AGENTS.md rules) */}
      <div
        className="absolute inset-0 pointer-events-none select-none overflow-hidden"
        aria-hidden="true"
      >
        <svg
          className="absolute inset-0 w-full h-full"
          viewBox="0 0 1600 1200"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
        >
          {/* Concentric Stadium Pill Arches Radiating from the Right */}
          <path
            d="M 1600 50 L 980 50 A 420 420 0 0 0 980 890 L 1600 890 Z"
            fill="#f0fdf4"
            fillOpacity="0.5"
            stroke="#dcfce7"
            strokeWidth="1.5"
          />
          <path
            d="M 1600 140 L 1090 140 A 340 340 0 0 0 1090 820 L 1600 820 Z"
            fill="#e8fbf0"
            fillOpacity="0.4"
            stroke="#bbf7d0"
            strokeWidth="1.5"
          />
          <path
            d="M 1600 230 L 1200 230 A 260 260 0 0 0 1200 750 L 1600 750 Z"
            fill="#ddf8e8"
            fillOpacity="0.3"
            stroke="#86efac"
            strokeWidth="1.5"
          />
          <path
            d="M 1600 320 L 1310 320 A 180 180 0 0 0 1310 680 L 1600 680 Z"
            fill="#d1f4e0"
            fillOpacity="0.25"
            stroke="#6ee7b7"
            strokeWidth="1.5"
          />

          {/* Left Stadium Contour Balance Arch */}
          <path
            d="M 0 350 L 420 350 A 320 320 0 0 1 420 990 L 0 990 Z"
            fill="#f8fafc"
            fillOpacity="0.6"
            stroke="#e2e8f0"
            strokeWidth="1.5"
          />
          <path
            d="M 0 440 L 330 440 A 230 230 0 0 1 330 900 L 0 900 Z"
            fill="#f0fdf4"
            fillOpacity="0.35"
            stroke="#dcfce7"
            strokeWidth="1.5"
          />

          {/* Luminous Stardust Circular Particles */}
          <circle cx="120" cy="180" r="2" fill="#059669" opacity="0.3" />
          <circle cx="280" cy="120" r="1.5" fill="#10b981" opacity="0.35" />
          <circle cx="450" cy="90" r="2.5" fill="#059669" opacity="0.25" />
          <circle cx="210" cy="310" r="1.8" fill="#047857" opacity="0.3" />
          <circle cx="95" cy="460" r="1.5" fill="#10b981" opacity="0.35" />
          <circle cx="340" cy="580" r="2" fill="#059669" opacity="0.3" />
          <circle cx="160" cy="720" r="1.5" fill="#10b981" opacity="0.35" />
          <circle cx="260" cy="810" r="2.5" fill="#059669" opacity="0.4" />
          <circle cx="580" cy="830" r="2" fill="#047857" opacity="0.3" />
          <circle cx="720" cy="110" r="1.5" fill="#10b981" opacity="0.35" />
          <circle cx="890" cy="70" r="2.5" fill="#059669" opacity="0.4" />
          <circle cx="1120" cy="100" r="1.8" fill="#10b981" opacity="0.35" />
          <circle cx="1340" cy="160" r="1.5" fill="#059669" opacity="0.3" />
          <circle cx="1490" cy="90" r="2.5" fill="#047857" opacity="0.35" />
          <circle cx="1450" cy="760" r="2" fill="#059669" opacity="0.3" />
          <circle cx="1280" cy="820" r="2.2" fill="#10b981" opacity="0.35" />
          <circle cx="1020" cy="850" r="1.5" fill="#059669" opacity="0.3" />
          <circle cx="850" cy="880" r="2" fill="#047857" opacity="0.35" />
          <circle cx="70" cy="240" r="1.5" fill="#10b981" opacity="0.3" />
          <circle cx="490" cy="260" r="1.5" fill="#10b981" opacity="0.3" />
          <circle cx="620" cy="190" r="2" fill="#059669" opacity="0.35" />
        </svg>
      </div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 sm:space-y-10 z-10">
        {/* Section Header */}
        <div
          data-animate-id="header"
          className={`max-w-3xl mx-auto text-center space-y-4 transition-all duration-700 ease-out ${
            visibleGoals["header"]
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-6"
          }`}
        >
          <span className="inline-block text-xs font-bold tracking-wider uppercase text-[#075e54] bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
            Outcomes That Move The Needle
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Built Around Your High-Priority Business Goals
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Choose the outcome that matters most to your team right now. Chatify
            provides the exact tools, automations, and live analytics to hit
            your targets.
          </p>
        </div>

        {/* ============================================================ */}
        {/* Goal 1: Generate More Leads (Text Left, Visual Right)        */}
        {/* ============================================================ */}
        <div
          id="goal-leads"
          data-animate-id="goal-leads"
          className={`rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 lg:p-10 shadow-xs hover:shadow-xl hover:shadow-slate-900/5 hover:border-slate-300 transition-all duration-700 ease-out ${
            visibleGoals["goal-leads"]
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-8"
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-5 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold uppercase tracking-wider">
                <LuTarget className="w-3.5 h-3.5" />
                Goal 01 &bull; Acquisition
              </div>

              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Generate More Qualified Leads With Zero Drop-Off
              </h3>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Replace sluggish website webforms with instant WhatsApp
                conversations. Connect Click-to-WhatsApp ads on Facebook and
                Instagram directly into an automated pre-qualification sequence
                that filters out tire-kickers and delivers hot buyer leads into
                your pipeline.
              </p>

              <div className="space-y-2.5 pt-1">
                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Instant Ad Pre-Fill:
                    </strong>{" "}
                    Captures campaign, ad creative, and headline context
                    automatically when prospects tap your ad.
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Smart Screening Bot:
                    </strong>{" "}
                    Collects budget, location, and requirement details before
                    transferring the lead to your sales reps.
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      CRM Synchronization:
                    </strong>{" "}
                    Pushes verified phone numbers and survey responses straight
                    to your CRM in real time.
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-3">
                <Link
                  href="/register"
                  className="group inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-[#075e54] hover:bg-[#064e46] transition-colors text-sm shadow-xs"
                >
                  <span>Start Generating Leads</span>
                  <LuArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <button
                  type="button"
                  onClick={onOpenDemoModal}
                  className="text-sm font-semibold text-slate-700 hover:text-[#075e54] underline underline-offset-4 transition-colors cursor-pointer"
                >
                  Request an Ad Strategy Demo
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 transition-transform duration-300 hover:scale-[1.01]">
              <LeadGenerationMockup />
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* Goal 2: Engage More Customers (Visual Left, Text Right)      */}
        {/* ============================================================ */}
        <div
          id="goal-engage"
          data-animate-id="goal-engage"
          className={`rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 lg:p-10 shadow-xs hover:shadow-xl hover:shadow-slate-900/5 hover:border-slate-300 transition-all duration-700 ease-out ${
            visibleGoals["goal-engage"]
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-8"
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1 transition-transform duration-300 hover:scale-[1.01]">
              <CampaignBroadcastMockup />
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2 space-y-5 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold uppercase tracking-wider">
                <LuMegaphone className="w-3.5 h-3.5" />
                Goal 02 &bull; Engagement & Retention
              </div>

              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Engage More Customers With Personalized Broadcasts
              </h3>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Stop letting vital brand updates get buried in spam folders.
                WhatsApp messages achieve an average 98% open rate and 45%
                click-through rate. Segment your contact book by purchase
                history, location, or customer loyalty tier, and dispatch rich
                media broadcasts in seconds.
              </p>

              <div className="space-y-2.5 pt-1">
                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Meta Cloud API Official Tier:
                    </strong>{" "}
                    High-throughput broadcasting with zero risk of phone number
                    blocking or bans.
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Personalized Dynamic Placeholders:
                    </strong>{" "}
                    Insert recipient names, order totals, points balance, and
                    custom vouchers seamlessly.
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      1-Tap Interactive Buttons:
                    </strong>{" "}
                    Embed quick-reply options, web checkout links, and call
                    buttons directly into chat bubbles.
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-3">
                <Link
                  href="/register"
                  className="group inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-[#075e54] hover:bg-[#064e46] transition-colors text-sm shadow-xs"
                >
                  <span>Launch Your First Broadcast</span>
                  <LuArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <button
                  type="button"
                  onClick={onOpenDemoModal}
                  className="text-sm font-semibold text-slate-700 hover:text-[#075e54] underline underline-offset-4 transition-colors cursor-pointer"
                >
                  Explore Broadcast Analytics
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* Goal 3: Automate Daily Operations (Text Left, Visual Right)  */}
        {/* ============================================================ */}
        <div
          id="goal-automate"
          data-animate-id="goal-automate"
          className={`rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 lg:p-10 shadow-xs hover:shadow-xl hover:shadow-slate-900/5 hover:border-slate-300 transition-all duration-700 ease-out ${
            visibleGoals["goal-automate"]
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-8"
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-5 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold uppercase tracking-wider">
                <LuBot className="w-3.5 h-3.5" />
                Goal 03 &bull; Operational Efficiency
              </div>

              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Automate Daily Operations With No-Code Logic
              </h3>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Free your team from answering the same 20 routine questions
                every day. Build powerful visual bot sequences that handle order
                tracking, business hours triage, branch location lookups, and
                appointment scheduling 24 hours a day, 7 days a week.
              </p>

              <div className="space-y-2.5 pt-1">
                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Visual Drag-and-Drop Builder:
                    </strong>{" "}
                    Design decision trees, interactive menus, and multi-step
                    forms without writing code.
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Context-Aware Keyword Triggers:
                    </strong>{" "}
                    Instantly fire custom replies when messages contain target
                    phrases like "pricing" or "timing".
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      After-Hours Autopilot:
                    </strong>{" "}
                    Reassure customers when your office is closed and collect
                    their questions for morning follow-up.
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-3">
                <Link
                  href="/register"
                  className="group inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-[#075e54] hover:bg-[#064e46] transition-colors text-sm shadow-xs"
                >
                  <span>Build Your First Chatbot</span>
                  <LuArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <button
                  type="button"
                  onClick={onOpenDemoModal}
                  className="text-sm font-semibold text-slate-700 hover:text-[#075e54] underline underline-offset-4 transition-colors cursor-pointer"
                >
                  View Workflow Templates
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 transition-transform duration-300 hover:scale-[1.01]">
              <AutomationFlowMockup />
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* Goal 4: Improve Customer Experience (Visual Left, Text Right)*/}
        {/* ============================================================ */}
        <div
          id="goal-cx"
          data-animate-id="goal-cx"
          className={`rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 lg:p-10 shadow-xs hover:shadow-xl hover:shadow-slate-900/5 hover:border-slate-300 transition-all duration-700 ease-out ${
            visibleGoals["goal-cx"]
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-8"
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 order-2 lg:order-1 transition-transform duration-300 hover:scale-[1.01]">
              <TeamInboxMockup />
            </div>

            <div className="lg:col-span-6 order-1 lg:order-2 space-y-5 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-purple-50 border border-purple-200 text-purple-800 text-xs font-bold uppercase tracking-wider">
                <LuHeadphones className="w-3.5 h-3.5" />
                Goal 04 &bull; Customer Experience
              </div>

              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Improve Customer Experience With Collaborative Support
              </h3>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                No more sharing a physical smartphone among five team members.
                Chatify gives your support department a centralized team inbox
                with intelligent routing, agent collision prevention, response
                time SLA monitoring, and private teammate notes.
              </p>

              <div className="space-y-2.5 pt-1">
                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Multi-Agent Team Inbox:
                    </strong>{" "}
                    Unlimited agents can reply to chats simultaneously under a
                    single verified WhatsApp brand number.
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Collision Prevention & Private Notes:
                    </strong>{" "}
                    See who is typing in real time and leave internal messages
                    without the customer seeing.
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Canned Quick Replies:
                    </strong>{" "}
                    Save standard answers to common questions and send them in 1
                    click using keyboard shortcuts.
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-3">
                <Link
                  href="/register"
                  className="group inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-[#075e54] hover:bg-[#064e46] transition-colors text-sm shadow-xs"
                >
                  <span>Try Shared Inbox Free</span>
                  <LuArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <button
                  type="button"
                  onClick={onOpenDemoModal}
                  className="text-sm font-semibold text-slate-700 hover:text-[#075e54] underline underline-offset-4 transition-colors cursor-pointer"
                >
                  See Multi-Agent Demo
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ============================================================ */}
        {/* Goal 5: Increase Online Sales (Text Left, Visual Right)      */}
        {/* ============================================================ */}
        <div
          id="goal-sales"
          data-animate-id="goal-sales"
          className={`rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-8 lg:p-10 shadow-xs hover:shadow-xl hover:shadow-slate-900/5 hover:border-slate-300 transition-all duration-700 ease-out ${
            visibleGoals["goal-sales"]
              ? "opacity-100 translate-y-0"
              : "opacity-0 translate-y-8"
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            <div className="lg:col-span-6 space-y-5 text-left">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-amber-50 border border-amber-200 text-amber-800 text-xs font-bold uppercase tracking-wider">
                <LuShoppingBag className="w-3.5 h-3.5" />
                Goal 05 &bull; Commerce & Revenue
              </div>

              <h3 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
                Increase Online Sales With Native In-Chat Commerce
              </h3>

              <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                Remove friction from the buyer journey. Enable customers to
                browse multi-product collections, inspect item descriptions, add
                goods to their WhatsApp shopping cart, and pay via payment
                gateway links—all without leaving WhatsApp.
              </p>

              <div className="space-y-2.5 pt-1">
                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Meta Catalog Synchronization:
                    </strong>{" "}
                    Auto-sync inventory, variants, and pricing from Shopify or
                    WooCommerce.
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Abandoned Cart Recoveries:
                    </strong>{" "}
                    Automatically trigger reminder messages within 1-2 hours to
                    recover 15-25% of lost carts.
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-50/80 border border-slate-100 flex items-start gap-3 hover:bg-emerald-50/40 hover:border-emerald-200/60 transition-colors">
                  <div className="h-5 w-5 rounded-md bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 mt-0.5">
                    <LuCheck className="w-3.5 h-3.5" />
                  </div>
                  <div className="text-xs sm:text-sm text-slate-700 leading-snug">
                    <strong className="text-slate-900 font-semibold">
                      Automated Order & COD Confirmations:
                    </strong>{" "}
                    Send one-click order confirmation prompts to slash
                    return-to-origin (RTO) rates.
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-4 pt-3">
                <Link
                  href="/register"
                  className="group inline-flex items-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-[#075e54] hover:bg-[#064e46] transition-colors text-sm shadow-xs"
                >
                  <span>Connect WhatsApp Catalog</span>
                  <LuArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
                </Link>
                <button
                  type="button"
                  onClick={onOpenDemoModal}
                  className="text-sm font-semibold text-slate-700 hover:text-[#075e54] underline underline-offset-4 transition-colors cursor-pointer"
                >
                  Request Commerce Walkthrough
                </button>
              </div>
            </div>

            <div className="lg:col-span-6 transition-transform duration-300 hover:scale-[1.01]">
              <WhatsAppCommerceMockup />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
