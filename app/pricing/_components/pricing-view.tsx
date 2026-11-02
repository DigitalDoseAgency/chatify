"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  HiCheck,
  HiXMark,
  HiOutlineSparkles,
  HiOutlineBolt,
  HiOutlineStar,
  HiOutlineRocketLaunch,
  HiOutlineBuildingOffice2,
  HiOutlineDevicePhoneMobile,
  HiOutlineChatBubbleBottomCenterText,
  HiOutlineUsers,
  HiOutlineUserGroup,
  HiOutlineMegaphone,
  HiOutlineChartBar,
  HiOutlineShieldCheck,
  HiOutlineCheckBadge,
  HiOutlineQuestionMarkCircle,
  HiOutlineArrowRight,
} from "react-icons/hi2";
import type { Plan } from "@/lib/db/schema/plans";

interface PricingViewProps {
  plans?: Plan[];
}

interface FaqItem {
  id: number;
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    id: 1,
    question: "Can I change my plan later?",
    answer:
      "Yes, you can upgrade, downgrade, or switch between monthly and yearly billing anytime directly from your dashboard. Prorated adjustments are calculated automatically.",
  },
  {
    id: 2,
    question: "Do you offer refunds?",
    answer:
      "Yes, we provide a 7-day money-back guarantee for initial subscriptions if you are not fully satisfied. You can also cancel anytime with zero cancellation penalties.",
  },
  {
    id: 3,
    question: "Is there a setup fee?",
    answer:
      "No, there are completely zero setup fees, activation charges, or hidden onboarding costs on any of our plans.",
  },
  {
    id: 4,
    question: "Can I add more team members?",
    answer:
      "Yes! Additional agent seats can be added whenever your team expands directly from the business settings.",
  },
  {
    id: 5,
    question: "What happens if I exceed my message limit?",
    answer:
      "We will notify you well in advance when approaching your limit. You can seamlessly top up messaging packs or upgrade to a higher plan with zero downtime.",
  },
  {
    id: 6,
    question: "Is support included in all plans?",
    answer:
      "Yes, all plans include access to our help guides and documentation. Priority support via email and WhatsApp is included with growth tiers.",
  },
];

// Fallback preview plans if none are active in DB
const FALLBACK_PLANS = [
  {
    id: "fb-free",
    name: "Free",
    slug: "free",
    description: "Perfect for small businesses getting started with WhatsApp.",
    price: "0",
    currency: "USD",
    billingCycle: "monthly",
    isTrialEnabled: false,
    trialDays: 0,
    maxWhatsappNumbers: 1,
    maxTeamMembers: 1,
    maxContacts: 1000,
    maxCampaigns: 5,
    maxMessages: 1000,
    features: { prebuilt_templates: true, basic_analytics: true },
    isActive: true,
    isPublic: true,
    sortOrder: 1,
  },
  {
    id: "fb-pro",
    name: "Pro",
    slug: "pro",
    description: "Ideal for growing businesses that need more control and automation.",
    price: "29",
    currency: "USD",
    billingCycle: "monthly",
    isTrialEnabled: true,
    trialDays: 14,
    maxWhatsappNumbers: 5,
    maxTeamMembers: 3,
    maxContacts: 10000,
    maxCampaigns: 25,
    maxMessages: 10000,
    features: { flow_builder: true, broadcasts: true, detailed_analytics: true },
    isActive: true,
    isPublic: true,
    sortOrder: 2,
  },
  {
    id: "fb-business",
    name: "Business",
    slug: "business",
    description: "For larger teams and high-volume communication needs.",
    price: "79",
    currency: "USD",
    billingCycle: "monthly",
    isTrialEnabled: true,
    trialDays: 14,
    maxWhatsappNumbers: 20,
    maxTeamMembers: 10,
    maxContacts: 50000,
    maxCampaigns: 100,
    maxMessages: null,
    features: {
      ai_copilot: true,
      catalog_sync: true,
      priority_support: true,
      api_webhooks: true,
    },
    isActive: true,
    isPublic: true,
    sortOrder: 3,
  },
];

function formatCurrencyPrice(priceStr: string, currency: string, isYearly: boolean) {
  const numericPrice = parseFloat(priceStr) || 0;
  if (numericPrice === 0) return { formatted: "$0", isFree: true };

  const finalPrice = isYearly ? Math.round(numericPrice * 0.8) : Math.round(numericPrice);
  const symbol = currency === "INR" ? "₹" : currency === "USD" ? "$" : `${currency} `;
  return {
    formatted: `${symbol}${finalPrice.toLocaleString(currency === "INR" ? "en-IN" : "en-US")}`,
    isFree: false,
  };
}

