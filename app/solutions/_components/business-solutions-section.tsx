"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  LuMegaphone,
  LuTrendingUp,
  LuHeadphones,
  LuBot,
  LuShoppingBag,
  LuTarget,
  LuCheck,
} from "react-icons/lu";

export interface BusinessSolutionItem {
  id: string;
  title: string;
  category: string;
  icon: React.ReactNode;
  iconBg: string;
  description: string;
  features: string[];
  targetGoalId: string;
}

export const BUSINESS_SOLUTIONS: BusinessSolutionItem[] = [
  {
    id: "marketing",
    title: "WhatsApp Marketing",
    category: "Acquisition & Retention",
    icon: <LuMegaphone className="w-6 h-6 text-emerald-700" />,
    iconBg: "bg-emerald-50 border-emerald-200",
    description:
      "Broadcast promotional campaigns, seasonal product drops, and personalized alerts to thousands of opted-in customers with verified 98% open rates.",
    features: [
      "Custom contact segmentation and tags",
      "Dynamic template variables (name, coupon, balance)",
      "Automated scheduling and recurring campaigns",
      "Real-time delivery, read, and click tracking",
    ],
    targetGoalId: "goal-engage",
  },
  {
    id: "sales",
    title: "Sales Automation",
    category: "Pipeline & Conversion",
    icon: <LuTrendingUp className="w-6 h-6 text-blue-700" />,
    iconBg: "bg-blue-50 border-blue-200",
    description:
      "Accelerate sales velocity by instantly qualifying inbound prospects, scheduling discovery calls, and routing high-value leads to closing agents.",
    features: [
      "Instant lead qualification questionnaires",
      "Automated round-robin sales agent assignment",
      "Live deal stage tracking & CRM sync",
      "One-tap payment links and invoice delivery",
    ],
    targetGoalId: "goal-leads",
  },
  {
    id: "support",
    title: "Customer Support",
    category: "Service & Retention",
    icon: <LuHeadphones className="w-6 h-6 text-purple-700" />,
    iconBg: "bg-purple-50 border-purple-200",
    description:
      "Transform customer satisfaction with a shared multi-agent inbox, SLA alerts, private teammate notes, and automated ticket resolution workflows.",
    features: [
      "Collaborative multi-agent live chat inbox",
      "Private internal teammate mentions and notes",
      "Quick-reply canned responses and shortcuts",
      "Resolution time SLA analytics and CSAT tracking",
    ],
    targetGoalId: "goal-cx",
  },
  {
    id: "ai-automation",
    title: "AI-Powered Automation",
    category: "Intelligent Workflows",
    icon: <LuBot className="w-6 h-6 text-teal-700" />,
    iconBg: "bg-teal-50 border-teal-200",
    description:
      "Deploy 24/7 intelligent conversational agents that understand customer inquiries, provide contextual answers, and escalate complex cases seamlessly.",
    features: [
      "Context-aware FAQ and knowledge base resolution",
      "No-code visual drag-and-drop workflow builder",
      "Working-hours detection and out-of-office drips",
      "Failsafe human agent handover triggers",
    ],
    targetGoalId: "goal-automate",
  },
  {
    id: "commerce",
    title: "WhatsApp Commerce",
    category: "In-Chat Purchasing",
    icon: <LuShoppingBag className="w-6 h-6 text-amber-700" />,
    iconBg: "bg-amber-50 border-amber-200",
    description:
      "Enable frictionless in-chat browsing with native WhatsApp catalogs, multi-item shopping carts, payment processing, and abandoned cart alerts.",
    features: [
      "Direct Meta product catalog synchronization",
      "Interactive multi-item shopping cart in chat",
      "Automated abandoned cart recovery reminders",
      "Instant Cash-on-Delivery (COD) verification",
    ],
    targetGoalId: "goal-sales",
  },
  {
    id: "click-to-whatsapp-ads",
    title: "Click-to-WhatsApp Ads",
    category: "Paid Acquisition",
    icon: <LuTarget className="w-6 h-6 text-rose-700" />,
    iconBg: "bg-rose-50 border-rose-200",
    description:
      "Connect Facebook and Instagram ads directly into WhatsApp conversations, eliminating slow landing page bounce rates and driving higher conversion rates.",
    features: [
      "Native Meta Ads Manager campaign attribution",
      "Pre-filled context messages from specific ad creatives",
      "Automated welcome sequences and lead capture",
      "Real-time Cost-Per-Acquisition (CPA) analytics",
    ],
    targetGoalId: "goal-leads",
  },
];

export function BusinessSolutionsSection() {
  const [isVisible, setIsVisible] = useState(false);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!sectionRef.current) return;

    if (typeof IntersectionObserver === "undefined") {
      setIsVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.1, rootMargin: "60px" }
    );

    observer.observe(sectionRef.current);

    return () => observer.disconnect();
  }, []);

  return (
    <section
      id="business-solutions"
      ref={sectionRef}
      className="py-10 sm:py-14 bg-slate-50"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div
          className={`max-w-3xl mx-auto text-center space-y-4 mb-8 sm:mb-10 transition-all duration-700 ease-out ${
            isVisible ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Engineered for Every Stage of the Customer Journey
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            From initial lead generation through paid ads to post-purchase retention and 24/7 automated support, Chatify equips your entire organization on WhatsApp.
          </p>
        </div>

        {/* 6 Solution Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {BUSINESS_SOLUTIONS.map((item, idx) => (
            <div
              key={item.id}
              className={`transition-all duration-600 ease-out ${
                isVisible
                  ? "opacity-100 translate-y-0"
                  : "opacity-0 translate-y-8"
              }`}
              style={{ transitionDelay: `${idx * 80}ms` }}
            >
              <div className="h-full bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-xs hover:shadow-xl hover:shadow-slate-900/5 hover:border-emerald-300 hover:-translate-y-1.5 transition-all duration-300 flex flex-col justify-between group text-left cursor-default">
                <div className="space-y-4">
                  {/* Top Row: Icon & Category */}
                  <div className="flex items-center justify-between">
                    <div
                      className={`w-12 h-12 rounded-xl ${item.iconBg} border flex items-center justify-center transition-transform duration-300 group-hover:scale-110 group-hover:rotate-2`}
                    >
                      {item.icon}
                    </div>
                    <span className="text-xs font-semibold text-slate-500 bg-slate-100 group-hover:bg-emerald-50 group-hover:text-emerald-800 transition-colors duration-200 px-2.5 py-1 rounded-md">
                      {item.category}
                    </span>
                  </div>

                  {/* Heading & Description */}
                  <div>
                    <h3 className="text-xl font-bold text-slate-900 tracking-tight group-hover:text-[#075e54] transition-colors duration-200">
                      {item.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed font-normal">
                      {item.description}
                    </p>
                  </div>

                  {/* Feature Bullets */}
                  <div className="pt-2 border-t border-slate-100 space-y-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                      Key Capabilities
                    </span>
                    {item.features.map((feature, fIdx) => (
                      <div
                        key={fIdx}
                        className="flex items-start gap-2 text-xs text-slate-700 group-hover:text-slate-900 transition-colors duration-200"
                      >
                        <LuCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5 group-hover:scale-110 transition-transform duration-200" />
                        <span>{feature}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

