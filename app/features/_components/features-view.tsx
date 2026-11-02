"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FaWhatsapp } from "react-icons/fa6";
import { BookDemoModal } from "@/components/landing/BookDemoModal";
import {
  HiSparkles,
  HiCheck,
  HiXMark,
  HiArrowRight,
  HiOutlineMegaphone,
  HiOutlineChatBubbleLeftRight,
  HiOutlineShoppingBag,
  HiOutlineBolt,
  HiOutlineUsers,
  HiOutlineShieldCheck,
  HiOutlineCheckBadge,
  HiOutlineSparkles,
  HiOutlineExclamationTriangle,
  HiOutlineChevronLeft,
  HiOutlineChevronRight,
  HiOutlineShoppingCart,
  HiOutlineMicrophone,
  HiOutlineGlobeAlt,
  HiOutlineCodeBracket,
  HiOutlineArrowDownTray,
  HiOutlineChatBubbleBottomCenterText,
} from "react-icons/hi2";

type FeatureTabId =
  | "broadcasts"
  | "shared-inbox"
  | "automation"
  | "catalog"
  | "ads"
  | "audience-crm"
  | "meta-api";

interface FeatureTab {
  id: FeatureTabId;
  label: string;
  shortLabel: string;
  badge: string;
  headline: string;
  highlightText: string;
  description: string;
  checklist: string[];
  ctaText: string;
  statPill: string;
}

const FEATURE_TABS: FeatureTab[] = [
  {
    id: "broadcasts",
    label: "Broadcast Campaigns",
    shortLabel: "Broadcasts",
    badge: "Bulk Messaging & Campaigns",
    headline: "Send Targeted Broadcasts with",
    highlightText: "98% Read Rates",
    description:
      "Reach thousands of your customers at once with personalized and targeted WhatsApp campaigns. Drive engagement, boost sales, and keep your audience informed — without risking phone number bans.",
    checklist: [
      "Meta-approved template library",
      "Dynamic personalization variables ({{name}})",
      "Smart queue rate throttling (80 msg/sec)",
      "Real-time delivery & read receipts",
    ],
    ctaText: "Start Campaign",
    statPill: "14,850 Contacts • 98.4% Delivered • Meta Tier 2 Safe",
  },
  {
    id: "shared-inbox",
    label: "Shared Team Inbox",
    shortLabel: "Live Inbox",
    badge: "Multi-Agent Live Support",
    headline: "One WhatsApp Number,",
    highlightText: "Unlimited Live Agents",
    description:
      "Eliminate support bottlenecks with a unified live inbox for your entire team. Assign conversation tickets, reply with canned snippets, record audio voice notes, and track SLAs in real time.",
    checklist: [
      "24-hour window countdown timer",
      "Push-to-talk voice notes & audio player",
      "Canned quick replies & snippets",
      "Private internal team notes & mentions",
    ],
    ctaText: "Explore Live Inbox",
    statPill: "3 Agents Online • 2.1m Avg Resolution • 100% SLA",
  },
  {
    id: "automation",
    label: "Visual Bot Flows",
    shortLabel: "Bot Flows",
    badge: "Visual No-Code Automation",
    headline: "Automate 80% of Chats with",
    highlightText: "Visual Bot Flows",
    description:
      "Deliver instant resolutions around the clock. Build multi-step conversational bots with interactive reply buttons, list pickers, intent branching, and seamless human agent handover.",
    checklist: [
      "Drag-and-drop visual builder canvas",
      "Interactive reply buttons & list menus",
      "Keyword & NLP intent routing",
      "Instant human agent escalation",
    ],
    ctaText: "Build Bot Flow",
    statPill: "0.2s Automated Reply • 24/7 Active • 80% Deflection",
  },
  {
    id: "catalog",
    label: "WhatsApp Commerce",
    shortLabel: "Commerce",
    badge: "Meta Commerce & In-Chat Sales",
    headline: "Showcase Products and",
    highlightText: "Sell Inside the Chat",
    description:
      "Turn WhatsApp into your primary digital storefront. Sync your product catalog from Meta Commerce Manager, send interactive product cards, and enable customers to browse items and submit orders in seconds.",
    checklist: [
      "Direct Meta Commerce catalog sync",
      "Multi-product interactive messages",
      "In-chat instant shopping cart",
      "Automated order status notifications",
    ],
    ctaText: "Set Up Catalog",
    statPill: "24 Items Synced • 1-Tap Checkout • In-Chat Cart",
  },
  {
    id: "ads",
    label: "Click-to-WhatsApp Ads",
    shortLabel: "Meta Ads",
    badge: "Meta Ads Lead Generation",
    headline: "Run High-Converting",
    highlightText: "Click-to-WhatsApp Ads",
    description:
      "Skip slow landing pages and high form drop-offs. Run Meta ads that open an instant WhatsApp conversation with prefilled inquiries, automated qualification, and direct attribution tracking.",
    checklist: [
      "Zero drop-off direct lead capture",
      "Instant automated welcome greeting",
      "Meta Pixel & Conversion API tracking",
      "40%+ lower cost per qualified lead",
    ],
    ctaText: "Create Ad Integration",
    statPill: "64,200 Impressions • 7.6% CTR • ₹14.20 Cost Per Lead",
  },
  {
    id: "audience-crm",
    label: "Audience CRM & Tags",
    shortLabel: "Audience CRM",
    badge: "Contact Management & Compliance",
    headline: "Segment Audiences and",
    highlightText: "Stay Meta-Compliant",
    description:
      "Keep your contacts cleanly organized with custom tags, attributes, and purchase history. Enjoy automated STOP opt-out protection and 1-click CSV imports with column validation.",
    checklist: [
      "1-click CSV import with schema check",
      "Custom customer tags & dynamic attributes",
      "Automated STOP opt-out protection",
      "Customer 360 profile drawer with history",
    ],
    ctaText: "Manage Contacts",
    statPill: "High Phone Quality • 0% Ban Risk • Auto Opt-Out",
  },
  {
    id: "meta-api",
    label: "Direct Meta Cloud API",
    shortLabel: "Meta API",
    badge: "Direct Infrastructure & Security",
    headline: "Direct Official Meta",
    highlightText: "Cloud API Architecture",
    description:
      "Connect directly to Meta infrastructure without expensive per-message aggregators. Get official Green Tick verified badge guidance, 99.9% uptime SLA, and end-to-end data encryption.",
    checklist: [
      "0% markup on official Meta conversation rates",
      "Official Green Tick verified badge guidance",
      "Sub-second webhook delivery & event streaming",
      "99.9% guaranteed platform uptime SLA",
    ],
    ctaText: "Connect Cloud API",
    statPill: "0% Middleman Markup • 99.9% SLA • Tier 3 Throughput",
  },
];

interface FeatureTheme {
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
  accentText: string;
  dotColor: string;
  checkBg: string;
  checkColor: string;
  iconBg: string;
  iconBorder: string;
  iconColor: string;
}

