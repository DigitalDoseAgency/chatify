"use client";

import React, { useState } from "react";
import Link from "next/link";
import { type SessionUser } from "@/lib/auth";
import { type Plan } from "@/lib/db/schema/plans";

export interface LandingPricingProps {
  user?: SessionUser | null;
  dashboardHref?: string;
  initialPlans?: Plan[];
}

/**
 * Standard working plans matching the active database tiers.
 * Used as high-fidelity fallback to ensure pricing cards always render
 * accurately even if database connection is deferred.
 */
const DEFAULT_WORKING_PLANS: Plan[] = [
  {
    id: "7ba03396-956b-4fc0-aad2-f26f4b0cf00e",
    name: "Free Trial",
    slug: "free-trial",
    description: "Introductory tier for businesses evaluating WhatsApp Cloud API integration.",
    price: "0.00",
    currency: "INR",
    billingCycle: "monthly",
    isTrialEnabled: true,
    trialDays: 14,
    razorpayPlanId: null,
    maxWhatsappNumbers: 1,
    maxTeamMembers: 1,
    maxContacts: 500,
    maxCampaigns: 5,
    maxMessages: 250,
    features: {
      broadcasts: "250 Daily Messages",
      flow_builder: true,
      community_support: true,
    },
    isActive: true,
    isPublic: true,
    sortOrder: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "a20442cc-d188-4ff6-8a73-0627540b0bef",
    name: "Starter Growth",
    slug: "starter-growth",
    description: "Designed for small businesses launching transactional and marketing alerts.",
    price: "999.00",
    currency: "INR",
    billingCycle: "monthly",
    isTrialEnabled: true,
    trialDays: 7,
    razorpayPlanId: null,
    maxWhatsappNumbers: 1,
    maxTeamMembers: 3,
    maxContacts: 2500,
    maxCampaigns: 25,
    maxMessages: 25000,
    features: {
      broadcasts: "1,000 Daily Messages",
      flow_builder: true,
      email_support: true,
      click_to_whatsapp_ads: true,
    },
    isActive: true,
    isPublic: true,
    sortOrder: 2,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
  {
    id: "ae765340-3e5c-4fae-9686-2d4ee3b4c748",
    name: "Professional Pro",
    slug: "professional-pro",
    description: "High-throughput messaging with advanced Meta Catalog commerce and AI assistant.",
    price: "2499.00",
    currency: "INR",
    billingCycle: "monthly",
    isTrialEnabled: true,
    trialDays: 7,
    razorpayPlanId: null,
    maxWhatsappNumbers: 2,
    maxTeamMembers: 10,
    maxContacts: 25000,
    maxCampaigns: 100,
    maxMessages: 100000,
    features: {
      ai_copilot: true,
      broadcasts: "10,000 Daily Messages",
      catalog_sync: true,
      priority_support: true,
      adaptive_throttling: true,
    },
    isActive: true,
    isPublic: true,
    sortOrder: 3,
    createdAt: new Date(),
    updatedAt: new Date(),
  },
];

export default function LandingPricing({
  user,
  dashboardHref = "/dashboard",
  initialPlans = [],
}: LandingPricingProps) {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  // Use provided initialPlans or seamless fallback to active working tiers
  const activePlans =
    initialPlans && initialPlans.length > 0 ? initialPlans : DEFAULT_WORKING_PLANS;

  const plans = activePlans.map((plan) => {
    const numPrice = parseFloat(plan.price);
    const yearlyPrice = Math.round(numPrice * 0.8);
    const isPro = plan.slug.includes("pro") || plan.slug.includes("scale");
    const isStarter = plan.slug.includes("starter") || plan.slug.includes("growth");
    const isFree = numPrice === 0;

    // Build comprehensive feature list with rich platform capabilities
    const features: string[] = [];

    // 1. WhatsApp numbers & agent seats
    features.push(
      `${plan.maxWhatsappNumbers} Official WhatsApp Number${plan.maxWhatsappNumbers > 1 ? "s" : ""}`
    );
    features.push(
      `${plan.maxTeamMembers} Team Support Agent Seat${plan.maxTeamMembers > 1 ? "s" : ""}`
    );

    // 2. Contact and campaign quotas
    features.push(`${plan.maxContacts.toLocaleString()} Active Contacts`);
    features.push(`${plan.maxCampaigns} Broadcast Campaigns / month`);

    // 3. Daily message throughput
    const planFeatures = (plan.features as Record<string, unknown>) || {};
    if (planFeatures.broadcasts && typeof planFeatures.broadcasts === "string") {
      features.push(`${planFeatures.broadcasts} Dispatch Speed`);
    } else if (plan.maxMessages) {
      features.push(`${plan.maxMessages.toLocaleString()} Messages / month`);
    }

    // 4. Advanced capabilities based on tier
    if (planFeatures.flow_builder) {
      features.push("Visual Flow Builder & State Machines");
    }
    if (planFeatures.click_to_whatsapp_ads) {
      features.push("Click-to-WhatsApp Ads Lead Capture");
    }
    if (planFeatures.catalog_sync) {
      features.push("Catalog Commerce Sync");
    }
    if (planFeatures.ai_copilot) {
      features.push("AI Copilot & Smart Chatbots");
    }
    if (planFeatures.adaptive_throttling) {
      features.push("Adaptive Dispatch Throttling");
    }

    // 5. Payment & Support
    if (!isFree) {
      features.push("UPI Autopay & Card e-Mandates");
    }
    if (planFeatures.priority_support) {
      features.push("24/7 Dedicated Priority Support");
    } else if (planFeatures.email_support) {
      features.push("Fast Email Support");
    } else {
      features.push("Community Support");
    }

    // Trial description
    let trialPill = "";
    if (isFree) {
      trialPill = "14-Day Free Evaluation • No Card Required";
    } else {
      trialPill = "7-Day Free Trial • ₹2 Refundable Mandate";
    }

    return {
      id: plan.id,
      name: plan.name,
      badge: isPro ? "Most Popular" : isStarter ? "Best for Starters" : "Free Trial",
      priceMonthly: isFree ? "0" : numPrice.toLocaleString("en-IN"),
      priceYearly: isFree ? "0" : yearlyPrice.toLocaleString("en-IN"),
      yearlyTotal: isFree ? "0" : (yearlyPrice * 12).toLocaleString("en-IN"),
      currency: "₹",
      isFree,
      description:
        plan.description ||
        "Official WhatsApp Cloud API subscription tier with zero per-message markup.",
      trialPill,
      quotas: {
        contacts: plan.maxContacts.toLocaleString(),
        campaigns: plan.maxCampaigns,
        agents: plan.maxTeamMembers,
        numbers: plan.maxWhatsappNumbers,
      },
      features,
      popular: isPro,
      cta: user
        ? "Manage in Plans Desk"
        : `Start ${plan.trialDays || (isFree ? 14 : 7)}-Day Free Trial`,
      href: user ? `/plans?select=${plan.slug}` : `/register?plan=${plan.slug}`,
    };
  });

  return (
    <section id="pricing" className="py-20 sm:py-28 bg-slate-50/60 border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="text-xs sm:text-sm font-bold tracking-wider text-[#008069] uppercase bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Transparent Pricing
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-800 tracking-tight">
            Simple, Transparent Plans with Zero Message Markup
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            Pay only for portal capabilities. Meta conversation fees are billed directly to your corporate card at cost.
          </p>

          {/* Billing Cycle Switcher */}
          <div className="mt-8 inline-flex items-center p-1 rounded-xl bg-slate-200/70 border border-slate-300/80">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all duration-150 cursor-pointer ${
                billingCycle === "monthly"
                  ? "bg-white text-slate-800 shadow-xs"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`flex items-center gap-1.5 px-5 py-2 rounded-lg text-xs sm:text-sm font-bold transition-all duration-150 cursor-pointer ${
                billingCycle === "yearly"
                  ? "bg-[#008069] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-800"
              }`}
            >
              <span>Annual Billing</span>
              <span
                className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${
                  billingCycle === "yearly"
                    ? "bg-emerald-400 text-white"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                Save 20%
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Cards Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          {plans.map((tier, idx) => (
            <div
              key={idx}
              className={`relative rounded-xl p-6 sm:p-8 flex flex-col justify-between transition-all duration-300 ${
                tier.popular
                  ? "bg-white border-2 border-[#008069] shadow-lg shadow-emerald-600/10 lg:-translate-y-2"
                  : "bg-white border border-slate-200/90 shadow-xs hover:border-slate-300"
              }`}
            >
              {/* Popular Badge */}
              {tier.popular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#008069] text-white text-[11px] font-extrabold tracking-wider uppercase px-3 py-1 rounded-full shadow-xs">
                  {tier.badge}
                </div>
              )}

              <div>
                {/* Header */}
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xl font-bold text-slate-800">{tier.name}</h3>
                  {!tier.popular && (
                    <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                      {tier.badge}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-600 min-h-[34px] mb-4 leading-relaxed">
                  {tier.description}
                </p>

                {/* Free Trial / Mandate Badge */}
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200/80 mb-5">
                  <svg className="w-3.5 h-3.5 text-[#008069] shrink-0" fill="currentColor" viewBox="0 0 20 20">
                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                  </svg>
                  <span>{tier.trialPill}</span>
                </div>

                {/* Pricing Number */}
                <div className="flex items-baseline gap-1 mb-2 pb-4 border-b border-slate-100">
                  <span className="text-2xl font-bold text-slate-800">{tier.currency}</span>
                  <span className="text-4xl sm:text-5xl font-extrabold text-slate-800 tracking-tight">
                    {billingCycle === "monthly" ? tier.priceMonthly : tier.priceYearly}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">/ month</span>
                </div>
                {billingCycle === "yearly" && !tier.isFree && (
                  <p className="text-[11px] text-slate-500 mb-5">
                    Billed annually at ₹{tier.yearlyTotal} / year (Save 20%)
                  </p>
                )}
                {billingCycle === "monthly" && !tier.isFree && (
                  <p className="text-[11px] text-slate-500 mb-5">
                    Billed monthly via Razorpay UPI Autopay or Card
                  </p>
                )}
                {tier.isFree && (
                  <p className="text-[11px] text-slate-500 mb-5">
                    100% Free evaluation with full live chat testing
                  </p>
                )}

                {/* Key Capacity Quotas Overview */}
                <div className="mb-6 p-3 rounded-lg bg-slate-50/80 border border-slate-200/70 text-xs space-y-1.5">
                  <div className="flex justify-between items-center text-slate-700">
                    <span className="text-slate-500">Active Contacts:</span>
                    <span className="font-semibold text-slate-800">{tier.quotas.contacts}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-700">
                    <span className="text-slate-500">Monthly Broadcasts:</span>
                    <span className="font-semibold text-slate-800">{tier.quotas.campaigns} campaigns</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-700">
                    <span className="text-slate-500">Team Support Seats:</span>
                    <span className="font-semibold text-slate-800">{tier.quotas.agents} agent{tier.quotas.agents > 1 ? "s" : ""}</span>
                  </div>
                  <div className="flex justify-between items-center text-slate-700">
                    <span className="text-slate-500">WhatsApp Numbers:</span>
                    <span className="font-semibold text-slate-800">{tier.quotas.numbers} official number{tier.quotas.numbers > 1 ? "s" : ""}</span>
                  </div>
                </div>

                {/* Detailed Features List */}
                <div className="mb-6">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block mb-3">
                    Plan Entitlements
                  </span>
                  <ul className="space-y-2.5">
                    {tier.features.map((feature, fIdx) => (
                      <li key={fIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                        <svg
                          className="w-4 h-4 text-[#008069] shrink-0 mt-0.5"
                          fill="currentColor"
                          viewBox="0 0 20 20"
                        >
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              {/* Action Button */}
              <div className="pt-4 border-t border-slate-100">
                <Link
                  href={tier.href}
                  className={`w-full flex items-center justify-center gap-2 py-3 px-6 rounded-lg text-sm font-bold transition-all duration-150 active:scale-[0.98] ${
                    tier.popular
                      ? "bg-[#008069] text-white hover:bg-[#00725c] shadow-sm"
                      : "bg-white hover:bg-emerald-50 text-[#008069] border border-[#008069]"
                  }`}
                >
                  <span>{tier.cta}</span>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                    <path
                      fillRule="evenodd"
                      d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                      clipRule="evenodd"
                    />
                  </svg>
                </Link>
              </div>
            </div>
          ))}
        </div>

        {/* Informative Callout: Direct Meta Billing Decoupling */}
        <div className="mt-12 rounded-xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-xs">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-[#008069] flex items-center justify-center shrink-0 border border-emerald-200/80">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
                  />
                </svg>
              </div>
              <div>
                <h4 className="text-base font-bold text-slate-800">
                  Zero Message Markup Guarantee
                </h4>
                <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-3xl leading-relaxed">
                  Chatify only bills for platform software access. Meta WhatsApp conversation charges (marketing, utility, authentication, service) are debited directly to your corporate payment card inside Meta Business Manager with 0% intermediary markup.
                </p>
              </div>
            </div>

            <div className="shrink-0 flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-[#008069] border border-emerald-200/80">
                <span className="w-2 h-2 rounded-full bg-[#008069]" />
                Direct Meta Invoicing
              </span>
            </div>
          </div>
        </div>

        {/* Enterprise & Custom High-Throughput Solutions */}
        <div className="mt-6 rounded-xl bg-emerald-50/50 border border-emerald-200/80 p-6 sm:p-7">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#008069] block mb-1">
                Enterprise & High-Volume Operations
              </span>
              <h4 className="text-lg font-bold text-slate-800">
                Need more than 25,000 contacts or dedicated throughput?
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
                We provide custom multi-WABA setups, dedicated BullMQ queue throughput, enterprise SLAs, and tailored database migrations.
              </p>
            </div>
            <Link
              href={user ? "/plans" : "/register"}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg text-xs sm:text-sm font-bold bg-[#008069] text-white hover:bg-[#00725c] transition-all duration-150 shrink-0"
            >
              <span>{user ? "Explore Enterprise in Plans" : "Contact Enterprise Team"}</span>
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                <path
                  fillRule="evenodd"
                  d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z"
                  clipRule="evenodd"
                />
              </svg>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
