"use client";

import React from "react";
import Link from "next/link";
import {
  LuShoppingBag,
  LuGraduationCap,
  LuBuilding2,
  LuStethoscope,
  LuPlane,
  LuBriefcase,
  LuCheck,
  LuArrowRight,
  LuTrendingUp,
  LuCalendar,
} from "react-icons/lu";

export interface IndustrySolutionItem {
  id: string;
  name: string;
  tagline: string;
  icon: React.ReactNode;
  iconBg: string;
  metric: { value: string; label?: string };
  description: string;
  useCases: string[];
}

export const INDUSTRY_SOLUTIONS: IndustrySolutionItem[] = [
  {
    id: "e-commerce",
    name: "E-Commerce & Retail",
    tagline: "Drive repeat orders and slash cart abandonment",
    icon: <LuShoppingBag className="w-6 h-6 text-emerald-700" />,
    iconBg: "bg-emerald-50 border-emerald-200",
    metric: {
      value: "24.6%",
      label: "Average cart recovery rate via instant WhatsApp alerts",
    },
    description:
      "Transform mobile shoppers into lifelong buyers. Send automated abandoned cart recovery alerts with one-click discount links, dispatch real-time shipping updates, and collect automated Cash-on-Delivery (COD) verifications.",
    useCases: [
      "1-tap abandoned checkout nudges with dynamic cart images",
      "Automated order dispatch, tracking link, and delivery notifications",
      "COD confirmation bots that reduce return-to-origin (RTO) up to 35%",
    ],
  },
  {
    id: "education",
    name: "Education & Coaching",
    tagline: "Speed up admissions and student engagement",
    icon: <LuGraduationCap className="w-6 h-6 text-blue-700" />,
    iconBg: "bg-blue-50 border-blue-200",
    metric: {
      value: "3.2x",
      label: "Faster admissions inquiry conversion and student enrollment",
    },
    description:
      "Engage prospective students the moment they search for programs. Automate admission inquiries, instantly share course syllabus PDFs, dispatch webinar reminder alerts, and send automated fee payment deadline notices.",
    useCases: [
      "24/7 automated brochure and curriculum PDF distribution",
      "Webinar and live demo class attendance reminders with Zoom links",
      "Automated tuition fee payment links and exam schedule broadcasts",
    ],
  },
  {
    id: "real-estate",
    name: "Real Estate",
    tagline: "Qualify high-budget buyers and book site visits",
    icon: <LuBuilding2 className="w-6 h-6 text-purple-700" />,
    iconBg: "bg-purple-50 border-purple-200",
    metric: {
      value: "65%+",
      label: "Site visit show-up rate on WhatsApp alerts",
    },
    description:
      "Real estate deals move fast. Capture leads directly from property portals and social ads, qualify budget and preferred locations using automated questionnaires, share floor plans, and schedule physical site visits without friction.",
    useCases: [
      "Instant architectural brochures and virtual walkthrough videos",
      "Automated location-based and budget-based lead qualification",
      "Site visit confirmation prompts with Google Maps directions",
    ],
  },
  {
    id: "healthcare",
    name: "Healthcare & Clinics",
    tagline: "Automate appointments and eliminate no-shows",
    icon: <LuStethoscope className="w-6 h-6 text-teal-700" />,
    iconBg: "bg-teal-50 border-teal-200",
    metric: {
      value: "58%",
      label: "Reduction in patient appointment no-shows via WhatsApp alerts",
    },
    description:
      "Deliver compassionate, reliable patient communication. Allow patients to book doctor consultations, receive automated visit reminders, access digital diagnostic lab reports, and obtain pre-procedure preparation guidelines.",
    useCases: [
      "Self-serve doctor consultation and diagnostic slot booking",
      "Encrypted digital lab test report dispatch directly to WhatsApp",
      "Pre-appointment fasting instructions and follow-up care check-ins",
    ],
  },
  {
    id: "travel",
    name: "Travel & Hospitality",
    tagline: "Deliver seamless guest itineraries and updates",
    icon: <LuPlane className="w-6 h-6 text-amber-700" />,
    iconBg: "bg-amber-50 border-amber-200",
    metric: {
      value: "92%",
      label: "Guest satisfaction on instant concierge replies",
    },
    description:
      "Provide travelers with an always-accessible digital concierge. Send boarding passes, hotel check-in details, real-time flight itinerary updates, localized tour recommendations, and collect instant post-stay guest reviews.",
    useCases: [
      "Instant hotel booking confirmations and digital room key instructions",
      "Real-time flight gate changes and excursion reminder alerts",
      "WhatsApp concierge for room service, late checkouts, and local guides",
    ],
  },
  {
    id: "agencies",
    name: "Agencies & Marketing Teams",
    tagline: "Manage multi-brand clients from a single unified hub",
    icon: <LuBriefcase className="w-6 h-6 text-rose-700" />,
    iconBg: "bg-rose-50 border-rose-200",
    metric: {
      value: "10x",
      label: "Faster campaign turnaround across multi-brand client accounts",
    },
    description:
      "Scale WhatsApp marketing as a profitable agency service. Manage multiple client WhatsApp Business numbers, organize broadcast campaign approvals, and deliver white-glove analytical performance reports under isolated client accounts.",
    useCases: [
      "Multi-workspace architecture with granular client access controls",
      "Scheduled broadcast approvals and shared creative assets",
      "Automated campaign performance reporting for client stakeholder meetings",
    ],
  },
];

