"use client";

import React from "react";
import Link from "next/link";
import {
  LuArrowRight,
  LuCalendar,
  LuShieldCheck,
  LuZap,
  LuCircleCheck,
} from "react-icons/lu";

interface FinalCTASectionProps {
  onOpenDemoModal: () => void;
}

export function FinalCTASection({ onOpenDemoModal }: FinalCTASectionProps) {
  return (
    <section className="py-10 sm:py-14 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Solid Container (Zero Gradients per AGENTS.md rules) */}
        <div className="rounded-3xl bg-[#075e54] text-white p-8 sm:p-14 lg:p-16 border border-[#064e46] shadow-xl text-center space-y-8 relative overflow-hidden">
          <div className="max-w-3xl mx-auto space-y-4">
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight leading-tight text-white">
              Make WhatsApp Your Next Business Growth Channel
            </h2>
            <p className="text-base sm:text-lg text-emerald-100 max-w-2xl mx-auto font-normal leading-relaxed">
              Bring marketing, sales, automation and customer conversations
              together with Chatify.
            </p>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
            <Link
              href="/signup"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-extrabold text-[#075e54] bg-white hover:bg-slate-100 transition-colors shadow-md text-base"
            >
              <span>Get Started</span>
              <LuArrowRight className="w-5 h-5 text-[#075e54]" />
            </Link>

            <button
              type="button"
              onClick={onOpenDemoModal}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl font-bold text-white bg-[#064e46] hover:bg-[#053e37] border border-emerald-400/40 transition-colors shadow-sm text-base cursor-pointer"
            >
              <LuCalendar className="w-5 h-5 text-emerald-300" />
              <span>Book a Demo</span>
            </button>
          </div>

          {/* Assurance Checkmarks */}
          <div className="pt-6 border-t border-emerald-700/60 flex flex-wrap items-center justify-center gap-y-3 gap-x-8 text-xs sm:text-sm text-emerald-100 font-medium">
            <span className="inline-flex items-center gap-2">
              <LuCircleCheck className="w-4 h-4 text-emerald-300" />
              14-Day Free Trial
            </span>
            <span className="inline-flex items-center gap-2">
              <LuCircleCheck className="w-4 h-4 text-emerald-300" />
              Zero Platform Message Markup
            </span>
            <span className="inline-flex items-center gap-2">
              <LuCircleCheck className="w-4 h-4 text-emerald-300" />
              No Credit Card Required
            </span>
            <span className="inline-flex items-center gap-2">
              <LuCircleCheck className="w-4 h-4 text-emerald-300" />
              Instant Meta Number Verification
            </span>
          </div>
        </div>
      </div>
    </section>
  );
}