function getPlanTierMeta(plan: Plan, index: number, totalPlans: number) {
  const slug = (plan.slug || "").toLowerCase();
  const name = (plan.name || "").toLowerCase();

  const isPro =
    slug.includes("pro") ||
    name.includes("pro") ||
    slug.includes("popular") ||
    (totalPlans > 2 && index === 1) ||
    totalPlans === 1;

  const isBusiness =
    slug.includes("business") ||
    slug.includes("enterprise") ||
    name.includes("business") ||
    name.includes("enterprise") ||
    (totalPlans > 2 && index === 2);

  if (isBusiness) {
    return {
      tierName: "Enterprise Tier",
      badgeClass: "bg-purple-100 text-purple-700 border border-purple-200/80",
      accentBorder: "border-slate-200/90 hover:border-purple-300",
      buttonClass:
        "border border-slate-300 hover:border-slate-800 text-slate-800 hover:bg-slate-50",
      IconComponent: HiOutlineBuildingOffice2,
      isPopular: false,
    };
  }

  if (isPro) {
    return {
      tierName: "Growth Tier",
      badgeClass: "bg-[#075e54] text-white shadow-sm",
      accentBorder: "border-2 border-[#25d366] shadow-2xl md:-translate-y-2",
      buttonClass:
        "bg-[#075e54] hover:bg-[#064e46] text-white shadow-lg shadow-emerald-900/20",
      IconComponent: HiOutlineBolt,
      isPopular: true,
    };
  }

  return {
    tierName: "Starter Tier",
    badgeClass: "bg-sky-100 text-sky-700 border border-sky-200/80",
    accentBorder: "border-slate-200/90 hover:border-sky-300",
    buttonClass:
      "border border-slate-300 hover:border-slate-800 text-slate-800 hover:bg-slate-50",
    IconComponent: HiOutlineRocketLaunch,
    isPopular: false,
  };
}

