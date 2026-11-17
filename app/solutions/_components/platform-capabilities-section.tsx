"use client";

import React from "react";
import {
  LuSend,
  LuLayers,
  LuInbox,
  LuBot,
  LuUsers,
  LuShoppingBag,
  LuTarget,
  LuChartColumnIncreasing,
  LuPuzzle,
} from "react-icons/lu";

export interface PlatformCapabilityItem {
  id: string;
  name: string;
  icon: React.ReactNode;
  iconBg: string;
  description: string;
  highlight?: string;
}

export interface PlatformPillar {
  id: string;
  category: string;
  title: string;
  description: string;
  items: PlatformCapabilityItem[];
}

export const PLATFORM_PILLARS: PlatformPillar[] = [
  {
    id: "broadcast-growth",
    category: "Broadcast & Growth",
    title: "Messaging & Outreach",
    description:
      "Send high-deliverability broadcasts, scheduled campaigns, and ads that drive direct inbound chats.",
    items: [
      {
        id: "bulk-messaging",
        name: "Bulk Messaging",
        icon: <LuSend className="w-5 h-5 text-emerald-700" />,
        iconBg: "bg-emerald-50 border-emerald-200",
        description:
          "Dispatch high-speed broadcasts to verified opt-in contacts with delivery receipts and zero number blockages.",
        highlight: "1,000+ msgs/sec",
      },
      {
        id: "campaign-management",
        name: "Campaign Management",
        icon: <LuLayers className="w-5 h-5 text-blue-700" />,
        iconBg: "bg-blue-50 border-blue-200",
        description:
          "Schedule promotional drips, manage recurring broadcasts, and personalize variables dynamically from CSV or CRM lists.",
        highlight: "Automated schedules",
      },
      {
        id: "ads-management",
        name: "Click-to-WhatsApp Ads",
        icon: <LuTarget className="w-5 h-5 text-cyan-700" />,
        iconBg: "bg-cyan-50 border-cyan-200",
        description:
          "Track Click-to-WhatsApp ads running across Facebook and Instagram with granular attribution and immediate welcome sequences.",
        highlight: "Source tracking",
      },
    ],
  },
  {
    id: "conversations-commerce",
    category: "Conversations & Commerce",
    title: "Team Inbox & Automation",
    description:
      "Manage multi-agent collaboration, visual chatbot flows, and native in-chat product catalogs.",
    items: [
      {
        id: "team-inbox",
        name: "Team Shared Inbox",
        icon: <LuInbox className="w-5 h-5 text-purple-700" />,
        iconBg: "bg-purple-50 border-purple-200",
        description:
          "Empower your entire customer support and sales squad to reply under one brand number with assignments and private notes.",
        highlight: "Collision detection",
      },
      {
        id: "chatbot-automation",
        name: "Chatbot Automation",
        icon: <LuBot className="w-5 h-5 text-teal-700" />,
        iconBg: "bg-teal-50 border-teal-200",
        description:
          "Build visual branching menus, automated keyword triggers, working-hour responses, and multi-step qualification surveys.",
        highlight: "Visual flow builder",
      },
      {
        id: "whatsapp-catalog",
        name: "WhatsApp Catalog",
        icon: <LuShoppingBag className="w-5 h-5 text-rose-700" />,
        iconBg: "bg-rose-50 border-rose-200",
        description:
          "Sync multi-product inventory directly with WhatsApp. Let buyers explore product collections and checkout in chat.",
        highlight: "In-chat checkout",
      },
    ],
  },
  {
    id: "data-infrastructure",
    category: "Data & Infrastructure",
    title: "CRM & Integrations",
    description:
      "Organize customer contacts, monitor live delivery metrics, and sync seamlessly with your stack.",
    items: [
      {
        id: "customer-management",
        name: "Customer Management",
        icon: <LuUsers className="w-5 h-5 text-indigo-700" />,
        iconBg: "bg-indigo-50 border-indigo-200",
        description:
          "Maintain a comprehensive contact directory with custom tags, lifetime order values, interaction logs, and opt-in histories.",
        highlight: "Custom tag filters",
      },
      {
        id: "analytics",
        name: "Analytics & Reports",
        icon: <LuChartColumnIncreasing className="w-5 h-5 text-emerald-700" />,
        iconBg: "bg-emerald-50 border-emerald-200",
        description:
          "Track delivered, read, clicked, and conversion metrics in real-time. Export granular CSV data and agent response logs.",
        highlight: "Real-time metrics",
      },
      {
        id: "integrations",
        name: "Integrations & APIs",
        icon: <LuPuzzle className="w-5 h-5 text-slate-700" />,
        iconBg: "bg-slate-100 border-slate-300",
        description:
          "Connect seamlessly to your tech stack via REST APIs, webhooks, Zapier, Make, Zoho CRM, HubSpot, and Google Sheets.",
        highlight: "Bi-directional sync",
      },
    ],
  },
];

// Flat list for any consumers requiring flat capability array
export const PLATFORM_CAPABILITIES: PlatformCapabilityItem[] = PLATFORM_PILLARS.flatMap(
  (pillar) => pillar.items
);

export function PlatformCapabilitiesSection() {
  return (
    <section id="platform-capabilities" className="py-10 sm:py-14 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header - Clean, No Clutter Badge, No AI Fluff */}
        <div className="max-w-3xl mx-auto text-center space-y-3 mb-8 sm:mb-10">
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Complete Capabilities Under One Roof
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Everything your business needs to scale on WhatsApp without cobbling together separate plugins, brittle webhooks, or risky unofficial tools.
          </p>
        </div>

        {/* 3-Pillar Architectural Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-7">
          {PLATFORM_PILLARS.map((pillar) => (
            <div
              key={pillar.id}
              className="bg-slate-50/70 rounded-3xl border border-slate-200 p-5 sm:p-6 flex flex-col justify-between"
            >
              <div>
                {/* Pillar Header */}
                <div className="mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#075e54]">
                    {pillar.category}
                  </span>
                </div>
                <h3 className="text-lg font-bold text-slate-900 mb-1">
                  {pillar.title}
                </h3>
                <p className="text-xs text-slate-500 mb-5 leading-relaxed">
                  {pillar.description}
                </p>

                {/* Capability Cards Stack */}
                <div className="space-y-3">
                  {pillar.items.map((cap) => (
                    <div
                      key={cap.id}
                      className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all text-left"
                    >
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl ${cap.iconBg} border flex items-center justify-center shrink-0 mt-0.5`}
                        >
                          {cap.icon}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="text-sm font-bold text-slate-900">
                            {cap.name}
                          </h4>
                          <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                            {cap.description}
                          </p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
