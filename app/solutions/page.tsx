import { Suspense } from "react";
import { Metadata } from "next";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import {
  LuArrowRight,
  LuShieldCheck,
  LuZap,
  LuUsers,
  LuCalendar,
} from "react-icons/lu";
import { HeroDashboardMockup } from "./_components/solutions-mockups";
import { SolutionsView } from "./_components/solutions-view";
import { SolutionsViewSkeleton } from "./_skeletons/solutions-view-skeleton";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Solutions | Chatify - WhatsApp Business API Platform",
  description:
    "Turn every WhatsApp conversation into a business opportunity. Explore Chatify solutions for Marketing, Sales, Customer Support, Workflow Automation, and Industry Workflows.",
};

type SolutionsPageProps = {
  searchParams?: Promise<{ tab?: string }>;
};

export default async function SolutionsPage({
  searchParams,
}: SolutionsPageProps) {
  const [user, resolvedParams] = await Promise.all([
    getCurrentUser(),
    searchParams ? searchParams : Promise.resolve(undefined),
  ]);

  const dashboardHref = user?.role === "agent" ? "/agent" : "/dashboard";
  const initialTab = resolvedParams?.tab;

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900 selection:bg-emerald-500 selection:text-white">
      {/* Header */}
      <LandingHeader user={user} dashboardHref={dashboardHref} />

      {/* Main Content */}
      <main className="flex-1">
        {/* Section 1: Hero Section */}
        <section className="relative overflow-hidden bg-slate-50/50 pt-28 pb-8 sm:pt-32 sm:pb-10 lg:pt-36">
          {/* Concentric Stadium Pill Arches & Luminous Stardust Layer (Zero Gradients per AGENTS.md rules) */}
          <div
            className="absolute inset-0 pointer-events-none select-none overflow-hidden"
            aria-hidden="true"
          >
            <svg
              className="absolute inset-0 w-full h-full"
              viewBox="0 0 1600 900"
              preserveAspectRatio="xMidYMid slice"
              fill="none"
            >
              {/* Concentric Stadium Pill Arches Radiating from the Right */}
              <path
                d="M 1600 40 L 920 40 A 410 410 0 0 0 920 860 L 1600 860 Z"
                fill="#f0fdf4"
                fillOpacity="0.5"
                stroke="#dcfce7"
                strokeWidth="1.5"
              />
              <path
                d="M 1600 120 L 1030 120 A 330 330 0 0 0 1030 780 L 1600 780 Z"
                fill="#e8fbf0"
                fillOpacity="0.4"
                stroke="#bbf7d0"
                strokeWidth="1.5"
              />
              <path
                d="M 1600 200 L 1140 200 A 250 250 0 0 0 1140 700 L 1600 700 Z"
                fill="#ddf8e8"
                fillOpacity="0.3"
                stroke="#86efac"
                strokeWidth="1.5"
              />

              {/* Left Subtle Stadium Pill Arch */}
              <path
                d="M 0 160 L 380 160 A 280 280 0 0 1 380 720 L 0 720 Z"
                fill="#f8fafc"
                fillOpacity="0.6"
                stroke="#e2e8f0"
                strokeWidth="1.5"
              />

              {/* Luminous Stardust Circular Particles */}
              <circle cx="140" cy="190" r="2" fill="#059669" opacity="0.3" />
              <circle cx="280" cy="110" r="1.5" fill="#10b981" opacity="0.35" />
              <circle cx="430" cy="80" r="2.2" fill="#059669" opacity="0.25" />
              <circle cx="220" cy="320" r="1.8" fill="#047857" opacity="0.3" />
              <circle cx="100" cy="470" r="1.5" fill="#10b981" opacity="0.35" />
              <circle cx="360" cy="560" r="2" fill="#059669" opacity="0.3" />
              <circle cx="1260" cy="810" r="2.2" fill="#10b981" opacity="0.35" />
              <circle cx="1440" cy="740" r="2" fill="#059669" opacity="0.3" />
              <circle cx="1100" cy="90" r="1.8" fill="#10b981" opacity="0.35" />
              <circle cx="1320" cy="150" r="1.5" fill="#059669" opacity="0.3" />
            </svg>
          </div>

          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            {/* Text Content */}
            <div className="max-w-4xl mx-auto text-center space-y-4">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-[1.15]">
                Tailored WhatsApp Solutions for Every{" "}
                <span className="text-[#075e54]">Team & Industry</span>
              </h1>

              <p className="text-base sm:text-lg text-slate-600 max-w-2xl mx-auto leading-relaxed">
                Scale customer acquisition, launch broadcast campaigns, and
                resolve support conversations with a unified platform built on
                the official Meta Cloud API.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <Link
                  href="/signup"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-bold text-white bg-[#075e54] hover:bg-[#064e46] transition-colors shadow-2xs text-sm sm:text-base"
                >
                  <span>Get Started Free</span>
                  <LuArrowRight className="w-4 h-4" />
                </Link>

                <a
                  href="#business-solutions"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl font-semibold text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 transition-colors text-sm sm:text-base cursor-pointer shadow-2xs"
                >
                  <LuCalendar className="w-4 h-4 text-[#075e54]" />
                  <span>Explore Solutions</span>
                </a>

                <Link
                  href="/pricing"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl font-semibold text-slate-600 hover:text-[#075e54] hover:bg-white/80 transition-colors text-sm cursor-pointer"
                >
                  <span>View Pricing</span>
                  <span>➔</span>
                </Link>
              </div>

              {/* Trust Highlights */}
              <div className="pt-2 flex flex-wrap items-center justify-center gap-y-2 gap-x-6 text-xs text-slate-500 font-medium">
                <span className="inline-flex items-center gap-1.5">
                  <LuShieldCheck className="w-4 h-4 text-emerald-600" />
                  Official Meta Business Partner
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <LuZap className="w-4 h-4 text-emerald-600" />
                  98% Instant Open Rates
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <LuUsers className="w-4 h-4 text-emerald-600" />
                  No Credit Card Required
                </span>
              </div>
            </div>

            {/* Hero Product UI Mockup */}
            <div className="mt-8 sm:mt-10 max-w-5xl mx-auto">
              <HeroDashboardMockup />
            </div>
          </div>
        </section>

        <Suspense fallback={<SolutionsViewSkeleton />}>
          <SolutionsView initialTab={initialTab} />
        </Suspense>
      </main>

      {/* Footer */}
      <LandingFooter />
    </div>
  );
}