export function PricingView({ plans = [] }: PricingViewProps) {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  const toggleFaq = (id: number) => {
    setOpenFaq((prev) => (prev === id ? null : id));
  };

  const isYearly = billingCycle === "yearly";

  // Filter only active plans from the database (safety check)
  const activeDbPlans = plans.filter((p) => p.isActive === true);
  const displayPlans =
    activeDbPlans.length > 0 ? activeDbPlans : (FALLBACK_PLANS as unknown as Plan[]);

  return (
    <div className="space-y-20 sm:space-y-28 pb-20">
      {/* ============================================================ */}
      {/* 1. HERO BANNER & PRICING PLANS                               */}
      {/* ============================================================ */}
      <section className="pt-2 sm:pt-4">
        <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20">
          {/* Rounded Theme Hero Banner (Theme Color: #075e54) */}
          <div className="relative rounded-[2.5rem] bg-[#075e54] text-white pt-14 sm:pt-18 pb-36 sm:pb-44 px-4 sm:px-8 text-center overflow-hidden shadow-2xl">
            {/* Subtle Stadium Ripple Pattern on the Right (Light Theme Arches) */}
            <div className="absolute right-0 top-0 bottom-0 w-2/5 pointer-events-none select-none opacity-20 hidden lg:block overflow-hidden">
              <svg className="w-full h-full" viewBox="0 0 600 600" fill="none">
                <path
                  d="M 600 50 L 250 50 A 250 250 0 0 0 250 550 L 600 550 Z"
                  stroke="#25d366"
                  strokeWidth="2"
                  strokeDasharray="6 6"
                  fill="none"
                />
                <path
                  d="M 600 130 L 330 130 A 170 170 0 0 0 330 470 L 600 470 Z"
                  stroke="#ffffff"
                  strokeWidth="1.5"
                  fill="none"
                />
                <path
                  d="M 600 210 L 410 210 A 90 90 0 0 0 410 390 L 600 390 Z"
                  stroke="#25d366"
                  strokeWidth="2"
                  fill="none"
                />
              </svg>
            </div>

            {/* Decorative Translucent Frosted Glass Steps on Left */}
            <div className="absolute left-6 sm:left-10 top-10 -bottom-10 w-20 sm:w-28 bg-white/10 rounded-3xl border border-white/10 pointer-events-none select-none hidden md:block" />
            <div className="absolute -left-6 sm:left-0 top-24 -bottom-10 w-20 sm:w-24 bg-white/5 rounded-3xl border border-white/10 pointer-events-none select-none hidden md:block" />
            <div className="absolute left-20 sm:left-28 top-32 -bottom-10 w-20 sm:w-24 bg-white/5 rounded-3xl border border-white/10 pointer-events-none select-none hidden md:block" />

            {/* Center Header Content */}
            <div className="relative z-10 max-w-3xl mx-auto space-y-4">
              {/* Colorful Pill Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-200 text-xs font-semibold tracking-wide uppercase">
                <HiOutlineSparkles className="w-4 h-4 text-[#25d366]" />
                <span>Simple, Transparent Pricing</span>
              </div>

              {/* Main Headline */}
              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight text-white leading-[1.12]">
                Scale Your WhatsApp Conversations
              </h1>

              {/* Subtitle */}
              <p className="text-sm sm:text-base text-emerald-100/90 max-w-2xl mx-auto leading-relaxed">
                Choose a plan tailored to your team size and message volume. No hidden setup fees, no surprises—just reliable Meta Cloud infrastructure.
              </p>

              {/* Billing Switch: Monthly / Yearly */}
              <div className="pt-4 flex items-center justify-center">
                <div className="inline-flex items-center p-1 rounded-full bg-white shadow-xl gap-1">
                  <button
                    type="button"
                    onClick={() => setBillingCycle("monthly")}
                    className={`px-6 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                      !isYearly
                        ? "bg-[#075e54] text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    Monthly
                  </button>
                  <button
                    type="button"
                    onClick={() => setBillingCycle("yearly")}
                    className={`px-6 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                      isYearly
                        ? "bg-[#075e54] text-white shadow-sm"
                        : "text-slate-500 hover:text-slate-900"
                    }`}
                  >
                    <span>Yearly</span>
                    <span className="px-2 py-0.5 rounded-full bg-[#fef08a] text-slate-900 font-extrabold text-[10px]">
                      Save 20%
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Overlapping Pricing Cards */}
          <div
            className={`-mt-24 sm:-mt-28 relative z-20 mx-auto grid gap-6 sm:gap-7 items-stretch ${
              displayPlans.length === 1
                ? "grid-cols-1 max-w-md"
                : displayPlans.length === 2
                ? "grid-cols-1 md:grid-cols-2 max-w-3xl"
                : "grid-cols-1 md:grid-cols-3 max-w-7xl"
            }`}
          >
            {displayPlans.map((plan, index) => {
              const { formatted } = formatCurrencyPrice(
                plan.price,
                plan.currency,
                isYearly
              );

              const meta = getPlanTierMeta(plan, index, displayPlans.length);
              const { IconComponent, isPopular, badgeClass, accentBorder, buttonClass } =
                meta;
              const planFeatures = plan.features as Record<string, unknown> | null;

              return (
                <div
                  key={plan.id}
                  className={`rounded-[2rem] bg-white p-7 sm:p-8 flex flex-col justify-between transition-all duration-300 relative ${accentBorder}`}
                >
                  {/* Popular Pill at Top */}
                  {isPopular && (
                    <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 inline-flex items-center gap-1.5 px-4 py-1 rounded-full bg-[#075e54] text-white text-xs font-black tracking-wider uppercase shadow-md border border-emerald-400/40">
                      <HiOutlineStar className="w-3.5 h-3.5 text-[#fef08a] fill-current" />
                      <span>Most Popular</span>
                    </div>
                  )}

                  <div>
                    {/* Card Header: Colorful Badge + Plan Title */}
                    <div className="flex items-center gap-3">
                      <div
                        className={`h-10 w-10 rounded-2xl flex items-center justify-center shrink-0 shadow-2xs ${badgeClass}`}
                      >
                        <IconComponent className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">
                          {plan.name}
                        </h3>
                        <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                          {meta.tierName}
                        </p>
                      </div>
                    </div>

                    {/* Price & Currency Display */}
                    <div className="pt-4 pb-2">
                      <div className="flex items-baseline gap-1.5">
                        <span className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                          {formatted}
                        </span>
                        <span className="text-xs font-semibold text-slate-400 uppercase">
                          {plan.currency || "USD"}
                        </span>
                        {billingCycle === "yearly" && parseFloat(plan.price) > 0 && (
                          <span className="text-[11px] font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full ml-1">
                            Billed yearly
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-2 min-h-[36px] leading-relaxed">
                        {plan.description ||
                          "Tailored for growing teams scaling customer operations."}
                      </p>
                    </div>

                    {/* Feature Checklist with Crisp SVG Check Badges */}
                    <div className="py-5 border-t border-slate-100 space-y-3 text-left">
                      <div className="flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                        <span className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs">
                          <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                        <span>
                          {plan.maxWhatsappNumbers === 1
                            ? "1 WhatsApp Business Number"
                            : `Up to ${plan.maxWhatsappNumbers} WhatsApp Numbers`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                        <span className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs">
                          <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                        <span>
                          {plan.maxMessages
                            ? `${plan.maxMessages.toLocaleString()} Messages per month`
                            : "Unlimited Messages per month"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                        <span className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs">
                          <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                        <span>
                          {plan.maxContacts.toLocaleString()} Active Contacts
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                        <span className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs">
                          <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                        <span>
                          {plan.maxTeamMembers === 1
                            ? "1 Dedicated Agent Seat"
                            : `Multi-Agent Inbox (${plan.maxTeamMembers} seats)`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                        <span className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs">
                          <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                        <span>Official Meta Cloud API Infrastructure</span>
                      </div>

                      {Boolean(planFeatures?.flow_builder) && (
                        <div className="flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                          <span className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs">
                            <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                          </span>
                          <span>Visual Flow Builder &amp; Bot</span>
                        </div>
                      )}

                      {Boolean(planFeatures?.catalog_sync) && (
                        <div className="flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                          <span className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs">
                            <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                          </span>
                          <span>Meta Catalog &amp; Commerce Sync</span>
                        </div>
                      )}

                      {Boolean(planFeatures?.ai_copilot) && (
                        <div className="flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                          <span className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs">
                            <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                          </span>
                          <span>AI Copilot &amp; Smart Auto-Replies</span>
                        </div>
                      )}

                      {Boolean(planFeatures?.priority_support) && (
                        <div className="flex items-center gap-2.5 text-xs text-slate-700 font-medium">
                          <span className="h-5 w-5 rounded-full bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs">
                            <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                          </span>
                          <span>24/7 Priority WhatsApp Support</span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Button */}
                  <div className="pt-3">
                    <Link
                      href={`/register?plan=${encodeURIComponent(plan.slug)}`}
                      className={`w-full py-3 px-4 rounded-full text-center text-sm font-bold transition-all block cursor-pointer active:scale-[0.98] ${buttonClass}`}
                    >
                      Get Started
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. COMPARE ALL FEATURES TABLE (UPGRADED COLORFUL ICONS)      */}
      {/* ============================================================ */}
      <section className="scroll-mt-24">
        <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#075e54] text-xs font-semibold">
              <HiOutlineChartBar className="w-3.5 h-3.5 text-emerald-600" />
              <span>Quick Comparison</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Compare All Features
            </h2>
            <p className="text-base sm:text-lg text-slate-600">
              See how our plans stack up side by side and find the perfect match for your business.
            </p>
          </div>

          {/* Comparison Table Card */}
          <div className="mt-12 max-w-6xl mx-auto rounded-3xl border border-slate-200/90 bg-white overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/90 border-b border-slate-200 text-xs sm:text-sm font-bold text-slate-700">
                    <th
                      scope="col"
                      className="py-4 px-6 font-bold text-slate-900 min-w-[240px]"
                    >
                      Features &amp; Capabilities
                    </th>
                    {displayPlans.map((p, idx) => (
                      <th
                        key={p.id}
                        scope="col"
                        className={`py-4 px-6 text-center font-bold ${
                          idx === 1 ? "text-[#075e54]" : "text-slate-900"
                        }`}
                      >
                        <div className="inline-flex flex-col items-center">
                          <span>{p.name}</span>
                          {idx === 1 && (
                            <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full mt-1">
                              Recommended
                            </span>
                          )}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm text-slate-700">
                  {/* Row 1: WhatsApp Numbers */}
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 shadow-2xs">
                          <HiOutlineDevicePhoneMobile className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            WhatsApp Phone Numbers
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            Connected official WhatsApp numbers
                          </div>
                        </div>
                      </div>
                    </td>
                    {displayPlans.map((p) => (
                      <td key={p.id} className="py-4 px-6 text-center font-semibold text-slate-900">
                        {p.maxWhatsappNumbers === 1
                          ? "1 Number"
                          : `Up to ${p.maxWhatsappNumbers} Numbers`}
                      </td>
                    ))}
                  </tr>

                  {/* Row 2: Monthly Messages */}
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 shadow-2xs">
                          <HiOutlineChatBubbleBottomCenterText className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            Monthly Message Volume
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            Both customer-initiated and business messages
                          </div>
                        </div>
                      </div>
                    </td>
                    {displayPlans.map((p) => (
                      <td key={p.id} className="py-4 px-6 text-center font-semibold text-slate-900">
                        {p.maxMessages ? `${p.maxMessages.toLocaleString()} msgs` : "Unlimited"}
                      </td>
                    ))}
                  </tr>

                  {/* Row 3: Active Contacts */}
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 shadow-2xs">
                          <HiOutlineUsers className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            Active Contacts Database
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            Segmented audience profiles with custom attributes
                          </div>
                        </div>
                      </div>
                    </td>
                    {displayPlans.map((p) => (
                      <td key={p.id} className="py-4 px-6 text-center font-semibold text-slate-900">
                        {p.maxContacts.toLocaleString()} contacts
                      </td>
                    ))}
                  </tr>

                  {/* Row 4: Team Members / Agent Seats */}
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 shadow-2xs">
                          <HiOutlineUserGroup className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            Team Members &amp; Agent Seats
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            Multi-agent shared team inbox access
                          </div>
                        </div>
                      </div>
                    </td>
                    {displayPlans.map((p) => (
                      <td key={p.id} className="py-4 px-6 text-center font-semibold text-slate-900">
                        {p.maxTeamMembers === 1
                          ? "1 Agent"
                          : `Up to ${p.maxTeamMembers} Agents`}
                      </td>
                    ))}
                  </tr>

                  {/* Row 5: Automation Workflows */}
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-yellow-100 text-yellow-800 flex items-center justify-center shrink-0 shadow-2xs">
                          <HiOutlineBolt className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            Drag &amp; Drop Visual Bot Builder
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            Branching logic, keyword triggers, and forms
                          </div>
                        </div>
                      </div>
                    </td>
                    {displayPlans.map((p) => {
                      const feats = p.features as Record<string, unknown> | null;
                      const hasAutomations = feats?.flow_builder || p.maxCampaigns > 10;
                      return (
                        <td key={p.id} className="py-4 px-6 text-center font-medium">
                          {hasAutomations ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-[#075e54] shadow-2xs">
                              <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-400">
                              <HiXMark className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Row 6: Broadcast Campaigns */}
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 shadow-2xs">
                          <HiOutlineMegaphone className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            Broadcast Marketing Campaigns
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            Scheduled bulk messaging with opt-out protection
                          </div>
                        </div>
                      </div>
                    </td>
                    {displayPlans.map((p) => (
                      <td key={p.id} className="py-4 px-6 text-center font-medium">
                        {p.maxCampaigns ? (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-[#075e54] shadow-2xs">
                            <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                          </span>
                        ) : (
                          <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-400">
                            <HiXMark className="w-3.5 h-3.5" />
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Row 7: Official Meta Cloud API */}
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-emerald-100 text-[#075e54] flex items-center justify-center shrink-0 shadow-2xs">
                          <HiOutlineShieldCheck className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            Official Meta Cloud API Infrastructure
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            Direct Meta API webhooks, 99.9% uptime, zero ban risk
                          </div>
                        </div>
                      </div>
                    </td>
                    {displayPlans.map((p) => (
                      <td key={p.id} className="py-4 px-6 text-center font-medium">
                        <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-[#075e54] shadow-2xs">
                          <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                        </span>
                      </td>
                    ))}
                  </tr>

                  {/* Row 8: AI Copilot & Smart Auto-Replies */}
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 shadow-2xs">
                          <HiOutlineSparkles className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            AI Copilot &amp; Smart Replies
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            Context-aware response suggestions &amp; summaries
                          </div>
                        </div>
                      </div>
                    </td>
                    {displayPlans.map((p) => {
                      const feats = p.features as Record<string, unknown> | null;
                      const hasAi = Boolean(feats?.ai_copilot);
                      return (
                        <td key={p.id} className="py-4 px-6 text-center font-medium">
                          {hasAi ? (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-emerald-100 text-[#075e54] shadow-2xs">
                              <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 text-slate-400">
                              <HiXMark className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>

                  {/* Row 9: Analytics & Performance Reports */}
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 shadow-2xs">
                          <HiOutlineChartBar className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            Analytics &amp; Performance Reports
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            Message delivery, read rates, and agent response times
                          </div>
                        </div>
                      </div>
                    </td>
                    {displayPlans.map((p, idx) => (
                      <td key={p.id} className="py-4 px-6 text-center font-medium">
                        <span className="font-semibold text-slate-900">
                          {idx === 0 ? "Standard" : idx === 1 ? "Advanced" : "Enterprise Real-time"}
                        </span>
                      </td>
                    ))}
                  </tr>

                  {/* Row 10: Support SLA */}
                  <tr className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 px-6 font-semibold text-slate-800">
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 shadow-2xs">
                          <HiOutlineCheckBadge className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900">
                            Support &amp; Account Care
                          </div>
                          <div className="text-[11px] font-normal text-slate-500">
                            Response SLA and dedicated technical assistance
                          </div>
                        </div>
                      </div>
                    </td>
                    {displayPlans.map((p, idx) => (
                      <td key={p.id} className="py-4 px-6 text-center font-medium">
                        <span className="text-xs font-semibold text-slate-800">
                          {idx === 0
                            ? "Guides & Community"
                            : idx === 1
                            ? "Priority WhatsApp & Email"
                            : "24/7 Dedicated Account Manager"}
                        </span>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 3. FREQUENTLY ASKED QUESTIONS (FAQ)                          */}
      {/* ============================================================ */}
      <section className="scroll-mt-24">
        <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <div className="text-center max-w-3xl mx-auto space-y-4">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[#075e54] text-xs font-semibold">
              <HiOutlineQuestionMarkCircle className="w-3.5 h-3.5 text-emerald-600" />
              <span>Common Inquiries</span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Frequently Asked Questions
            </h2>
            <p className="text-base sm:text-lg text-slate-600">
              Have questions? We&apos;ve got answers to help you get started right away.
            </p>
          </div>

          {/* 2-Column Accordion Grid */}
          <div className="mt-12 max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 items-start">
            {FAQ_ITEMS.map((faq) => {
              const isOpen = openFaq === faq.id;
              return (
                <div
                  key={faq.id}
                  className={`rounded-2xl border transition-all ${
                    isOpen
                      ? "border-emerald-300 ring-1 ring-emerald-200 bg-emerald-50/20"
                      : "border-slate-200/90 bg-white hover:border-slate-300 shadow-2xs"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(faq.id)}
                    className="w-full p-5 text-left flex items-center justify-between gap-4 cursor-pointer"
                  >
                    <span className="font-bold text-slate-900 text-sm sm:text-base tracking-tight">
                      {faq.question}
                    </span>
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className={`w-5 h-5 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? "rotate-180 text-emerald-700" : ""
                      }`}
                    >
                      <path
                        fillRule="evenodd"
                        d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
                        clipRule="evenodd"
                      />
                    </svg>
                  </button>

                  {isOpen && (
                    <div className="px-5 pb-5 text-xs sm:text-sm text-slate-600 leading-relaxed border-t border-slate-100 pt-3 animate-in fade-in duration-150">
                      {faq.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 4. FINAL CTA BANNER                                          */}
      {/* ============================================================ */}
      <section className="w-full px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20">
        <div className="max-w-6xl mx-auto rounded-3xl bg-[#072420] text-white p-7 sm:p-10 relative overflow-hidden shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 border border-emerald-900/40">
          {/* Subtle Ambient Shape */}
          <div className="absolute top-0 right-0 w-80 h-80 bg-emerald-950/60 rounded-full blur-3xl -z-10" />

          {/* Left Side: WhatsApp Icon & Copy */}
          <div className="flex items-center gap-4 sm:gap-5 text-center md:text-left flex-col md:flex-row">
            <div className="h-12 w-12 sm:h-14 sm:w-14 rounded-2xl bg-[#25d366] text-slate-950 flex items-center justify-center font-bold text-xl sm:text-2xl shrink-0 shadow-lg shadow-emerald-500/20">
              <svg className="w-6 h-6 sm:w-7 sm:h-7 fill-current" viewBox="0 0 24 24">
                <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2Z" />
              </svg>
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl lg:text-3xl font-extrabold tracking-tight">
                Ready to Start Your WhatsApp Journey?
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Join thousands of businesses already using Chatify to connect, engage and grow.
              </p>
            </div>
          </div>

          {/* Right Side: CTA Button with Icon */}
          <div className="relative shrink-0 flex items-center">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-white text-slate-950 font-bold text-sm shadow-md hover:bg-slate-100 transition-all active:scale-[0.98]"
            >
              <span>Get Started Free</span>
              <HiOutlineArrowRight className="w-4 h-4 text-emerald-800" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