const FEATURE_THEMES: Record<FeatureTabId, FeatureTheme> = {
  broadcasts: {
    badgeBg: "bg-indigo-50",
    badgeBorder: "border-indigo-200",
    badgeText: "text-indigo-700",
    accentText: "text-indigo-600",
    dotColor: "bg-indigo-500",
    checkBg: "bg-indigo-100",
    checkColor: "text-indigo-700",
    iconBg: "bg-indigo-50",
    iconBorder: "border-indigo-200/80",
    iconColor: "text-indigo-600",
  },
  "shared-inbox": {
    badgeBg: "bg-emerald-50",
    badgeBorder: "border-emerald-200",
    badgeText: "text-[#075e54]",
    accentText: "text-[#075e54]",
    dotColor: "bg-[#25d366]",
    checkBg: "bg-emerald-100",
    checkColor: "text-emerald-800",
    iconBg: "bg-emerald-50",
    iconBorder: "border-emerald-200/80",
    iconColor: "text-emerald-600",
  },
  automation: {
    badgeBg: "bg-amber-50",
    badgeBorder: "border-amber-200",
    badgeText: "text-amber-800",
    accentText: "text-amber-600",
    dotColor: "bg-amber-500",
    checkBg: "bg-amber-100",
    checkColor: "text-amber-800",
    iconBg: "bg-amber-50",
    iconBorder: "border-amber-200/80",
    iconColor: "text-amber-600",
  },
  catalog: {
    badgeBg: "bg-rose-50",
    badgeBorder: "border-rose-200",
    badgeText: "text-rose-700",
    accentText: "text-rose-600",
    dotColor: "bg-rose-500",
    checkBg: "bg-rose-100",
    checkColor: "text-rose-700",
    iconBg: "bg-rose-50",
    iconBorder: "border-rose-200/80",
    iconColor: "text-rose-600",
  },
  ads: {
    badgeBg: "bg-sky-50",
    badgeBorder: "border-sky-200",
    badgeText: "text-sky-700",
    accentText: "text-sky-600",
    dotColor: "bg-sky-500",
    checkBg: "bg-sky-100",
    checkColor: "text-sky-700",
    iconBg: "bg-sky-50",
    iconBorder: "border-sky-200/80",
    iconColor: "text-sky-600",
  },
  "audience-crm": {
    badgeBg: "bg-purple-50",
    badgeBorder: "border-purple-200",
    badgeText: "text-purple-700",
    accentText: "text-purple-600",
    dotColor: "bg-purple-500",
    checkBg: "bg-purple-100",
    checkColor: "text-purple-700",
    iconBg: "bg-purple-50",
    iconBorder: "border-purple-200/80",
    iconColor: "text-purple-600",
  },
  "meta-api": {
    badgeBg: "bg-teal-50",
    badgeBorder: "border-teal-200",
    badgeText: "text-teal-800",
    accentText: "text-teal-700",
    dotColor: "bg-teal-500",
    checkBg: "bg-teal-100",
    checkColor: "text-teal-800",
    iconBg: "bg-teal-50",
    iconBorder: "border-teal-200/80",
    iconColor: "text-teal-600",
  },
};

interface SerpentineCapability {
  id: string;
  number: string;
  tag: string;
  title: string;
  titleHighlight: string;
  titleRest: string;
  description: string;
  Icon: React.ComponentType<{ className?: string }>;
}

const SERPENTINE_CAPABILITIES: SerpentineCapability[] = [
  {
    id: "voice-notes",
    number: "01",
    tag: "Opus Audio • 48kHz Codec",
    title: "Voice Notes & Audio PTT",
    titleHighlight: "Voice Notes",
    titleRest: " & Audio PTT",
    description:
      "Record, stream, and listen to authentic WhatsApp audio voice notes directly inside your desktop browser with instant audio player and transcription.",
    Icon: HiOutlineMicrophone,
  },
  {
    id: "multilingual",
    number: "02",
    tag: "50+ Global Languages",
    title: "Multilingual & Auto-Translate",
    titleHighlight: "Multilingual",
    titleRest: " & Auto-Translate",
    description:
      "Communicate effortlessly across international markets with real-time bidirectional message translation and smart localized reply suggestions.",
    Icon: HiOutlineGlobeAlt,
  },
  {
    id: "team-rbac",
    number: "03",
    tag: "Enterprise Access Matrix",
    title: "Granular Team Roles & RBAC",
    titleHighlight: "Granular Roles",
    titleRest: " & Team RBAC",
    description:
      "Control exactly who can view phone numbers, export contacts, broadcast bulk campaigns, or modify billing with zero risk of data leakage.",
    Icon: HiOutlineShieldCheck,
  },
  {
    id: "webhooks",
    number: "04",
    tag: "HMAC-SHA256 • 99.99% Delivery",
    title: "REST API & Webhook Engine",
    titleHighlight: "REST API",
    titleRest: " & Webhook Engine",
    description:
      "Trigger automated WhatsApp messages from Shopify, WooCommerce, Zapier, Make, or custom backend services with sub-second event streaming.",
    Icon: HiOutlineCodeBracket,
  },
  {
    id: "csv-reports",
    number: "05",
    tag: "RFC 4180 Format • Audit Trails",
    title: "Exportable CSV Reports & Logs",
    titleHighlight: "CSV Reports",
    titleRest: " & Audit Logs",
    description:
      "Download comprehensive CSV audit trails of all sent, delivered, read, and failed message events with zero retention limits.",
    Icon: HiOutlineArrowDownTray,
  },
  {
    id: "chat-widget",
    number: "06",
    tag: "4KB Script • 0ms Shift",
    title: "Website Click-to-Chat Widget",
    titleHighlight: "Click-to-Chat",
    titleRest: " Website Widget",
    description:
      "Embed a responsive WhatsApp floating button on your website to seamlessly convert high-intent web visitors into WhatsApp conversations.",
    Icon: HiOutlineChatBubbleBottomCenterText,
  },
];

