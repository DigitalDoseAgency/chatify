"use client";

import React, { useState } from "react";
import Link from "next/link";
import { type SessionUser } from "@/lib/auth";

export interface LandingPricingProps {
  user?: SessionUser | null;
  dashboardHref?: string;
}

export default function LandingPricing({
  user,
  dashboardHref = "/dashboard",
}: LandingPricingProps) {
  const [billingCycle, setBillingCycle] = useState<"monthly" | "yearly">("monthly");

  const plans = [
    {
      name: "Starter Growth",
      badge: "Best for Starters",
      priceMonthly: "999",
      priceYearly: "799",
      currency: "₹",
      description: "Everything you need to launch official WhatsApp broadcasts and support.",
      features: [
        "1 Official WhatsApp Number",
        "3 Team Support Agents",
        "2,500 Active Contacts",
        "25 Broadcast Campaigns / month",
        "Visual Flow & Bot Builder",
        "14-Day Free Trial Included",
      ],
      popular: false,
      cta: user ? "Access in Dashboard" : "Start 14-Day Free Trial",
      href: user ? dashboardHref : "/register",
    },
    {
      name: "Professional Scale",
      badge: "Most Popular",
      priceMonthly: "2,499",
      priceYearly: "1,999",
      currency: "₹",
      description: "Designed for scaling brands needing higher limits, team collaboration, and catalog commerce.",
      features: [
        "3 Official WhatsApp Numbers",
        "10 Team Support Agents",
        "25,000 Active Contacts",
        "Unlimited Broadcast Campaigns",
        "Meta Catalog & WhatsApp Commerce",
        "Real-Time WebSocket Live Chat",
        "Priority Meta Cloud API Queue",
      ],
      popular: true,
      cta: user ? "Upgrade in Dashboard" : "Start 14-Day Free Trial",
      href: user ? dashboardHref : "/register",
    },
    {
      name: "Enterprise Custom",
      badge: "High Volume",
      priceMonthly: "6,999",
      priceYearly: "5,599",
      currency: "₹",
      description: "For high-volume enterprises requiring dedicated throughput, custom integrations, and SLA.",
      features: [
        "Unlimited WhatsApp Numbers",
        "Unlimited Team Support Agents",
        "100,000+ Active Contacts",
        "Dedicated High-Throughput Dispatch Engine",
        "Custom Webhook & Meta CAPI Sync",
        "Meta Verified Green Tick Assistance",
        "24/7 Dedicated Account Manager",
      ],
      popular: false,
      cta: user ? "Contact Support in Dashboard" : "Contact Sales",
      href: user ? dashboardHref : "/register",
    },
  ];

  return (
    <section id="pricing" className="py-20 sm:py-28 bg-slate-50/60 border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-3xl mx-auto mb-12">
          <span className="text-xs sm:text-sm font-bold tracking-wider text-[#075e54] uppercase bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Transparent Pricing
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Simple, Transparent Plans with Zero Message Markup
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            Pay only for portal capabilities. You pay Meta directly for conversation fees at official base cost.
          </p>

          {/* Billing Cycle Switcher */}
          <div className="mt-8 inline-flex items-center p-1 rounded-2xl bg-slate-200/70 border border-slate-300/80">
            <button
              type="button"
              onClick={() => setBillingCycle("monthly")}
              className={`px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 cursor-pointer ${
                billingCycle === "monthly"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setBillingCycle("yearly")}
              className={`flex items-center gap-1.5 px-5 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-150 cursor-pointer ${
                billingCycle === "yearly"
                  ? "bg-[#075e54] text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <span>Annual Billing</span>
              <span className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-full ${billingCycle === "yearly" ? "bg-[#25d366] text-white" : "bg-emerald-100 text-emerald-800"}`}>
                Save 20%
              </span>
            </button>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-stretch">
          {plans.map((tier, idx) => (
            <div
              key={idx}
              className={`relative rounded-3xl p-8 flex flex-col justify-between transition-all duration-300 ${
                tier.popular
                  ? "bg-white border-2 border-[#25d366] shadow-xl shadow-emerald-600/10 lg:-translate-y-2"
                  : "bg-white border border-slate-200/90 shadow-xs hover:border-slate-300"
              }`}
            >
              {tier.popular && (
                <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-[#25d366] text-white text-[11px] font-extrabold tracking-wider uppercase px-3 py-1 rounded-full shadow-xs">
                  {tier.badge}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-xl font-bold text-slate-900">
                    {tier.name}
                  </h3>
                  {!tier.popular && (
                    <span className="text-[11px] font-semibold text-slate-500 bg-slate-100 px-2.5 py-1 rounded-full">
                      {tier.badge}
                    </span>
                  )}
                </div>

                <p className="text-xs text-slate-500 min-h-[32px] mb-6">
                  {tier.description}
                </p>

                <div className="flex items-baseline gap-1 mb-6 pb-6 border-b border-slate-100">
                  <span className="text-2xl font-bold text-slate-900">{tier.currency}</span>
                  <span className="text-4xl sm:text-5xl font-extrabold text-slate-900 tracking-tight">
                    {billingCycle === "monthly" ? tier.priceMonthly : tier.priceYearly}
                  </span>
                  <span className="text-xs text-slate-500 font-medium">/ month</span>
                </div>

                {/* Features List */}
                <ul className="space-y-3 mb-8">
                  {tier.features.map((feature, fIdx) => (
                    <li key={fIdx} className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700">
                      <svg className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" fill="currentColor" viewBox="0 0 20 20">
                        <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                      </svg>
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <Link
                  href={tier.href}
                  className={`w-full flex items-center justify-center gap-2 py-3 px-6 rounded-2xl text-sm font-bold transition-all duration-150 active:scale-[0.98] ${
                    tier.popular
                      ? "bg-[#25d366] text-white hover:bg-[#20bd5a] shadow-md shadow-[#25d366]/25"
                      : "bg-[#075e54] text-white hover:bg-[#064e46]"
                  }`}
                >
                  <span>{tier.cta}</span>
                  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                    <path fillRule="evenodd" d="M3 10a.75.75 0 01.75-.75h10.638L10.23 5.29a.75.75 0 111.04-1.08l5.5 5.25a.75.75 0 010 1.08l-5.5 5.25a.75.75 0 11-1.04-1.08l4.158-3.96H3.75A.75.75 0 013 10z" clipRule="evenodd" />
                  </svg>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