interface IndustrySolutionsSectionProps {
  onOpenDemoModal: () => void;
}

export function IndustrySolutionsSection({
  onOpenDemoModal,
}: IndustrySolutionsSectionProps) {
  return (
    <section id="industry-solutions" className="py-10 sm:py-14 bg-slate-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="max-w-3xl mx-auto text-center space-y-4 mb-8 sm:mb-10">
          <span className="inline-block text-xs font-bold tracking-wider uppercase text-[#075e54] bg-emerald-100/70 border border-emerald-200 px-3 py-1 rounded-full">
            Tailored Industry Workflows
          </span>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Proven WhatsApp Playbooks for Your Industry
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Every vertical has unique operational demands. Chatify comes
            pre-configured with industry-specific templates, routing rules, and
            automation blueprints.
          </p>
        </div>

        {/* 6 Industry Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
          {INDUSTRY_SOLUTIONS.map((item) => (
            <div
              key={item.id}
              className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-xs hover:shadow-md hover:border-slate-300 transition-all flex flex-col justify-between group text-left"
            >
              <div className="space-y-4">
                {/* Header Row */}
                <div className="flex items-center justify-between">
                  <div
                    className={`w-12 h-12 rounded-xl ${item.iconBg} border flex items-center justify-center transition-transform group-hover:scale-105`}
                  >
                    {item.icon}
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 inline-block">
                      {item.metric.value}
                    </span>
                  </div>
                </div>

                {/* Name & Tagline */}
                <div>
                  <h3 className="text-xl font-bold text-slate-900 tracking-tight group-hover:text-[#075e54] transition-colors">
                    {item.name}
                  </h3>
                  <p className="text-xs font-semibold text-emerald-700 mt-0.5">
                    {item.tagline}
                  </p>
                  <p className="mt-2.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.description}
                  </p>
                </div>

                {/* Workflow Use Cases */}
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                    Industry Workflows
                  </span>
                  {item.useCases.map((uc, idx) => (
                    <div
                      key={idx}
                      className="flex items-start gap-2 text-xs text-slate-700"
                    >
                      <LuCheck className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                      <span>{uc}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Centered Book a Demo CTA */}
        <div className="mt-10 sm:mt-12 flex justify-center text-center">
          <button
            type="button"
            onClick={onOpenDemoModal}
            className="inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-xl font-bold text-white bg-[#075e54] hover:bg-[#064e46] transition-all duration-200 shadow-sm hover:shadow-md hover:-translate-y-0.5 active:scale-[0.98] text-sm sm:text-base cursor-pointer"
          >
            <LuCalendar className="w-4 h-4 text-emerald-300" />
            <span>Book a Demo</span>
          </button>
        </div>
      </div>
    </section>
  );
}