export function FeaturesView() {
  const [activeTabId, setActiveTabId] = useState<FeatureTabId>("broadcasts");
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);

  const currentTabIndex = FEATURE_TABS.findIndex(
    (tab) => tab.id === activeTabId,
  );
  const currentTab = FEATURE_TABS[currentTabIndex] || FEATURE_TABS[0];
  const currentTheme = FEATURE_THEMES[activeTabId] || FEATURE_THEMES.broadcasts;

  const handleSelectTab = (id: FeatureTabId) => {
    setActiveTabId(id);
  };

  const handlePreviousTab = () => {
    const prevIndex =
      (currentTabIndex - 1 + FEATURE_TABS.length) % FEATURE_TABS.length;
    setActiveTabId(FEATURE_TABS[prevIndex].id);
  };

  const handleNextTab = () => {
    const nextIndex = (currentTabIndex + 1) % FEATURE_TABS.length;
    setActiveTabId(FEATURE_TABS[nextIndex].id);
  };

  const getTabIcon = (id: FeatureTabId, isActive = false) => {
    const base = "w-4 h-4 shrink-0";
    if (isActive) {
      switch (id) {
        case "broadcasts":
          return <HiOutlineMegaphone className={`${base} text-white`} />;
        case "shared-inbox":
          return (
            <HiOutlineChatBubbleLeftRight className={`${base} text-white`} />
          );
        case "automation":
          return <HiOutlineBolt className={`${base} text-white`} />;
        case "catalog":
          return <HiOutlineShoppingBag className={`${base} text-white`} />;
        case "ads":
          return <FaWhatsapp className={`${base} text-white`} />;
        case "audience-crm":
          return <HiOutlineUsers className={`${base} text-white`} />;
        case "meta-api":
          return <HiOutlineShieldCheck className={`${base} text-white`} />;
      }
    }
    const theme = FEATURE_THEMES[id];
    switch (id) {
      case "broadcasts":
        return <HiOutlineMegaphone className={`${base} ${theme.iconColor}`} />;
      case "shared-inbox":
        return (
          <HiOutlineChatBubbleLeftRight
            className={`${base} ${theme.iconColor}`}
          />
        );
      case "automation":
        return <HiOutlineBolt className={`${base} ${theme.iconColor}`} />;
      case "catalog":
        return (
          <HiOutlineShoppingBag className={`${base} ${theme.iconColor}`} />
        );
      case "ads":
        return <FaWhatsapp className={`${base} ${theme.iconColor}`} />;
      case "audience-crm":
        return <HiOutlineUsers className={`${base} ${theme.iconColor}`} />;
      case "meta-api":
        return (
          <HiOutlineShieldCheck className={`${base} ${theme.iconColor}`} />
        );
    }
  };

  const renderVisualMockup = (id: FeatureTabId) => {
    switch (id) {
      case "broadcasts":
        return (
          <div className="w-full rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-sm space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                  Campaign Builder
                </span>
                <h3 className="font-extrabold text-slate-900 text-base">
                  Diwali Exclusive VIP Broadcast
                </h3>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                Scheduled
              </span>
            </div>

            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 shadow-2xs flex items-center justify-between">
                <div>
                  <div className="font-bold text-xs text-slate-800">
                    Target Audience
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Filtered: VIP Customers &bull; India
                  </div>
                </div>
                <span className="font-mono font-bold text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200">
                  14,850 Contacts
                </span>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/90 shadow-2xs space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-xs text-slate-800">
                    Template Preview
                  </span>
                  <span className="text-[10px] text-slate-400">
                    diwali_promo_v1
                  </span>
                </div>
                <div className="rounded-xl bg-white p-3 text-xs text-slate-700 border border-slate-200/60 space-y-1.5">
                  <p>
                    Hello{" "}
                    <span className="text-emerald-800 font-bold">
                      &#123;&#123;1&#125;&#125;
                    </span>
                    ! 🪔 Celebrate this festive season with an exclusive 30%
                    discount on all premium collections.
                  </p>
                  <div className="pt-2 flex flex-wrap gap-2">
                    <span className="px-3 py-1 rounded-lg bg-[#075e54] text-white font-bold text-[10px]">
                      Claim Voucher
                    </span>
                    <span className="px-3 py-1 rounded-lg bg-slate-100 border border-slate-300 text-slate-700 font-semibold text-[10px]">
                      Reply STOP to opt out
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
              <span className="text-slate-500">
                Throttling Speed: 80 messages/sec
              </span>
              <span className="font-extrabold text-[#075e54]">
                Meta Tier 2 Safe
              </span>
            </div>
          </div>
        );

      case "shared-inbox":
        return (
          <div className="w-full rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <div className="h-8 w-8 rounded-full bg-[#075e54] text-white flex items-center justify-center font-bold text-xs">
                  WA
                </div>
                <div>
                  <div className="font-bold text-xs text-slate-900">
                    Shared Live Team Chat
                  </div>
                  <div className="text-[10px] text-slate-500">
                    3 agents active now
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold border border-emerald-200">
                🟢 24h Window Active
              </span>
            </div>

            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/90 shadow-2xs space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800">
                    Johnathan Reed (+91 98765 12345)
                  </span>
                  <span className="text-[10px] text-slate-400">10:42 AM</span>
                </div>
                <p className="text-xs text-slate-700">
                  Can I please verify my order tracking for ID #WA-9921?
                </p>
              </div>

              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1 ml-6">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#075e54]">
                    Agent Sarah Miller
                  </span>
                  <span className="text-[10px] text-emerald-800">10:44 AM</span>
                </div>
                <p className="text-xs text-slate-800">
                  Hi Johnathan! Your order has been dispatched via Express Air.
                  Tracking:{" "}
                  <code className="font-mono bg-white px-1 py-0.5 rounded border border-emerald-300">
                    BLR-8842
                  </code>
                  .
                </p>
              </div>

              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-center gap-2">
                <span className="font-bold">🔒 Private Note:</span>
                <span>
                  Customer updated phone number. Delivery confirmed for today.
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs text-slate-500">
              <span>Assigned: Sarah Miller</span>
              <span className="font-semibold text-emerald-700">
                Resolved in 2.1 mins
              </span>
            </div>
          </div>
        );

      case "automation":
        return (
          <div className="w-full rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-900">
                Lead Qualification Bot Tree
              </span>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Running 24/7
              </span>
            </div>

            <div className="space-y-3">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-7 w-7 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold text-xs">
                    1
                  </span>
                  <span className="text-xs font-bold text-slate-800">
                    Trigger: Inbound Message (&quot;demo&quot;)
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 font-semibold">
                  Keyword
                </span>
              </div>

              <div className="pl-6 text-slate-300 font-bold text-xs">
                &darr;
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-7 w-7 rounded-xl bg-blue-100 text-blue-800 flex items-center justify-center font-bold text-xs">
                    2
                  </span>
                  <span className="text-xs font-bold text-slate-800">
                    Interactive Menu (3 Buttons)
                  </span>
                </div>
                <span className="text-[10px] text-slate-400 font-semibold">
                  Buttons
                </span>
              </div>

              <div className="pl-6 text-slate-300 font-bold text-xs">
                &darr;
              </div>

              <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-300 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="h-7 w-7 rounded-xl bg-[#075e54] text-white flex items-center justify-center font-bold text-xs">
                    3
                  </span>
                  <span className="text-xs font-bold text-emerald-950">
                    Action: Assign to Sales Rep Sarah
                  </span>
                </div>
                <span className="text-[10px] font-bold text-emerald-800">
                  Complete
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
              <span className="text-slate-500">Deflection Rate: ~80%</span>
              <span className="font-extrabold text-[#075e54]">
                Instant 0.2s Reply
              </span>
            </div>
          </div>
        );

      case "catalog":
        return (
          <div className="w-full rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="font-bold text-xs text-slate-900">
                Meta Commerce Storefront
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Catalog Synced (24 Items)
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <div className="text-2xl">👟</div>
                <div className="font-bold text-xs text-slate-900 truncate">
                  Running Shoes
                </div>
                <div className="text-xs font-semibold text-emerald-700">
                  ₹2,499
                </div>
                <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[9px] font-bold border border-emerald-200">
                  In Stock
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <div className="text-2xl">🕶️</div>
                <div className="font-bold text-xs text-slate-900 truncate">
                  Sunglasses
                </div>
                <div className="text-xs font-semibold text-emerald-700">
                  ₹899
                </div>
                <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[9px] font-bold border border-emerald-200">
                  In Stock
                </span>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <div className="text-2xl">👕</div>
                <div className="font-bold text-xs text-slate-900 truncate">
                  Classic Polo
                </div>
                <div className="text-xs font-semibold text-emerald-700">
                  ₹1,199
                </div>
                <span className="inline-block px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[9px] font-bold border border-emerald-200">
                  In Stock
                </span>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2">
                <HiOutlineShoppingCart className="w-4 h-4 text-emerald-700" />
                <span className="font-semibold text-slate-800">
                  In-Chat Order Cart Enabled
                </span>
              </div>
              <span className="font-bold text-emerald-800">1-Tap Checkout</span>
            </div>
          </div>
        );

      case "ads":
        return (
          <div className="w-full rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-900">
                Click-to-WhatsApp Funnel Metrics
              </span>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Campaign Active
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 shadow-2xs">
                <div className="text-[10px] text-slate-500 font-semibold">
                  Ad Impressions
                </div>
                <div className="text-lg font-extrabold text-slate-900">
                  64,200
                </div>
                <div className="text-[9px] text-emerald-600 font-bold">
                  +28% this week
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 shadow-2xs">
                <div className="text-[10px] text-slate-500 font-semibold">
                  WhatsApp Clicks
                </div>
                <div className="text-lg font-extrabold text-slate-900">
                  4,890
                </div>
                <div className="text-[9px] text-emerald-600 font-bold">
                  7.6% CTR
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 shadow-2xs">
                <div className="text-[10px] text-slate-500 font-semibold">
                  Cost Per Lead
                </div>
                <div className="text-lg font-extrabold text-emerald-700">
                  ₹14.20
                </div>
                <div className="text-[9px] text-emerald-600 font-bold">
                  -54% vs Web Forms
                </div>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  Prefilled Conversation Starter
                </span>
                <span className="text-[10px] text-emerald-700 font-semibold">
                  Automated
                </span>
              </div>
              <div className="p-2.5 rounded-xl bg-white text-xs text-slate-700 border border-slate-200/60 font-mono">
                &quot;Hi, I saw your Instagram ad and want to book a product
                demo!&quot;
              </div>
            </div>
          </div>
        );

      case "audience-crm":
        return (
          <div className="w-full rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <span className="text-xs font-bold text-slate-900">
                Audience Segmentation &amp; Quality
              </span>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                🟢 High Phone Quality
              </span>
            </div>

            <div className="flex flex-wrap gap-2 text-xs">
              <span className="px-2.5 py-1 rounded-full bg-slate-50 border border-emerald-300 text-emerald-800 font-bold">
                ⭐ VIP Buyers (2,410)
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-slate-700 font-medium">
                🛒 Abandoned Cart (890)
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-50 border border-slate-200 text-slate-700 font-medium">
                📍 Mumbai &amp; Bangalore (5,200)
              </span>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 shadow-2xs space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">
                  Automated Opt-Out Compliance
                </span>
                <span className="text-[10px] font-bold text-emerald-600">
                  Meta Compliant
                </span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                When a user sends{" "}
                <code className="font-mono bg-white px-1 py-0.5 rounded text-rose-600 border border-rose-200">
                  STOP
                </code>
                , Chatify automatically flags the contact as unsubscribed to
                keep your Meta quality score in the green tier.
              </p>
            </div>
          </div>
        );

      case "meta-api":
        return (
          <div className="w-full rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-7 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#25d366]" />
                <span className="text-xs font-bold text-slate-900">
                  Meta Cloud Infrastructure Telemetry
                </span>
              </div>
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Direct API Connected
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <div className="text-2xl font-extrabold text-[#075e54]">0%</div>
                <div className="text-xs font-bold text-slate-800">
                  Platform Markup
                </div>
                <p className="text-[10px] text-slate-500">
                  Save up to 60% vs legacy BSPs
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <div className="text-2xl font-extrabold text-slate-900">
                  99.9%
                </div>
                <div className="text-xs font-bold text-slate-800">
                  Platform Uptime
                </div>
                <p className="text-[10px] text-slate-500">
                  Enterprise SLA backed
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <div className="text-2xl font-extrabold text-[#075e54]">
                  Tier 3
                </div>
                <div className="text-xs font-bold text-slate-800">
                  High Throughput
                </div>
                <p className="text-[10px] text-slate-500">
                  100k+ messages per day
                </p>
              </div>
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 text-center space-y-1">
                <div className="text-2xl font-extrabold text-slate-900">
                  Meta
                </div>
                <div className="text-xs font-bold text-slate-800">
                  Official Partner
                </div>
                <p className="text-[10px] text-slate-500">0% phone ban risk</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 flex items-center justify-between">
              <span className="font-semibold">Sub-second webhook delivery</span>
              <span className="font-mono font-bold text-[11px]">
                &lt; 45ms latency
              </span>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="space-y-20 sm:space-y-28 pb-24 overflow-hidden">
      {/* ============================================================ */}
      {/* 1. HERO SECTION & PROFESSIONAL FEATURES SHOWCASE            */}
      {/* ============================================================ */}
      <section className="pt-4 sm:pt-8 pb-10 sm:pb-14 w-full">
        <div className="w-full px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            {/* Left Column: Heading, Value Proposition, Action CTAs & Key Metrics */}
            <div className="lg:col-span-5 text-left space-y-6">
              {/* Eyebrow Badge */}
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-50 border border-emerald-200/90 text-[#075e54] text-xs sm:text-sm font-semibold shadow-2xs">
                <span className="h-2 w-2 rounded-full bg-[#25d366]" />
                <span>Official WhatsApp Solution • Direct Meta Cloud API</span>
              </div>

              {/* Main Headline */}
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold text-slate-900 tracking-tight leading-[1.12]">
                Everything You Need to Scale, Automate, and{" "}
                <span className="text-[#075e54]">Sell on WhatsApp</span>
              </h1>

              {/* Subtitle */}
              <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-normal">
                Dispatch high-throughput broadcasts with 98% open rates,
                collaborate across your team in a shared live inbox, build 24/7
                visual chatbots, and sync your product catalog — all with 0%
                message markup.
              </p>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-[#075e54] hover:bg-[#064e46] text-white font-semibold text-sm shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                >
                  <span>Start Free Trial</span>
                  <HiArrowRight className="w-4 h-4" />
                </Link>
                <a
                  href="#features-explorer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm border border-slate-200/90 transition-all active:scale-[0.98] shadow-2xs"
                >
                  <span>Explore Features Tab-by-Tab</span>
                </a>
                <Link
                  href="/pricing"
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-3.5 rounded-full text-slate-600 hover:text-slate-900 font-semibold text-sm transition-colors"
                >
                  <span>View Pricing</span>
                  <span aria-hidden="true">&rarr;</span>
                </Link>
              </div>

              {/* 4 Trust Metrics in 2x2 Grid */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
                  <div className="text-2xl font-extrabold text-slate-900">
                    98%
                  </div>
                  <div className="text-xs font-semibold text-slate-500 mt-0.5">
                    Average Read Rate
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
                  <div className="text-2xl font-extrabold text-[#075e54]">
                    0%
                  </div>
                  <div className="text-xs font-semibold text-slate-500 mt-0.5">
                    Platform Markup
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
                  <div className="text-2xl font-extrabold text-slate-900">
                    24/7
                  </div>
                  <div className="text-xs font-semibold text-slate-500 mt-0.5">
                    Multi-Agent Inbox
                  </div>
                </div>
                <div className="p-3.5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs">
                  <div className="text-2xl font-extrabold text-slate-900">
                    &lt; 5 Mins
                  </div>
                  <div className="text-xs font-semibold text-slate-500 mt-0.5">
                    Meta Setup Time
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Professional Light-Themed Feature Bento Showcase Grid */}
            <div className="lg:col-span-7">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                {/* Bento Card 1: Multi-Agent Shared Live Inbox */}
                <button
                  type="button"
                  onClick={() => handleSelectTab("shared-inbox")}
                  className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-emerald-400 transition-all duration-300 text-left space-y-3 group cursor-pointer"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-emerald-100 text-emerald-700 border border-emerald-200/80 flex items-center justify-center font-bold text-xs group-hover:bg-[#075e54] group-hover:text-white transition-colors shadow-2xs">
                        <HiOutlineChatBubbleLeftRight className="w-5 h-5 text-emerald-700 group-hover:text-white" />
                      </div>
                      <span className="font-bold text-xs text-slate-900">
                        Shared Live Inbox
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
                      Live (18 Open)
                    </span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-800">
                        Sarah Miller
                      </span>
                      <span className="text-[10px] text-slate-400">
                        Just now
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 line-clamp-2">
                      &quot;Can I upgrade my subscription plan before
                      Friday?&quot;
                    </p>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[10px]">
                      <span className="font-semibold text-emerald-800">
                        Assigned: Sarah M.
                      </span>
                      <span className="text-slate-400">24h Window Active</span>
                    </div>
                  </div>
                </button>

                {/* Bento Card 2: Bulk Broadcast Studio */}
                <button
                  type="button"
                  onClick={() => handleSelectTab("broadcasts")}
                  className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-indigo-400 transition-all duration-300 text-left space-y-3 group cursor-pointer"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-indigo-100 text-indigo-700 border border-indigo-200/80 flex items-center justify-center font-bold text-xs group-hover:bg-indigo-600 group-hover:text-white transition-colors shadow-2xs">
                        <HiOutlineMegaphone className="w-5 h-5 text-indigo-700 group-hover:text-white" />
                      </div>
                      <span className="font-bold text-xs text-slate-900">
                        Broadcast Studio
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80">
                      98.4% Delivered
                    </span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-2 text-xs">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="font-semibold text-slate-700">
                        Festival Flash Campaign
                      </span>
                      <span className="font-bold text-slate-900">
                        14,850 Contacts
                      </span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden">
                      <div className="bg-[#25d366] h-2 rounded-full w-[98.4%]" />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
                      <span>Tier 2 Throttling</span>
                      <span className="font-bold text-emerald-700">
                        0% Meta Ban Risk
                      </span>
                    </div>
                  </div>
                </button>

                {/* Bento Card 3: Meta WhatsApp Commerce Store */}
                <button
                  type="button"
                  onClick={() => handleSelectTab("catalog")}
                  className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-rose-400 transition-all duration-300 text-left space-y-3 group cursor-pointer"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-rose-100 text-rose-700 border border-rose-200/80 flex items-center justify-center font-bold text-xs group-hover:bg-rose-600 group-hover:text-white transition-colors shadow-2xs">
                        <HiOutlineShoppingBag className="w-5 h-5 text-rose-700 group-hover:text-white" />
                      </div>
                      <span className="font-bold text-xs text-slate-900">
                        Catalog Commerce
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200/80">
                      Auto-Synced
                    </span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-base">🎧</span>
                        <div>
                          <div className="font-bold text-slate-800 text-[11px]">
                            Pro Earbuds
                          </div>
                          <div className="text-[10px] text-slate-500">
                            ₹2,499 &bull; In Stock
                          </div>
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        WhatsApp Cart
                      </span>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-slate-200/60 text-[10px] text-slate-500">
                      <span>Direct Meta Catalog Sync</span>
                      <span className="font-bold text-emerald-700">
                        1-Tap Checkout
                      </span>
                    </div>
                  </div>
                </button>

                {/* Bento Card 4: No-Code Visual Bot Flows */}
                <button
                  type="button"
                  onClick={() => handleSelectTab("automation")}
                  className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-xs hover:shadow-md hover:border-amber-400 transition-all duration-300 text-left space-y-3 group cursor-pointer"
                >
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2.5">
                      <div className="h-9 w-9 rounded-xl bg-amber-100 text-amber-800 border border-amber-200/80 flex items-center justify-center font-bold text-xs group-hover:bg-amber-600 group-hover:text-white transition-colors shadow-2xs">
                        <HiOutlineBolt className="w-5 h-5 text-amber-700 group-hover:text-white" />
                      </div>
                      <span className="font-bold text-xs text-slate-900">
                        Visual Bot Flows
                      </span>
                    </div>
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200/80">
                      24/7 Active
                    </span>
                  </div>
                  <div className="bg-slate-50 p-3 rounded-xl border border-slate-100 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-600">
                        Trigger: Keyword &quot;pricing&quot;
                      </span>
                      <span className="font-bold text-emerald-700">0.2s</span>
                    </div>
                    <div className="p-1.5 rounded bg-white border border-slate-200 text-[10px] text-slate-700 font-medium">
                      Automated Qualification &amp; PDF Catalog
                    </div>
                    <div className="flex items-center justify-between pt-1 text-[10px] text-slate-500">
                      <span>Multi-Step Branching</span>
                      <span className="font-bold text-emerald-700">
                        Auto-Handover
                      </span>
                    </div>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. TAB-WISE ONE-BY-ONE FEATURES EXPLORER (NON-ZIGZAG)        */}
      {/* ============================================================ */}
      <section
        id="features-explorer"
        className="scroll-mt-24 w-full px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20"
      >
        <div className="space-y-8 sm:space-y-10">
          {/* Header */}
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/90 text-[#075e54] text-xs font-semibold">
              <HiSparkles className="w-3.5 h-3.5 text-[#25d366]" />
              <span>Interactive Feature Suite</span>
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Explore Every Feature One-by-One
            </h2>
            <p className="text-slate-600 text-sm sm:text-base">
              Select any tab below to review its capabilities, workflow metrics,
              and live UI preview in one consistent, unified layout.
            </p>
          </div>

          {/* Interactive Feature Tabs Bar */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-2 border-b border-slate-200/80 justify-start sm:justify-center">
            {FEATURE_TABS.map((tab) => {
              const isActive = tab.id === activeTabId;
              const theme = FEATURE_THEMES[tab.id];
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSelectTab(tab.id)}
                  className={`inline-flex items-center gap-2.5 px-4 py-2 rounded-full text-xs font-bold transition-all duration-200 shrink-0 cursor-pointer ${
                    isActive
                      ? "bg-[#075e54] text-white shadow-sm"
                      : "bg-white text-slate-700 hover:bg-slate-50 border border-slate-200/90 shadow-2xs"
                  }`}
                >
                  <span
                    className={`h-6 w-6 rounded-lg flex items-center justify-center transition-colors ${
                      isActive
                        ? "bg-white/20 text-white"
                        : `${theme.iconBg} ${theme.iconBorder}`
                    }`}
                  >
                    {getTabIcon(tab.id, isActive)}
                  </span>
                  <span>{tab.label}</span>
                  {isActive && (
                    <span className="h-1.5 w-1.5 rounded-full bg-[#25d366]" />
                  )}
                </button>
              );
            })}
          </div>

          {/* Active Feature Display Card (Consistent Left Copy + Right Visual Layout) */}
          <div className="rounded-3xl bg-slate-50/70 border border-slate-200/90 p-6 sm:p-10 lg:p-12 shadow-sm space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              {/* Left Column: Copy, Category Badge, Checklist & Action Buttons */}
              <div className="lg:col-span-5 space-y-6 text-left">
                {/* Category Badge */}
                <div
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold border shadow-2xs ${currentTheme.badgeBg} ${currentTheme.badgeBorder} ${currentTheme.badgeText}`}
                >
                  <span
                    className={`h-2 w-2 rounded-full ${currentTheme.dotColor}`}
                  />
                  <span>{currentTab.badge}</span>
                </div>

                {/* Headline */}
                <h3 className="text-2xl sm:text-3xl lg:text-4xl font-extrabold text-slate-900 tracking-tight leading-tight">
                  {currentTab.headline} <br className="hidden sm:inline" />
                  <span className={currentTheme.accentText}>
                    {currentTab.highlightText}
                  </span>
                </h3>

                {/* Description */}
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-normal">
                  {currentTab.description}
                </p>

                {/* 4 Feature Checklist Items */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  {currentTab.checklist.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-slate-700"
                    >
                      <span
                        className={`h-5 w-5 rounded-full flex items-center justify-center shrink-0 ${currentTheme.checkBg} ${currentTheme.checkColor}`}
                      >
                        <HiCheck className="w-3.5 h-3.5" />
                      </span>
                      <span>{item}</span>
                    </div>
                  ))}
                </div>

                {/* Action CTAs */}
                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <Link
                    href="/register"
                    className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#075e54] hover:bg-[#064e46] text-white font-semibold text-sm shadow-sm transition-all active:scale-[0.98] cursor-pointer"
                  >
                    <span>{currentTab.ctaText}</span>
                    <HiArrowRight className="w-4 h-4" />
                  </Link>
                  <Link
                    href="/pricing"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-full text-slate-600 hover:text-slate-900 font-semibold text-sm transition-colors"
                  >
                    <span>View Pricing</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                </div>

                {/* Proof Metric / Telemetry Strip */}
                <div className="pt-2">
                  <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-white border border-slate-200/90 text-slate-700 text-xs font-semibold shadow-2xs">
                    <span className="h-2 w-2 rounded-full bg-[#25d366]" />
                    <span>{currentTab.statPill}</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Visual Mockup for the Active Feature */}
              <div className="lg:col-span-7 w-full flex items-center justify-center">
                {renderVisualMockup(currentTab.id)}
              </div>
            </div>

            {/* Bottom Cycling Navigation Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-6 border-t border-slate-200 text-xs">
              <button
                type="button"
                onClick={handlePreviousTab}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-slate-200/90 hover:bg-slate-50 text-slate-700 font-semibold transition-colors cursor-pointer"
              >
                <HiOutlineChevronLeft className="w-4 h-4" />
                <span>Previous Feature</span>
              </button>

              <div className="flex items-center gap-2">
                <span className="text-slate-500 font-medium">
                  Feature {currentTabIndex + 1} of {FEATURE_TABS.length}:
                </span>
                <span className="font-bold text-[#075e54]">
                  {currentTab.label}
                </span>
              </div>

              <button
                type="button"
                onClick={handleNextTab}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#075e54] hover:bg-[#064e46] text-white font-semibold shadow-2xs transition-colors cursor-pointer"
              >
                <span>Next Feature</span>
                <HiOutlineChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 3. SERPENTINE CAPABILITY PIPELINE (MATCHING REFERENCE IMAGE) */}
      {/* ============================================================ */}
      <section className="w-full px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20 py-8 sm:py-12">
        <div className="text-center max-w-3xl mx-auto mb-14 sm:mb-20">
          <span className="text-xs sm:text-sm font-bold tracking-wider text-[#075e54] uppercase bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Enterprise Architecture
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Engineered for Modern Growing Teams
          </h2>
          <p className="mt-3 text-base text-slate-600">
            A continuous pipeline of capabilities designed to manage, automate,
            and scale customer communication on official Meta Cloud
            infrastructure.
          </p>
        </div>

        {/* Winding Serpentine Pipeline (Matching Uploaded Reference Image) */}
        <div className="max-w-4xl mx-auto flex flex-col gap-y-12 sm:gap-y-16 relative">
          {SERPENTINE_CAPABILITIES.map((item, index) => {
            const isOdd = index % 2 === 0; // Row 1, 3, 5 -> Diamond on Left
            const isLast = index === SERPENTINE_CAPABILITIES.length - 1;
            const IconComp = item.Icon;

            return (
              <div key={item.id} className="relative flex items-center group">
                {/* Mobile Connector: Continuous vertical dotted guide line down the left icon axis */}
                {!isLast && (
                  <div className="md:hidden absolute top-1/2 left-7 sm:left-9 w-0.5 h-[calc(100%+3rem)] sm:h-[calc(100%+4rem)] border-l-2 border-dotted border-slate-300 pointer-events-none z-0" />
                )}

                {isOdd ? (
                  /* ========================================================= */
                  /* ODD ROW (1, 3, 5): Diamond on Left, Card in Middle        */
                  /* Desktop: Connector on Right turns down to next Diamond   */
                  /* ========================================================= */
                  <>
                    {/* Left Zone: Rotated Green Diamond */}
                    <div className="w-14 sm:w-18 md:w-24 shrink-0 flex items-center justify-center relative z-20">
                      <div className="relative w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-2xl md:rounded-3xl bg-[#25d366] rotate-45 flex items-center justify-center shadow-lg shadow-emerald-500/25 border-2 border-white overflow-hidden transition-transform duration-300 group-hover:scale-105">
                        {/* Translucent corner highlight reflection */}
                        <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white/30 pointer-events-none" />
                        <div className="-rotate-45 relative z-10 text-white">
                          <IconComp className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-white stroke-[2]" />
                        </div>
                      </div>
                    </div>

                    {/* Middle: White Card (overlaps Left Diamond) */}
                    <div className="relative z-10 flex-1 bg-white rounded-2xl sm:rounded-3xl shadow-[0_10px_30px_rgba(0,0,0,0.06)] border border-slate-100 py-5 sm:py-6 pl-6 sm:pl-10 md:pl-12 pr-5 sm:pr-8 text-left -ml-4 sm:-ml-6 md:-ml-8 transition-all duration-300 hover:shadow-xl hover:border-slate-200">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#075e54] uppercase tracking-wider bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/80">
                          {item.number} • {item.tag}
                        </span>
                      </div>
                      <h3 className="font-extrabold text-base sm:text-lg tracking-tight mb-1">
                        <span className="text-[#00a843] sm:text-[#00c853] font-black">
                          {item.titleHighlight}
                        </span>
                        <span className="text-slate-900">{item.titleRest}</span>
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                        {item.description}
                      </p>
                    </div>

                    {/* Right Zone: On desktop, holds the U-turn path dropping to next row's diamond */}
                    <div className="hidden md:block w-24 shrink-0 relative self-stretch">
                      {!isLast && (
                        <div className="absolute top-1/2 left-0 w-12 h-[calc(50%+3rem)] sm:h-[calc(50%+4rem)] pointer-events-none z-0">
                          <div className="w-full h-full border-t-2 border-r-2 border-dotted border-slate-400 rounded-tr-3xl" />
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  /* ========================================================= */
                  /* EVEN ROW (2, 4, 6): Card in Middle, Diamond on Right      */
                  /* (On mobile: Diamond remains on left for responsive stack) */
                  /* Desktop: Connector on Left turns down to next Diamond    */
                  /* ========================================================= */
                  <>
                    {/* Left Zone:
                        - On mobile: Hidden (mobile renders Diamond first)
                        - On desktop: Holds connector dropping into next odd row's diamond */}
                    <div className="hidden md:block w-24 shrink-0 relative self-stretch order-1">
                      {!isLast && (
                        <div className="absolute top-1/2 right-0 w-12 h-[calc(50%+3rem)] sm:h-[calc(50%+4rem)] pointer-events-none z-0">
                          <div className="w-full h-full border-t-2 border-l-2 border-dotted border-slate-400 rounded-tl-3xl" />
                        </div>
                      )}
                    </div>

                    {/* Middle: White Card
                        - On mobile: order-2, overlaps mobile left diamond (-ml-4)
                        - On desktop: order-2, overlaps desktop right diamond (-mr-8) */}
                    <div className="relative z-10 flex-1 bg-white rounded-2xl sm:rounded-3xl shadow-[0_10px_30px_rgba(0,0,0,0.06)] border border-slate-100 py-5 sm:py-6 pl-6 sm:pl-10 md:pl-8 pr-5 sm:pr-8 md:pr-12 text-left order-2 -ml-4 sm:-ml-6 md:ml-0 md:-mr-8 transition-all duration-300 hover:shadow-xl hover:border-slate-200">
                      <div className="flex items-center gap-2 mb-1.5">
                        <span className="text-[10px] sm:text-[11px] font-mono font-bold text-[#075e54] uppercase tracking-wider bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200/80">
                          {item.number} • {item.tag}
                        </span>
                      </div>
                      <h3 className="font-extrabold text-base sm:text-lg tracking-tight mb-1">
                        <span className="text-[#00a843] sm:text-[#00c853] font-black">
                          {item.titleHighlight}
                        </span>
                        <span className="text-slate-900">{item.titleRest}</span>
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed font-normal">
                        {item.description}
                      </p>
                    </div>

                    {/* Diamond:
                        - On mobile: order-1 (renders on the left)
                        - On desktop: order-3 (renders on the right) */}
                    <div className="w-14 sm:w-18 md:w-24 shrink-0 flex items-center justify-center relative z-20 order-1 md:order-3">
                      <div className="relative w-14 h-14 sm:w-16 sm:h-16 md:w-20 md:h-20 rounded-2xl md:rounded-3xl bg-[#25d366] rotate-45 flex items-center justify-center shadow-lg shadow-emerald-500/25 border-2 border-white overflow-hidden transition-transform duration-300 group-hover:scale-105">
                        {/* Translucent corner highlight reflection */}
                        <div className="absolute -top-3 -right-3 w-8 h-8 rounded-full bg-white/30 pointer-events-none" />
                        <div className="-rotate-45 relative z-10 text-white">
                          <IconComp className="w-6 h-6 sm:w-7 sm:h-7 md:w-8 md:h-8 text-white stroke-[2]" />
                        </div>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ============================================================ */}
      {/* 4. PLATFORM COMPARISON BENCHMARK (HIGH-IMPACT HIGHLIGHT)     */}
      {/* ============================================================ */}
      <section
        id="comparison"
        className="scroll-mt-32 w-full px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20 py-10 sm:py-16"
      >
        <div className="text-center max-w-3xl mx-auto mb-12 sm:mb-16">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-100 border border-emerald-300 text-[#075e54] text-xs font-bold uppercase tracking-wider shadow-2xs">
            <HiSparkles className="w-4 h-4 text-[#25d366]" />
            <span>Official Platform Benchmark</span>
          </div>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Why High-Growth Businesses Upgrade to Chatify
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Compare official Meta Cloud API infrastructure against personal
            WhatsApp and standard business apps. Experience enterprise-grade
            scale with 0% markup and guaranteed compliance.
          </p>
        </div>

        {/* Elevated Benchmark Comparison Table */}
        <div className="max-w-6xl mx-auto rounded-3xl border-2 border-emerald-300 bg-white shadow-2xl relative overflow-hidden">
          {/* Top Solid Emerald Stripe */}
          <div className="h-2 w-full bg-[#075e54]" />

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200">
                  <th
                    scope="col"
                    className="p-5 font-bold text-slate-900 bg-slate-50/90 min-w-[220px]"
                  >
                    Features &amp; Capabilities
                  </th>
                  <th
                    scope="col"
                    className="p-5 font-bold text-slate-500 bg-slate-50/90 text-center min-w-[170px]"
                  >
                    WhatsApp Personal
                  </th>
                  <th
                    scope="col"
                    className="p-5 font-bold text-slate-700 bg-slate-50/90 text-center min-w-[190px]"
                  >
                    WhatsApp Business App
                  </th>
                  <th
                    scope="col"
                    className="p-5 text-center bg-[#075e54] text-white border-x-2 border-emerald-400 min-w-[250px] relative shadow-md"
                  >
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#25d366] text-slate-950 font-black text-[10px] tracking-wider uppercase shadow-xs mb-1.5">
                      <HiSparkles className="w-3.5 h-3.5" />
                      <span>Recommended</span>
                    </div>
                    <div className="text-base sm:text-lg font-black text-white flex items-center justify-center gap-2">
                      <FaWhatsapp className="w-5 h-5 text-[#25d366]" />
                      <span>Chatify Cloud</span>
                    </div>
                    <div className="text-[11px] text-emerald-200 font-semibold mt-0.5">
                      Official Meta Cloud API
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {/* Row 1: Simultaneous Team Logins */}
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4 sm:p-5 font-semibold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0 shadow-2xs">
                        <HiOutlineUsers className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">
                          Simultaneous Team Logins
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          Multi-agent inbox access
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-500 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <HiXMark className="w-4 h-4 text-slate-400" />1 phone only
                    </span>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-600 font-medium">
                    Up to 4 linked web devices (unstable)
                  </td>
                  <td className="p-4 sm:p-5 font-bold text-[#075e54] bg-emerald-50/70 border-x-2 border-emerald-500/80">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-emerald-100 text-[#075e54] inline-flex items-center justify-center shrink-0 shadow-2xs">
                        <HiCheck className="w-4 h-4 stroke-[2.5]" />
                      </span>
                      <span className="text-slate-900 font-extrabold">
                        Unlimited agents in shared inbox
                      </span>
                    </div>
                  </td>
                </tr>

                {/* Row 2: Broadcast Limits */}
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4 sm:p-5 font-semibold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 shadow-2xs">
                        <HiOutlineMegaphone className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">
                          Broadcast Messaging Limit
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          Outbound campaign audience
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-500 font-medium">
                    256 contacts (must save number)
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-600 font-medium">
                    256 contacts per list max
                  </td>
                  <td className="p-4 sm:p-5 font-bold text-[#075e54] bg-emerald-50/70 border-x-2 border-emerald-500/80">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-emerald-100 text-[#075e54] inline-flex items-center justify-center shrink-0 shadow-2xs">
                        <HiCheck className="w-4 h-4 stroke-[2.5]" />
                      </span>
                      <span className="text-slate-900 font-extrabold">
                        Unlimited contacts (Meta Tier 1–3)
                      </span>
                    </div>
                  </td>
                </tr>

                {/* Row 3: Automated Bot Flows */}
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4 sm:p-5 font-semibold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-yellow-100 text-yellow-800 flex items-center justify-center shrink-0 shadow-2xs">
                        <HiOutlineBolt className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">
                          Automated Bot Flows
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          24/7 lead capture &amp; routing
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-400 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <HiXMark className="w-4 h-4 text-slate-400" />
                      None
                    </span>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-600 font-medium">
                    Basic greeting &amp; away text
                  </td>
                  <td className="p-4 sm:p-5 font-bold text-[#075e54] bg-emerald-50/70 border-x-2 border-emerald-500/80">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-emerald-100 text-[#075e54] inline-flex items-center justify-center shrink-0 shadow-2xs">
                        <HiCheck className="w-4 h-4 stroke-[2.5]" />
                      </span>
                      <span className="text-slate-900 font-extrabold">
                        Full no-code visual bot builder
                      </span>
                    </div>
                  </td>
                </tr>

                {/* Row 4: Account Ban Risk */}
                <tr className="hover:bg-slate-50/50 transition-colors bg-emerald-50/20">
                  <td className="p-4 sm:p-5 font-semibold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0 shadow-2xs">
                        <HiOutlineShieldCheck className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">
                          Account Ban Risk
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          Safety &amp; policy compliance
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-center">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-100 text-rose-700 font-bold text-xs">
                      <HiOutlineExclamationTriangle className="w-3.5 h-3.5" />
                      Severe Ban Risk
                    </span>
                  </td>
                  <td className="p-4 sm:p-5 text-center">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-xs">
                      <HiOutlineExclamationTriangle className="w-3.5 h-3.5" />
                      High Risk for Broadcasts
                    </span>
                  </td>
                  <td className="p-4 sm:p-5 font-bold text-[#075e54] bg-emerald-50/80 border-x-2 border-emerald-500/80">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-[#075e54] font-black text-xs shadow-2xs">
                      <HiCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                      0% Ban Risk (Meta Partner)
                    </span>
                  </td>
                </tr>

                {/* Row 5: Platform Markup on Messages */}
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4 sm:p-5 font-semibold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-purple-100 text-purple-700 flex items-center justify-center shrink-0 shadow-2xs">
                        <HiOutlineSparkles className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">
                          Platform Message Markup
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          Cost per conversation
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-400 font-medium">
                    N/A
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-400 font-medium">
                    N/A
                  </td>
                  <td className="p-4 sm:p-5 font-bold text-[#075e54] bg-emerald-50/70 border-x-2 border-emerald-500/80">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-emerald-100 text-[#075e54] inline-flex items-center justify-center shrink-0 shadow-2xs">
                        <HiCheck className="w-4 h-4 stroke-[2.5]" />
                      </span>
                      <span className="text-slate-900 font-extrabold">
                        0% markup (Direct Meta rates)
                      </span>
                    </div>
                  </td>
                </tr>

                {/* Row 6: Official Green Tick Badge */}
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4 sm:p-5 font-semibold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-teal-100 text-teal-700 flex items-center justify-center shrink-0 shadow-2xs">
                        <HiOutlineCheckBadge className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">
                          Official Green Tick Badge
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          Verified business profile status
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-400 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <HiXMark className="w-4 h-4 text-slate-400" />
                      Not supported
                    </span>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-400 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <HiXMark className="w-4 h-4 text-slate-400" />
                      Not supported
                    </span>
                  </td>
                  <td className="p-4 sm:p-5 font-bold text-[#075e54] bg-emerald-50/70 border-x-2 border-emerald-500/80">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-emerald-100 text-[#075e54] inline-flex items-center justify-center shrink-0 shadow-2xs">
                        <HiCheck className="w-4 h-4 stroke-[2.5]" />
                      </span>
                      <span className="text-slate-900 font-extrabold">
                        Full Meta verification assistance
                      </span>
                    </div>
                  </td>
                </tr>

                {/* Row 7: REST API & Webhooks */}
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4 sm:p-5 font-semibold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-sky-100 text-sky-700 flex items-center justify-center shrink-0 shadow-2xs">
                        <HiOutlineCodeBracket className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">
                          REST API &amp; Webhooks
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          Shopify, CRM &amp; Zapier sync
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-400 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <HiXMark className="w-4 h-4 text-slate-400" />
                      None
                    </span>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-400 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <HiXMark className="w-4 h-4 text-slate-400" />
                      None
                    </span>
                  </td>
                  <td className="p-4 sm:p-5 font-bold text-[#075e54] bg-emerald-50/70 border-x-2 border-emerald-500/80">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-emerald-100 text-[#075e54] inline-flex items-center justify-center shrink-0 shadow-2xs">
                        <HiCheck className="w-4 h-4 stroke-[2.5]" />
                      </span>
                      <span className="text-slate-900 font-extrabold">
                        Sub-second webhooks &amp; REST API
                      </span>
                    </div>
                  </td>
                </tr>

                {/* Row 8: Catalog Commerce */}
                <tr className="hover:bg-slate-50/50 transition-colors">
                  <td className="p-4 sm:p-5 font-semibold text-slate-900">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 shadow-2xs">
                        <HiOutlineShoppingBag className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900">
                          Catalog &amp; In-Chat Checkout
                        </div>
                        <div className="text-[11px] text-slate-500 font-normal">
                          WhatsApp commerce native sync
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-400 font-medium">
                    <span className="inline-flex items-center gap-1">
                      <HiXMark className="w-4 h-4 text-slate-400" />
                      None
                    </span>
                  </td>
                  <td className="p-4 sm:p-5 text-center text-slate-600 font-medium">
                    Basic manual mobile catalog
                  </td>
                  <td className="p-4 sm:p-5 font-bold text-[#075e54] bg-emerald-50/70 border-x-2 border-emerald-500/80">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-6 rounded-full bg-emerald-100 text-[#075e54] inline-flex items-center justify-center shrink-0 shadow-2xs">
                        <HiCheck className="w-4 h-4 stroke-[2.5]" />
                      </span>
                      <span className="text-slate-900 font-extrabold">
                        Automated catalog sync &amp; payments
                      </span>
                    </div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Integrated Trust & Action Footer */}
          <div className="p-4 sm:p-5 bg-slate-50 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-2 text-slate-600 font-medium">
              <span className="h-2.5 w-2.5 rounded-full bg-[#25d366]" />
              <span>
                Direct Meta Cloud API Infrastructure • 99.9% Platform SLA • Zero
                Lock-in
              </span>
            </div>
            <button
              type="button"
              onClick={() => setIsDemoModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#075e54] hover:bg-[#064e46] text-white font-bold transition-all shadow-xs shrink-0 cursor-pointer active:scale-[0.98]"
            >
              <span>Book Demo</span>
              <HiArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* BOTTOM CTA BANNER                                            */}
      {/* ============================================================ */}
      <section className="w-full px-4 sm:px-6 md:px-8 lg:px-12 xl:px-16 2xl:px-20">
        <div className="rounded-3xl bg-[#072420] text-white p-8 sm:p-14 text-center space-y-6 shadow-xl border border-emerald-900/60 w-full">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-emerald-950 border border-emerald-800 text-emerald-300 text-xs font-semibold">
            <HiSparkles className="w-3.5 h-3.5 text-[#25d366]" />
            <span>Ready to Scale Your Conversations?</span>
          </div>

          <h2 className="text-3xl sm:text-5xl font-extrabold tracking-tight max-w-2xl mx-auto leading-tight">
            Start Growing Your Business on WhatsApp Today
          </h2>

          <p className="text-slate-300 text-sm sm:text-base max-w-xl mx-auto leading-relaxed">
            Experience the power of the official Meta Cloud API with a 14-day
            free trial. Setup takes less than 5 minutes.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              href="/register"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#25d366] hover:bg-[#20bd5a] text-slate-950 font-bold text-sm shadow-md transition-all active:scale-[0.98]"
            >
              <span>Start Free Trial</span>
              <HiArrowRight className="w-4 h-4" />
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold text-sm border border-white/20 transition-all active:scale-[0.98]"
            >
              <span>Explore Plans</span>
            </Link>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-6 pt-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <HiCheck className="w-4 h-4 text-[#25d366]" />
              No credit card required
            </span>
            <span className="flex items-center gap-1.5">
              <HiCheck className="w-4 h-4 text-[#25d366]" />
              14-day free trial
            </span>
            <span className="flex items-center gap-1.5">
              <HiCheck className="w-4 h-4 text-[#25d366]" />
              5-minute Meta onboarding
            </span>
          </div>
        </div>
      </section>

      {/* Book Demo Modal */}
      <BookDemoModal
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
      />
    </div>
  );
}
