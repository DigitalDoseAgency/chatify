import React from "react";
import Link from "next/link";
import { type SessionUser } from "@/lib/auth";

export interface LandingCtaProps {
  user?: SessionUser | null;
  dashboardHref?: string;
}

export default function LandingCta({
  user,
  dashboardHref = "/dashboard",
}: LandingCtaProps) {
  return (
    <section className="py-20 bg-slate-50 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-[#075e54] via-[#0b7064] to-[#128c7e] p-8 sm:p-14 lg:p-16 text-white shadow-2xl shadow-emerald-950/20">
          {/* Subtle Ambient Decorative Rings */}
          <div className="absolute -right-20 -bottom-20 w-96 h-96 rounded-full bg-white/5 pointer-events-none blur-xl" />
          <div className="absolute -left-10 -top-10 w-80 h-80 rounded-full bg-[#25d366]/10 pointer-events-none blur-xl" />

          <div className="relative z-10 max-w-3xl mx-auto text-center">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-emerald-200 border border-white/20 mb-6">
              ✨ Official Meta Tech Provider
            </span>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight mb-6">
              Ready to Modernize Your Customer Conversations on WhatsApp?
            </h2>

            <p className="text-base sm:text-lg text-emerald-100 max-w-2xl mx-auto mb-10 leading-relaxed">
              Join leading businesses achieving 98% open rates, instant customer support resolution, and automated sales journeys with zero message markup.
            </p>

            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              {user ? (
                <Link
                  href={dashboardHref}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl text-base font-bold bg-[#25d366] text-white hover:bg-[#20bd5a] shadow-lg shadow-emerald-900/30 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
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
                    className="w-4 h-4 text-emerald-200"
                  >
                    <path
                      fillRule="evenodd"
                      d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z"
                      clipRule="evenodd"
                    />
                  </svg>
                </Link>
              ) : (
                <>
                  <Link
                    href="/register"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-4 rounded-2xl text-base font-bold bg-[#25d366] text-white hover:bg-[#20bd5a] shadow-lg shadow-emerald-900/30 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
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
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-4 rounded-2xl text-sm font-bold text-white bg-white/10 hover:bg-white/15 border border-white/20 transition-all duration-150 cursor-pointer"
                  >
                    <span>Log In to Existing Account</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
