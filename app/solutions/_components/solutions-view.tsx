"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { BookDemoModal } from "@/components/landing/BookDemoModal";

export type SolutionId =
  | "all"
  | "marketing"
  | "sales"
  | "support"
  | "e-commerce"
  | "healthcare"
  | "e-learning"
  | "marketing-agency";

export interface TemplatePreview {
  category: "MARKETING" | "UTILITY" | "AUTHENTICATION";
  title: string;
  readRate: string;
  body: string;
  variables: string[];
  buttons: string[];
}

export interface ChatSimulationOption {
  id: string;
  chipLabel: string;
  userReplyText: string;
  botReplyText: string;
  botFollowUpText?: string;
  actionCard?: {
    type: "button" | "pdf" | "link";
    title: string;
    subtext: string;
  };
}

export interface SolutionDetail {
  id: SolutionId;
  category: "By Team" | "By Industry";
  badge: string;
  name: string;
  title: string;
  tagline: string;
  description: string;
  themeColor: string; // solid accent token
  iconBg: string;
  icon: React.ReactNode;
  kpis: { label: string; value: string; subtext: string }[];
  features: {
    title: string;
    desc: string;
    tag: string;
    icon: React.ReactNode;
  }[];
  interactiveChat: {
    businessName: string;
    statusText: string;
    avatarInitials: string;
    initialMessages: {
      sender: "business" | "customer";
      text: string;
      time: string;
      badge?: string;
    }[];
    options: ChatSimulationOption[];
  };
  templates: TemplatePreview[];
  comparison: {
    metric: string;
    chatify: string;
    legacyEmail: string;
    legacySms: string;
  }[];
  faqs: { question: string; answer: string }[];
}

export const SOLUTIONS_DATA: Record<Exclude<SolutionId, "all">, SolutionDetail> = {
  marketing: {
    id: "marketing",
    category: "By Team",
    badge: "For Marketing Teams",
    name: "Marketing",
    title: "High-Converting WhatsApp Broadcasts & Targeted Campaigns",
    tagline:
      "Reach opted-in customers directly with 98% open rates, dynamic audience segmentation, and multi-product carousel ads.",
    description:
      "Transform marketing performance by moving beyond ignored promotional emails. Chatify helps marketing leaders trigger hyper-personalized broadcasts, dynamic re-engagement drips, and Click-to-WhatsApp Meta Ad funnels with 0% platform markup.",
    themeColor: "text-purple-600",
    iconBg: "bg-purple-50 text-purple-600 border-purple-200",
    icon: (
      <svg className="w-5 h-5 fill-none stroke-current" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="m3 11 18-5v12L3 14v-3z" />
        <path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" />
      </svg>
    ),
    kpis: [
      { label: "Average Open Rate", value: "98%", subtext: "vs 18% standard industry email benchmark" },
      { label: "Click-Through Rate", value: "45%+", subtext: "Direct interaction on native CTA buttons" },
      { label: "Repeat Sales Cycle", value: "3.4x", subtext: "Faster repeat orders driven by personalized alerts" },
    ],
    features: [
      {
        title: "Dynamic Audience Segmentation",
        desc: "Filter contacts by custom tags, lifetime order value, purchase frequency, and city to dispatch hyper-relevant broadcasts.",
        tag: "Targeting",
        icon: (
          <svg className="w-5 h-5 text-purple-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
        ),
      },
      {
        title: "Interactive Catalogs & CTA Buttons",
        desc: "Equip broadcast campaigns with 1-tap action buttons, product catalogs, and live checkout links directly inside WhatsApp.",
        tag: "Engagement",
        icon: (
          <svg className="w-5 h-5 text-purple-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M3 9h18" />
            <path d="M9 21V9" />
          </svg>
        ),
      },
      {
        title: "0% Meta API Markup",
        desc: "Pay only official Meta Cloud API rates. Zero per-message surcharge, zero hidden conversation fees.",
        tag: "Meta Official",
        icon: (
          <svg className="w-5 h-5 text-purple-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="m15 9-6 6" />
            <path d="M9 9h.01" />
            <path d="M15 15h.01" />
          </svg>
        ),
      },
      {
        title: "Anti-Ban Smart Queue Throttling",
        desc: "Queue multi-thousand recipient campaigns with automated throughput limits (80 msg/sec) and phone health monitors.",
        tag: "Tier-4 Protection",
        icon: (
          <svg className="w-5 h-5 text-purple-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
          </svg>
        ),
      },
      {
        title: "Drip Nurture Automations",
        desc: "Schedule automated multi-day broadcast sequences triggered by user clicks, cart status, or custom CRM events.",
        tag: "Automation",
        icon: (
          <svg className="w-5 h-5 text-purple-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
          </svg>
        ),
      },
      {
        title: "Real-Time Revenue Attribution",
        desc: "Track exact deliveries, read receipts, button taps, and checkout revenue in real time on an interactive analytics board.",
        tag: "Analytics",
        icon: (
          <svg className="w-5 h-5 text-purple-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 3v18h18" />
            <path d="m19 9-5 5-4-4-3 3" />
          </svg>
        ),
      },
    ],
    interactiveChat: {
      businessName: "LuxeWear Marketing",
      statusText: "Verified Business • Official Cloud API",
      avatarInitials: "LM",
      initialMessages: [
        {
          sender: "business",
          text: "Hi Priya! 🎁 Weekend VIP Flash Sale is LIVE! Enjoy 30% OFF our new Summer Collection before public launch. Tap below to claim your code:",
          time: "10:30 AM",
          badge: "Summer VIP Drop",
        },
      ],
      options: [
        {
          id: "claim-code",
          chipLabel: "⚡ Claim 30% Code",
          userReplyText: "⚡ Claim 30% Code",
          botReplyText: "Awesome, Priya! 🎉 Your personal promo code is VIP30. It gives you 30% off your entire cart. Code expires in 4 hours!",
          actionCard: {
            type: "link",
            title: "Apply Code VIP30 Automatically",
            subtext: "1-Click checkout with discount applied",
          },
        },
        {
          id: "view-catalog",
          chipLabel: "🛍️ View Product Catalog",
          userReplyText: "🛍️ View Product Catalog",
          botReplyText: "Here are today's top trending items from our catalog. You can tap any item to view sizes and place your order directly:",
          actionCard: {
            type: "button",
            title: "Summer Essentials Catalog (42 Items)",
            subtext: "Free shipping included on orders above $50",
          },
        },
        {
          id: "talk-stylist",
          chipLabel: "💬 Chat with Stylist",
          userReplyText: "💬 Chat with Stylist",
          botReplyText: "Connecting you with Sarah from our styling team! She will recommend the right fits and color pairings for you.",
          botFollowUpText: "Sarah is typing...",
        },
      ],
    },
    templates: [
      {
        category: "MARKETING",
        title: "VIP Flash Sale Announcement",
        readRate: "98.7% Read Rate",
        body: "Hello {{1}}, our Exclusive Flash Sale is live for the next 24 hours! Get {{2}}% OFF on all new arrivals. Use code {{3}} at checkout.",
        variables: ["{{1}} = Customer Name", "{{2}} = Discount %", "{{3}} = Promo Code"],
        buttons: ["⚡ Claim Discount", "🛍️ View Catalog"],
      },
      {
        category: "MARKETING",
        title: "Seasonal Re-Engagement Offer",
        readRate: "97.4% Read Rate",
        body: "Hey {{1}}, we noticed you haven't shopped with us in a while! Here is an exclusive {{2}} store credit valid until midnight this Sunday.",
        variables: ["{{1}} = Customer Name", "{{2}} = Credit Amount"],
        buttons: ["🎁 Claim Credit", "👋 Talk to Support"],
      },
      {
        category: "MARKETING",
        title: "New Product Collection Drop",
        readRate: "99.1% Read Rate",
        body: "The wait is over! The {{1}} Collection is officially in stock. Only {{2}} pieces available in this limited batch.",
        variables: ["{{1}} = Collection Name", "{{2}} = Stock Count"],
        buttons: ["👀 Browse Lookbook", "🛒 Shop Now"],
      },
    ],
    comparison: [
      { metric: "Average Open Rate", chatify: "98%", legacyEmail: "18% - 22%", legacySms: "35% - 40%" },
      { metric: "Response Time", chatify: "< 90 seconds", legacyEmail: "4 - 8 hours", legacySms: "3 - 5 hours" },
      { metric: "Interactivity", chatify: "Rich CTA buttons & catalogs", legacyEmail: "Static text & links", legacySms: "Plain 160 chars" },
      { metric: "Platform Markup", chatify: "0% markup (Meta direct)", legacyEmail: "High monthly SaaS tiers", legacySms: "Expensive telecom charges" },
    ],
    faqs: [
      {
        question: "Can our WhatsApp phone number get banned when sending bulk broadcasts?",
        answer:
          "No. Chatify runs on the official Meta WhatsApp Cloud API with built-in Tier-4 rate throttling (up to 80 messages/second) and phone number health tracking. Unlike unofficial web-scrapers, official Cloud API messages comply 100% with Meta policies.",
      },
      {
        question: "How do Meta Cloud API template approvals work?",
        answer:
          "Meta pre-approves message templates to safeguard user privacy. Chatify features an in-app template editor with instant Meta sync, status webhooks, and sample approved templates that typically approve within 2 to 15 minutes.",
      },
      {
        question: "Does Chatify charge extra per-message markup on WhatsApp conversations?",
        answer:
          "Zero. Chatify provides direct Meta Cloud API integration. You only pay official Meta conversation costs directly to Meta, with no hidden middleman fees.",
      },
    ],
  },

  sales: {
    id: "sales",
    category: "By Team",
    badge: "For Sales Teams",
    name: "Sales & CRM",
    title: "Capture Inbound Leads & Accelerate Deals into Closed Revenue",
    tagline:
      "Engage Click-to-WhatsApp Meta Ad prospects in sub-seconds, qualify deals automatically, and route hot leads to reps.",
    description:
      "When a buyer clicks your ad or visits your site, response speed determines deal success. Chatify automates instant lead intake, qualifies budgets and timelines through interactive buttons, and assigns prospects to reps via round-robin distribution.",
    themeColor: "text-emerald-700",
    iconBg: "bg-emerald-50 text-emerald-700 border-emerald-200",
    icon: (
      <svg className="w-5 h-5 fill-none stroke-current" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <circle cx="12" cy="12" r="6" />
        <circle cx="12" cy="12" r="2" />
      </svg>
    ),
    kpis: [
      { label: "First Lead Response", value: "< 0.4s", subtext: "Automated instant lead intake from Meta Ads" },
      { label: "Cost Per Qualified Lead", value: "-58%", subtext: "Reduced CPL compared to web landing page forms" },
      { label: "Pipeline Win Rate", value: "3.2x", subtext: "Higher closing rate on WhatsApp vs email outreach" },
    ],
    features: [
      {
        title: "Click-to-WhatsApp Ad Integration",
        desc: "Ingest leads directly from Instagram and Facebook ads with pre-filled referral context and ad campaign IDs.",
        tag: "Meta Ads",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
        ),
      },
      {
        title: "Sub-Second Lead Qualification",
        desc: "Ask 3-step interactive questions to score budget, company size, and purchase timeline before passing to a sales rep.",
        tag: "Qualification",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m9 12 2 2 4-4" />
            <circle cx="12" cy="12" r="10" />
          </svg>
        ),
      },
      {
        title: "Smart Round-Robin Agent Routing",
        desc: "Distribute hot prospects fairly among available sales reps based on shifts, workload, or deal value tiers.",
        tag: "Distribution",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3" />
            <path d="M3 12h3M18 12h3M12 3v3M12 18v3" />
          </svg>
        ),
      },
      {
        title: "Live In-Chat Demo Booking",
        desc: "Allow prospects to select available calendar slots without leaving WhatsApp, syncing directly with Google Calendar.",
        tag: "Scheduling",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect width="18" height="18" x="3" y="4" rx="2" />
            <line x1="16" x2="16" y1="2" y2="6" />
            <line x1="8" x2="8" y1="2" y2="6" />
            <line x1="3" x2="21" y1="10" y2="10" />
          </svg>
        ),
      },
      {
        title: "Two-Way CRM Synchronization",
        desc: "Push lead details, custom tags, conversation transcripts, and deal statuses directly to HubSpot, Salesforce, and Zoho.",
        tag: "CRM Sync",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
        ),
      },
      {
        title: "1-Tap Payment Link Generation",
        desc: "Generate and deliver secure payment links (Stripe, Razorpay, UPI) in chat so customers can lock in quotes instantly.",
        tag: "Payments",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect width="20" height="14" x="2" y="5" rx="2" />
            <line x1="2" x2="22" y1="10" y2="10" />
          </svg>
        ),
      },
    ],
    interactiveChat: {
      businessName: "CloudScale Inbound Sales",
      statusText: "Verified Business • Sub-Second Lead Bot",
      avatarInitials: "CS",
      initialMessages: [
        {
          sender: "business",
          text: "Hi Alex! 👋 Thanks for clicking our WhatsApp Cloud API ad. How can our sales engineering team assist you today?",
          time: "02:15 PM",
          badge: "Ad: Scale Inbound Leads",
        },
      ],
      options: [
        {
          id: "book-demo",
          chipLabel: "📅 Book 15-Min Demo",
          userReplyText: "📅 Book 15-Min Demo",
          botReplyText: "Perfect! We have live slots open today. Tap below to pick a convenient 15-minute slot with our senior product specialist:",
          actionCard: {
            type: "button",
            title: "Select Demo Slot (Today: 3:30 PM or 5:00 PM)",
            subtext: "Includes personalized architecture review",
          },
        },
        {
          id: "get-pricing",
          chipLabel: "📊 See Custom Pricing",
          userReplyText: "📊 See Custom Pricing",
          botReplyText: "Chatify offers 0% Meta markup on conversation fees! How many monthly contacts are you planning to reach?",
          actionCard: {
            type: "link",
            title: "View Pricing Matrix & Volume Tiers",
            subtext: "Tier-1 to Tier-4 unlimited pricing overview",
          },
        },
        {
          id: "talk-rep",
          chipLabel: "📞 Talk to Sales Rep",
          userReplyText: "📞 Talk to Sales Rep",
          botReplyText: "Connecting you with Jason (Senior Deal Lead). He has reviewed your inquiry and is opening this chat now.",
          botFollowUpText: "Jason has joined the conversation ✓✓",
        },
      ],
    },
    templates: [
      {
        category: "UTILITY",
        title: "Instant Inbound Lead Confirmation",
        readRate: "99.4% Read Rate",
        body: "Hi {{1}}, thanks for reaching out regarding {{2}}! A dedicated product specialist has been assigned to your inquiry and will connect shortly.",
        variables: ["{{1}} = Prospect Name", "{{2}} = Solution Requested"],
        buttons: ["📅 Pick Demo Slot", "💬 Chat Immediately"],
      },
      {
        category: "MARKETING",
        title: "Custom Quote & Proposal Alert",
        readRate: "98.2% Read Rate",
        body: "Hello {{1}}, your customized proposal for {{2}} is ready for review. Tap below to view your quote and secure early-bird pricing.",
        variables: ["{{1}} = Prospect Name", "{{2}} = Plan Name"],
        buttons: ["📄 View Proposal PDF", "✓ Accept & Pay"],
      },
      {
        category: "UTILITY",
        title: "Demo Calendar Reminder",
        readRate: "99.1% Read Rate",
        body: "Quick reminder: Your demo with {{1}} is scheduled for {{2}} at {{3}}. Tap below to join or reschedule.",
        variables: ["{{1}} = Rep Name", "{{2}} = Date", "{{3}} = Time"],
        buttons: ["🎥 Join Video Call", "🔄 Reschedule"],
      },
    ],
    comparison: [
      { metric: "Lead Response Time", chatify: "< 30 seconds", legacyEmail: "8 - 24 hours", legacySms: "2 - 4 hours" },
      { metric: "Form Completion Rate", chatify: "74% via chat buttons", legacyEmail: "12% web forms", legacySms: "18% text reply" },
      { metric: "Meeting Show-Up Rate", chatify: "85% with WhatsApp alerts", legacyEmail: "42% calendar email", legacySms: "50% SMS reminder" },
      { metric: "Deal Closing Cycle", chatify: "11 days average", legacyEmail: "34 days average", legacySms: "28 days average" },
    ],
    faqs: [
      {
        question: "Can multiple sales reps reply from the same WhatsApp phone number?",
        answer:
          "Yes! Chatify gives your entire sales team access to one unified official WhatsApp number. You can assign conversations to specific reps, write private internal notes, and track individual response times.",
      },
      {
        question: "How do Click-to-WhatsApp Meta Ads work with Chatify?",
        answer:
          "When users click 'Send Message' on your Facebook or Instagram ad, WhatsApp opens automatically on their phone with a pre-filled message. Chatify ingests the lead, records the ad campaign ID, and triggers your automated qualification bot immediately.",
      },
      {
        question: "Does Chatify integrate with our existing CRM?",
        answer:
          "Chatify offers native two-way synchronization with HubSpot, Salesforce, Zoho CRM, and customizable REST Webhooks/Zapier to keep lead contacts, notes, and deal stages aligned in real time.",
      },
    ],
  },

  support: {
    id: "support",
    category: "By Team",
    badge: "For Support Teams",
    name: "Customer Support",
    title: "24/7 Automated FAQ Bots & Unified Multi-Agent Live Inbox",
    tagline:
      "Resolve 78% of repetitive tickets instantly, empower unlimited human agents, and maintain 100% SLA compliance.",
    description:
      "Customer frustration peaks when they wait on hold or in slow email queues. With Chatify, resolve common inquiries automatically using visual no-code bot flows, then seamlessly hand off complex inquiries to live agents with full context.",
    themeColor: "text-blue-700",
    iconBg: "bg-blue-50 text-blue-700 border-blue-200",
    icon: (
      <svg className="w-5 h-5 fill-none stroke-current" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 18v-6a9 9 0 0 1 18 0v6" />
        <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z" />
      </svg>
    ),
    kpis: [
      { label: "Routine Deflection", value: "78%", subtext: "Resolved by automated visual bots with 0 agent touch" },
      { label: "First Response Speed", value: "12 sec", subtext: "Average automated response and triage speed" },
      { label: "Customer CSAT Score", value: "4.9 / 5", subtext: "High satisfaction rating on WhatsApp channel" },
    ],
    features: [
      {
        title: "Multi-Agent Shared Live Inbox",
        desc: "Empower dozens or hundreds of support agents on a single phone number with ticket assignment and collision detection.",
        tag: "Collaboration",
        icon: (
          <svg className="w-5 h-5 text-blue-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
          </svg>
        ),
      },
      {
        title: "24/7 Visual No-Code Bot Flows",
        desc: "Build automated triage trees for order tracking, cancellations, FAQs, and office hours without writing code.",
        tag: "Bot Builder",
        icon: (
          <svg className="w-5 h-5 text-blue-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M9 3v18" />
            <path d="m14 9 3 3-3 3" />
          </svg>
        ),
      },
      {
        title: "Push-to-Talk Voice Notes",
        desc: "Record, send, and play audio voice messages directly inside the shared inbox for natural, human customer care.",
        tag: "Voice Care",
        icon: (
          <svg className="w-5 h-5 text-blue-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
            <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
            <line x1="12" x2="12" y1="19" y2="22" />
          </svg>
        ),
      },
      {
        title: "Canned Replies & Hotkey Snippets",
        desc: "Reply in milliseconds using pre-composed answers (/refund, /shipping, /hours) with dynamic customer variable injection.",
        tag: "Productivity",
        icon: (
          <svg className="w-5 h-5 text-blue-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m13 2-2 10h5L11 22l2-10H8l5-10z" />
          </svg>
        ),
      },
      {
        title: "Private Internal Notes & Mentions",
        desc: "Collaborate silently inside conversation threads by tagging teammates (@rahul) without exposing notes to the customer.",
        tag: "Team Notes",
        icon: (
          <svg className="w-5 h-5 text-blue-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 20h9" />
            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
          </svg>
        ),
      },
      {
        title: "Live SLA Countdown & CSAT Surveys",
        desc: "Enforce response time SLAs with visible 24-hour window countdowns and automated post-resolution rating surveys.",
        tag: "SLA & Quality",
        icon: (
          <svg className="w-5 h-5 text-blue-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        ),
      },
    ],
    interactiveChat: {
      businessName: "Chatify 24/7 Support Desk",
      statusText: "Verified Business • Live Team Available",
      avatarInitials: "SD",
      initialMessages: [
        {
          sender: "business",
          text: "Hi there! Welcome to Support. How can we help you today? Please choose an option below for instant resolution:",
          time: "11:00 AM",
          badge: "Ticket #SUP-4819",
        },
      ],
      options: [
        {
          id: "track-order",
          chipLabel: "📦 Track My Order",
          userReplyText: "📦 Track My Order",
          botReplyText: "Looking up your recent dispatch! Order #9942 was shipped via BlueDart. Current Status: Out for delivery today by 4:00 PM.",
          actionCard: {
            type: "link",
            title: "Live Courier Tracking Link",
            subtext: "Courier AWB: BD-88291048",
          },
        },
        {
          id: "return-refund",
          chipLabel: "🔄 Request Return / Refund",
          userReplyText: "🔄 Request Return / Refund",
          botReplyText: "Items delivered within the last 7 days are eligible for easy pickup. Would you like a replacement or a bank refund?",
          actionCard: {
            type: "button",
            title: "Initiate Free Home Pickup",
            subtext: "Pickup scheduled within 24 hours",
          },
        },
        {
          id: "live-agent",
          chipLabel: "🙋 Speak with Live Agent",
          userReplyText: "🙋 Speak with Live Agent",
          botReplyText: "Transferring you to our Tier-2 Support Specialist. Average wait time is currently 18 seconds.",
          botFollowUpText: "Agent Marcus has accepted your ticket. Marcus: 'Hello! I am reviewing your order details now.'",
        },
      ],
    },
    templates: [
      {
        category: "UTILITY",
        title: "Support Ticket Acknowledgment",
        readRate: "99.2% Read Rate",
        body: "Hi {{1}}, we received your inquiry regarding Ticket #{{2}}. Our team is investigating and will update you within {{3}}.",
        variables: ["{{1}} = Customer Name", "{{2}} = Ticket ID", "{{3}} = Estimated SLA"],
        buttons: ["🔍 View Ticket Status", "💬 Add Details"],
      },
      {
        category: "UTILITY",
        title: "Issue Resolution & CSAT Rating",
        readRate: "96.8% Read Rate",
        body: "Hello {{1}}, Ticket #{{2}} has been marked as resolved by {{3}}. How was your support experience today?",
        variables: ["{{1}} = Customer Name", "{{2}} = Ticket ID", "{{3}} = Agent Name"],
        buttons: ["⭐ Excellent (5/5)", "⚠️ Needs Attention"],
      },
      {
        category: "UTILITY",
        title: "Service Outage / Maintenance Update",
        readRate: "98.9% Read Rate",
        body: "Important Notice: Scheduled maintenance for {{1}} is scheduled on {{2}}. Services will resume normally by {{3}}.",
        variables: ["{{1}} = Service Name", "{{2}} = Date/Time", "{{3}} = ETA"],
        buttons: ["🌐 System Status", "💬 Contact Helpdesk"],
      },
    ],
    comparison: [
      { metric: "First Response Time", chatify: "12 seconds", legacyEmail: "6 - 12 hours", legacySms: "N/A (No 2-way)" },
      { metric: "Ticket Resolution Rate", chatify: "78% bot automated", legacyEmail: "0% (Manual reading)", legacySms: "0%" },
      { metric: "CSAT Satisfaction", chatify: "92% Positive", legacyEmail: "61% Positive", legacySms: "54% Positive" },
      { metric: "Multi-Agent Seat Cost", chatify: "Unlimited agents included", legacyEmail: "Per-seat license fees", legacySms: "Single user portal" },
    ],
    faqs: [
      {
        question: "Can multiple team members chat simultaneously without overwriting each other?",
        answer:
          "Yes. Chatify includes live collision detection. When one agent is typing, other team members see a clear indicator to prevent duplicate responses.",
      },
      {
        question: "What is the 24-hour WhatsApp messaging window?",
        answer:
          "When a customer messages you, Meta opens a 24-hour customer service window where you can send freeform messages with zero per-message charges. Chatify shows a real-time countdown timer on every conversation.",
      },
      {
        question: "Can we set automated out-of-office and holiday messages?",
        answer:
          "Yes. You can configure working hours, holiday schedules, and custom out-of-office automated replies that triage urgent issues even when your staff is away.",
      },
    ],
  },

  "e-commerce": {
    id: "e-commerce",
    category: "By Industry",
    badge: "For E-Commerce & D2C",
    name: "E-Commerce & D2C",
    title: "Recover Abandoned Carts, Verify COD & Automate Shipping Alerts",
    tagline:
      "D2C brands recover up to 38% of abandoned checkouts and cut costly COD return-to-origin cancellations on WhatsApp.",
    description:
      "Online shoppers abandon 70% of carts and frequently cancel COD orders at the doorstep. Chatify connects with Shopify and WooCommerce to trigger automated WhatsApp recovery flows with 1-tap discounts, verify customer addresses before dispatch, and send live tracking notifications.",
    themeColor: "text-teal-700",
    iconBg: "bg-teal-50 text-teal-700 border-teal-200",
    icon: (
      <svg className="w-5 h-5 fill-none stroke-current" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
        <path d="M3 6h18" />
        <path d="M16 10a4 4 0 0 1-8 0" />
      </svg>
    ),
    kpis: [
      { label: "Abandoned Cart Recovery", value: "38%", subtext: "Average recovered checkout rate via WhatsApp nudges" },
      { label: "COD Return-to-Origin (RTO)", value: "-45%", subtext: "Fewer failed deliveries via address verification" },
      { label: "Repeat Purchase Rate", value: "+65%", subtext: "Higher lifetime value through catalog broadcasts" },
    ],
    features: [
      {
        title: "Automated Cart Recovery Sequences",
        desc: "Trigger smart recovery sequences 15 minutes, 3 hours, and 24 hours after abandonment with product photos and pre-filled checkout links.",
        tag: "Cart Recovery",
        icon: (
          <svg className="w-5 h-5 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="8" cy="21" r="1" />
            <circle cx="19" cy="21" r="1" />
            <path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12" />
          </svg>
        ),
      },
      {
        title: "COD Verification & Address Check",
        desc: "Ask buyers to confirm their address and intent with 1 tap before packing, eliminating bogus COD dispatches and courier penalties.",
        tag: "RTO Prevention",
        icon: (
          <svg className="w-5 h-5 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
          </svg>
        ),
      },
      {
        title: "Live Shipping & Delivery Alerts",
        desc: "Send automated updates when orders are packed, dispatched, out for delivery, and successfully delivered with real-time tracking links.",
        tag: "Order Status",
        icon: (
          <svg className="w-5 h-5 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect width="16" height="12" x="1" y="3" rx="2" />
            <path d="M17 8h4l3 3v4h-7V8z" />
            <circle cx="5.5" cy="18.5" r="2.5" />
            <circle cx="18.5" cy="18.5" r="2.5" />
          </svg>
        ),
      },
      {
        title: "Native WhatsApp Product Catalog",
        desc: "Sync your Shopify inventory to showcase collections, variants, and stock counts directly in WhatsApp with 1-tap cart buttons.",
        tag: "In-Chat Commerce",
        icon: (
          <svg className="w-5 h-5 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect width="18" height="18" x="3" y="3" rx="2" />
            <path d="M3 9h18" />
          </svg>
        ),
      },
      {
        title: "COD-to-Prepaid Conversion",
        desc: "Incentivize COD buyers with an instant 5% UPI discount to convert risky COD shipments into guaranteed prepaid revenue.",
        tag: "Cash Flow",
        icon: (
          <svg className="w-5 h-5 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
          </svg>
        ),
      },
      {
        title: "Post-Delivery Review Collection",
        desc: "Prompt buyers for photos and star reviews 3 days post-delivery, routing positive ratings to Google and resolving complaints privately.",
        tag: "Reviews",
        icon: (
          <svg className="w-5 h-5 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
          </svg>
        ),
      },
    ],
    interactiveChat: {
      businessName: "Nordic Haven Store",
      statusText: "Verified Business • Official Cloud Store",
      avatarInitials: "NH",
      initialMessages: [
        {
          sender: "business",
          text: "Hi Ananya! 👋 You left the Minimalist Wool Rug in your cart. We saved it for you and added an extra 10% OFF code:",
          time: "03:40 PM",
          badge: "Saved Cart #ORD-7721",
        },
      ],
      options: [
        {
          id: "complete-order",
          chipLabel: "⚡ Checkout (10% OFF)",
          userReplyText: "⚡ Checkout (10% OFF)",
          botReplyText: "Discount code EXTRA10 applied! Tap below to finish your order in 30 seconds:",
          actionCard: {
            type: "link",
            title: "1-Click Checkout: $89.10 (Save $9.90)",
            subtext: "Free express shipping included",
          },
        },
        {
          id: "confirm-cod",
          chipLabel: "✓ Confirm COD Address",
          userReplyText: "✓ Confirm COD Address",
          botReplyText: "Great! Your order will ship to: Flat 402, Green Valley Apts, Bangalore 560038. Is this correct?",
          actionCard: {
            type: "button",
            title: "Yes, Address is Correct • Dispatch Now",
            subtext: "Expected delivery in 2 business days",
          },
        },
        {
          id: "size-guide",
          chipLabel: "📏 Check Dimensions",
          userReplyText: "📏 Check Dimensions",
          botReplyText: "The Minimalist Wool Rug is 5ft x 7ft (150cm x 210cm), woven from 100% sustainable organic wool. Would you like to see customer room photos?",
          actionCard: {
            type: "pdf",
            title: "View Rug Sizing & Placement Guide (PDF)",
            subtext: "High-resolution styling photos",
          },
        },
      ],
    },
    templates: [
      {
        category: "MARKETING",
        title: "Abandoned Cart Nudge with Discount",
        readRate: "98.9% Read Rate",
        body: "Hi {{1}}, you left {{2}} in your cart! Complete your purchase today with {{3}}% OFF using code {{4}}.",
        variables: ["{{1}} = Customer Name", "{{2}} = Product Name", "{{3}} = Discount %", "{{4}} = Code"],
        buttons: ["🛒 Complete Purchase", "💬 Ask Question"],
      },
      {
        category: "UTILITY",
        title: "COD Order Confirmation & Address Check",
        readRate: "99.3% Read Rate",
        body: "Hi {{1}}, thank you for your COD order #{{2}}! Please confirm your delivery address: {{3}} to initiate dispatch.",
        variables: ["{{1}} = Customer Name", "{{2}} = Order ID", "{{3}} = Street Address"],
        buttons: ["✓ Confirm Order", "❌ Cancel Order"],
      },
      {
        category: "UTILITY",
        title: "Out-for-Delivery Live Alert",
        readRate: "99.5% Read Rate",
        body: "Exciting news {{1}}! Your package #{{2}} is out for delivery today with courier partner {{3}}. OTP for delivery is {{4}}.",
        variables: ["{{1}} = Customer Name", "{{2}} = Order ID", "{{3}} = Courier Partner", "{{4}} = Delivery OTP"],
        buttons: ["📍 Live Map Tracking", "📞 Contact Courier"],
      },
    ],
    comparison: [
      { metric: "Cart Recovery Rate", chatify: "38%", legacyEmail: "8% - 11%", legacySms: "14%" },
      { metric: "COD Confirmation Rate", chatify: "89% within 1 hour", legacyEmail: "24%", legacySms: "45%" },
      { metric: "RTO Failure Rate", chatify: "Reduced by 45%", legacyEmail: "No impact", legacySms: "-12%" },
      { metric: "Store Sync Setup", chatify: "3-minute Shopify App", legacyEmail: "Complex webhooks", legacySms: "Manual CSV uploads" },
    ],
    faqs: [
      {
        question: "Does Chatify integrate directly with Shopify and WooCommerce?",
        answer:
          "Yes! Chatify connects seamlessly to Shopify, WooCommerce, and custom headless e-commerce setups via direct REST webhooks, synchronizing orders, abandoned checkouts, and fulfillment events automatically.",
      },
      {
        question: "How does automated COD verification stop bogus orders?",
        answer:
          "Immediately after a COD checkout, Chatify sends a WhatsApp template asking the buyer to confirm or cancel with 1 tap. Unconfirmed orders can be held or flagged, saving warehouse packing time and courier shipping fees.",
      },
      {
        question: "Can customers browse and purchase products directly inside WhatsApp?",
        answer:
          "Yes. Chatify supports Meta's native WhatsApp Catalog. Shoppers can view images, prices, variants, add items to their WhatsApp cart, and check out with integrated payment links.",
      },
    ],
  },

  healthcare: {
    id: "healthcare",
    category: "By Industry",
    badge: "For Healthcare & Clinics",
    name: "Healthcare & Clinics",
    title: "Appointment Booking, Visit Alerts & Secure Diagnostic Reports",
    tagline:
      "Cut patient no-shows by 74%, automate doctor consultation bookings, and securely deliver password-protected lab PDFs.",
    description:
      "Healthcare practices and diagnostic labs require reliable, compassionate communication. Chatify provides compliant patient intake, automated appointment reminders with 1-tap rescheduling, clinic location maps, and instant PDF lab report delivery directly to patients' phones.",
    themeColor: "text-[#075e54]",
    iconBg: "bg-emerald-50 text-[#075e54] border-emerald-200",
    icon: (
      <svg className="w-5 h-5 fill-none stroke-current" viewBox="0 0 24 24" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 5v14" />
        <path d="M5 12h14" />
      </svg>
    ),
    kpis: [
      { label: "Clinic No-Show Rate", value: "-74%", subtext: "Fewer missed doctor appointments with timely alerts" },
      { label: "Lab Report Delivery", value: "94%", subtext: "Patients access digital reports on the same day" },
      { label: "Patient Intake Speed", value: "3x Faster", subtext: "Pre-consultation medical questionnaires in chat" },
    ],
    features: [
      {
        title: "Doctor Consultation Booking",
        desc: "Patients pick specialty, clinic branch, and doctor slot in a 3-step WhatsApp flow, syncing with your clinic management system.",
        tag: "Appointments",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect width="18" height="18" x="3" y="4" rx="2" />
            <line x1="16" x2="16" y1="2" y2="6" />
            <line x1="8" x2="8" y1="2" y2="6" />
            <line x1="3" x2="21" y1="10" y2="10" />
          </svg>
        ),
      },
      {
        title: "Automated Visit Reminders & Reschedule",
        desc: "Send reminders 24h and 2h prior with clinic address, preparation instructions, and 1-tap reschedule buttons.",
        tag: "No-Show Prevention",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        ),
      },
      {
        title: "Secure PDF Lab Report Delivery",
        desc: "Deliver password-protected blood test reports, radiology scans, and prescriptions directly to patient chats with end-to-end security.",
        tag: "Diagnostic Reports",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" x2="8" y1="13" y2="13" />
            <line x1="16" x2="8" y1="17" y2="17" />
          </svg>
        ),
      },
      {
        title: "Post-Consultation Care Plans",
        desc: "Automate care instructions, dosage reminders, and wellness checklists after clinic visits to support patient recovery.",
        tag: "Care Follow-Up",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
          </svg>
        ),
      },
      {
        title: "Pre-Visit Intake Forms",
        desc: "Collect medical history, allergies, and insurance policy cards in chat before arrival, cutting waiting room congestion.",
        tag: "Digital Intake",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <line x1="9" x2="15" y1="15" y2="15" />
          </svg>
        ),
      },
      {
        title: "Doctor Multi-Branch Routing",
        desc: "Route inquiries automatically according to clinic location, doctor availability, and medical department.",
        tag: "Branch Routing",
        icon: (
          <svg className="w-5 h-5 text-emerald-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
            <path d="M2 12h20" />
          </svg>
        ),
      },
    ],
    interactiveChat: {
      businessName: "City Care Clinic & Diagnostics",
      statusText: "Verified Business • Hospital Health Desk",
      avatarInitials: "CC",
      initialMessages: [
        {
          sender: "business",
          text: "Appointment Alert: Sarah, your consultation with Dr. Mehta (Cardiology) is scheduled for tomorrow at 10:30 AM.",
          time: "04:00 PM",
          badge: "Booking #APPT-209",
        },
      ],
      options: [
        {
          id: "confirm-appt",
          chipLabel: "✓ Confirm Appointment",
          userReplyText: "✓ Confirm Appointment",
          botReplyText: "Appointment confirmed! Fasting instructions: Please avoid food for 8 hours prior to your lipid panel test. See you tomorrow at 10:30 AM.",
          actionCard: {
            type: "link",
            title: "Clinic Directions (Google Maps)",
            subtext: "Main Hospital Tower, 3rd Floor, Room 304",
          },
        },
        {
          id: "download-report",
          chipLabel: "📄 Download Lab Report",
          userReplyText: "📄 Download Lab Report",
          botReplyText: "Your diagnostic test results are ready! Use your registered year of birth (YYYY) as the password to open this file:",
          actionCard: {
            type: "pdf",
            title: "Comprehensive Blood Panel Report (PDF)",
            subtext: "Signed by Chief Pathologist Dr. Roy",
          },
        },
        {
          id: "reschedule-slot",
          chipLabel: "🔄 Reschedule Slot",
          userReplyText: "🔄 Reschedule Slot",
          botReplyText: "No problem! Dr. Mehta has openings this Thursday at 2:00 PM or Friday at 11:00 AM. Which works best?",
          actionCard: {
            type: "button",
            title: "Pick New Date & Time Slot",
            subtext: "Instant calendar update",
          },
        },
      ],
    },
    templates: [
      {
        category: "UTILITY",
        title: "Doctor Consultation Reminder",
        readRate: "99.4% Read Rate",
        body: "Reminder: {{1}}, your appointment with {{2}} is scheduled on {{3}} at {{4}}. Please arrive 10 minutes prior.",
        variables: ["{{1}} = Patient Name", "{{2}} = Doctor Name", "{{3}} = Date", "{{4}} = Time"],
        buttons: ["✓ Confirm Visit", "🔄 Reschedule Time"],
      },
      {
        category: "UTILITY",
        title: "Diagnostic Report Ready Notice",
        readRate: "98.8% Read Rate",
        body: "Hello {{1}}, your diagnostic reports for {{2}} (Test ID: {{3}}) are now available. Tap below to download your secure report.",
        variables: ["{{1}} = Patient Name", "{{2}} = Test Name", "{{3}} = Sample ID"],
        buttons: ["📄 Download PDF Report", "📞 Speak to Clinic"],
      },
      {
        category: "UTILITY",
        title: "Post-Consultation Prescription Alert",
        readRate: "99.1% Read Rate",
        body: "Hi {{1}}, here is your digital prescription from {{2}}. Follow dosage instructions carefully and feel free to reach out with questions.",
        variables: ["{{1}} = Patient Name", "{{2}} = Doctor Name"],
        buttons: ["💊 View Prescription", "📅 Book Follow-Up"],
      },
    ],
    comparison: [
      { metric: "Appointment Attendance", chatify: "94% Attendance", legacyEmail: "58% Attendance", legacySms: "72% Attendance" },
      { metric: "Report Download Rate", chatify: "94% on same day", legacyEmail: "31% (Spam issues)", legacySms: "Shortlink friction" },
      { metric: "Rescheduling Friction", chatify: "1-tap in WhatsApp", legacyEmail: "Phone call hold queue", legacySms: "Manual call back" },
      { metric: "Data Security", chatify: "Password-protected PDFs", legacyEmail: "Unencrypted attachments", legacySms: "Plain text links" },
    ],
    faqs: [
      {
        question: "Is patient medical data secure when sent via WhatsApp?",
        answer:
          "Yes. WhatsApp Cloud API features end-to-end transport encryption. Additionally, Chatify lets diagnostic labs password-protect PDF reports (e.g., using DOB/PAN) so only the patient can open medical records.",
      },
      {
        question: "Can patients reschedule without calling our reception desk?",
        answer:
          "Yes. Reminders contain an interactive 'Reschedule' button that shows real-time doctor availability and updates your clinic calendar automatically.",
      },
      {
        question: "Can multiple clinic branches run on one account?",
        answer:
          "Yes. You can route patients to different branches, doctors, and departments using intelligent location pickers or automated branching bots.",
      },
    ],
  },

  "e-learning": {
    id: "e-learning",
    category: "By Industry",
    badge: "For Education & EdTech",
    name: "Education & EdTech",
    title: "Student Lead Intake, Webinar Reminders & Fee Payment Links",
    tagline:
      "Boost course enrollments by 3.5x, achieve 68% webinar show-up rates, and collect tuition fees with automated WhatsApp payment links.",
    description:
      "EdTech institutes and universities lose prospective students to slow email counseling. Chatify qualifies student interests automatically, delivers curriculum syllabi on demand, sends high-converting masterclass countdown alerts, and automates fee reminders.",
    themeColor: "text-amber-700",
    iconBg: "bg-amber-50 text-amber-700 border-amber-200",
    icon: (
      <svg className="w-5 h-5 fill-none stroke-current" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    ),
    kpis: [
      { label: "Webinar Attendance", value: "68%", subtext: "vs 22% email industry benchmark for live masterclasses" },
      { label: "Course Enrollment", value: "3.5x", subtext: "Higher admissions conversion with WhatsApp counselor chat" },
      { label: "Fee Overdue Delay", value: "-60%", subtext: "Faster fee payments via 1-tap automated WhatsApp links" },
    ],
    features: [
      {
        title: "Course Curriculum Syllabus Bot",
        desc: "Deliver full program brochures, eligibility criteria, and fee structures as interactive PDF files instantly upon inquiry.",
        tag: "Curriculum",
        icon: (
          <svg className="w-5 h-5 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2.5-2.5Z" />
          </svg>
        ),
      },
      {
        title: "Webinar & Masterclass Countdown Alerts",
        desc: "Send reminders 24h, 1h, and 10m before live sessions with 1-tap Zoom/YouTube join links, lifting attendance to 68%.",
        tag: "Webinars",
        icon: (
          <svg className="w-5 h-5 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <polygon points="23 7 16 12 23 17 23 7" />
            <rect width="14" height="12" x="1" y="6" rx="2" />
          </svg>
        ),
      },
      {
        title: "1-Tap Tuition Fee Payment Links",
        desc: "Send personalized tuition fee invoices with direct payment links (UPI, Cards, EMI) and generate receipts automatically.",
        tag: "Fee Collection",
        icon: (
          <svg className="w-5 h-5 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect width="20" height="14" x="2" y="5" rx="2" />
            <line x1="2" x2="22" y1="10" y2="10" />
          </svg>
        ),
      },
      {
        title: "Counselor Round-Robin Assignment",
        desc: "Connect students with academic advisors based on preferred program, study location, or scholarship eligibility.",
        tag: "Advisors",
        icon: (
          <svg className="w-5 h-5 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
          </svg>
        ),
      },
      {
        title: "Automated Exam & Assignment Alerts",
        desc: "Keep enrolled students informed about submission deadlines, hall ticket releases, and quiz grades via automated triggers.",
        tag: "Student Alerts",
        icon: (
          <svg className="w-5 h-5 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <polyline points="12 6 12 12 16 14" />
          </svg>
        ),
      },
      {
        title: "LMS & CRM Integration",
        desc: "Connect seamlessly with Moodle, Canvas, Blackboard, and student information systems via Webhooks and REST API.",
        tag: "LMS Connect",
        icon: (
          <svg className="w-5 h-5 text-amber-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
          </svg>
        ),
      },
    ],
    interactiveChat: {
      businessName: "NextGen Tech Institute",
      statusText: "Verified Business • Admissions Office",
      avatarInitials: "NT",
      initialMessages: [
        {
          sender: "business",
          text: "Hi Rohan! 👋 Thanks for inquiring about the Full-Stack AI Engineer Bootcamp. Cohort 12 starts next Monday. How can we help?",
          time: "05:15 PM",
          badge: "Admissions Desk",
        },
      ],
      options: [
        {
          id: "download-syllabus",
          chipLabel: "🎓 Download 2026 Syllabus PDF",
          userReplyText: "🎓 Download 2026 Syllabus PDF",
          botReplyText: "Here is the complete 24-week curriculum syllabus, project list, and hiring partner companies:",
          actionCard: {
            type: "pdf",
            title: "Full-Stack AI Engineering Syllabus (PDF)",
            subtext: "Includes capstone project guidelines",
          },
        },
        {
          id: "webinar-invite",
          chipLabel: "🎟️ Register for Free Masterclass",
          userReplyText: "🎟️ Register for Free Masterclass",
          botReplyText: "You are registered! Live Masterclass: 'Building Generative AI Apps' is this Thursday at 7:00 PM. We will send the Zoom link 15 minutes before start.",
          actionCard: {
            type: "link",
            title: "Add Masterclass to Calendar",
            subtext: "Hosted by Google Senior Staff Engineer",
          },
        },
        {
          id: "fee-scholarship",
          chipLabel: "💳 Scholarship & Fee Link",
          userReplyText: "💳 Scholarship & Fee Link",
          botReplyText: "You qualify for our 20% Early Bird Scholarship! Tuition is reduced from $1,200 to $960. You can also opt for zero-cost monthly installments:",
          actionCard: {
            type: "button",
            title: "View 3-Month EMI Installment Options",
            subtext: "No credit card required for approval",
          },
        },
      ],
    },
    templates: [
      {
        category: "UTILITY",
        title: "Live Webinar 15-Minute Countdown",
        readRate: "99.2% Read Rate",
        body: "Hi {{1}}, our Masterclass '{{2}}' begins in 15 minutes! Tap below to join the live Zoom session now.",
        variables: ["{{1}} = Student Name", "{{2}} = Masterclass Title"],
        buttons: ["🎥 Join Live Session", "📥 Download Notes"],
      },
      {
        category: "UTILITY",
        title: "Tuition Fee Due Reminder",
        readRate: "98.6% Read Rate",
        body: "Hello {{1}}, this is a friendly reminder that the tuition fee of {{2}} for {{3}} is due on {{4}}. Tap to pay securely.",
        variables: ["{{1}} = Student Name", "{{2}} = Amount", "{{3}} = Term", "{{4}} = Due Date"],
        buttons: ["💳 Pay Tuition Online", "💬 Talk to Accounts"],
      },
      {
        category: "MARKETING",
        title: "Scholarship Admission Deadline Alert",
        readRate: "97.9% Read Rate",
        body: "Congratulations {{1}}! You have been shortlisted for a {{2}} scholarship for {{3}}. Seats lock in 48 hours.",
        variables: ["{{1}} = Student Name", "{{2}} = Scholarship %", "{{3}} = Course Name"],
        buttons: ["🎓 Claim Scholarship", "📞 Talk to Counselor"],
      },
    ],
    comparison: [
      { metric: "Webinar Show-Up Rate", chatify: "68%", legacyEmail: "22%", legacySms: "38%" },
      { metric: "Admissions Conversion", chatify: "3.5x higher", legacyEmail: "Baseline", legacySms: "1.4x" },
      { metric: "Fee Overdue Cycle", chatify: "3 days avg", legacyEmail: "18 days avg", legacySms: "11 days avg" },
      { metric: "Student Satisfaction", chatify: "96% positive", legacyEmail: "52% positive", legacySms: "60% positive" },
    ],
    faqs: [
      {
        question: "Can we integrate WhatsApp notifications with our LMS (Canvas, Moodle)?",
        answer:
          "Yes. Chatify provides REST APIs and pre-built webhooks that trigger WhatsApp updates whenever a student submits an assignment, a grade is published, or live class links are posted.",
      },
      {
        question: "How do tuition fee payment links work?",
        answer:
          "Chatify connects with Stripe, Razorpay, and payment gateways to generate personalized 1-tap checkout links that update your student records immediately once payment clears.",
      },
      {
        question: "Can academic counselors manage conversations on their phones?",
        answer:
          "Yes. Counselors can access the Chatify responsive dashboard on any browser or mobile device, maintaining conversation history while keeping your primary WhatsApp number centralized.",
      },
    ],
  },

  "marketing-agency": {
    id: "marketing-agency",
    category: "By Industry",
    badge: "For Marketing Agencies",
    name: "Marketing Agency",
    title: "Multi-Client Workspace Engine Built for Marketing Agencies",
    tagline:
      "Manage all your clients' WhatsApp marketing, automations, and broadcast campaigns from an unified agency cockpit.",
    description:
      "Agencies need multi-account isolation, reliable throughput without number bans, and white-label client reporting. Chatify provides enterprise agency infrastructure to scale dozens of client accounts seamlessly with 0% platform markup.",
    themeColor: "text-rose-700",
    iconBg: "bg-rose-50 text-rose-700 border-rose-200",
    icon: (
      <svg className="w-5 h-5 fill-none stroke-current" viewBox="0 0 24 24" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect width="20" height="14" x="2" y="7" rx="2" />
        <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
      </svg>
    ),
    kpis: [
      { label: "Accounts Managed", value: "100+", subtext: "Isolated client sub-workspaces under one agency master" },
      { label: "Number Ban Risk", value: "0%", subtext: "Official Meta Tier-4 throughput & number health score" },
      { label: "Average Client ROAS", value: "4.8x", subtext: "Verified revenue return on WhatsApp ad campaigns" },
    ],
    features: [
      {
        title: "Multi-Workspace Isolation",
        desc: "Each client gets a dedicated sub-account, isolated contact list, and independent API credentials with zero data mixing.",
        tag: "Workspaces",
        icon: (
          <svg className="w-5 h-5 text-rose-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect width="8" height="8" x="3" y="3" rx="2" />
            <rect width="8" height="8" x="13" y="3" rx="2" />
            <rect width="8" height="8" x="3" y="13" rx="2" />
            <rect width="8" height="8" x="13" y="13" rx="2" />
          </svg>
        ),
      },
      {
        title: "High-Volume Scheduled Broadcasts",
        desc: "Queue multi-million message campaigns across clients with automated rate limiting and quality checks.",
        tag: "Queue Engine",
        icon: (
          <svg className="w-5 h-5 text-rose-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="m13 2-2 10h5L11 22l2-10H8l5-10z" />
          </svg>
        ),
      },
      {
        title: "Role-Based Team & Client Permissions",
        desc: "Grant copywriters, campaign managers, and client stakeholders granular access levels per workspace.",
        tag: "Team Roles",
        icon: (
          <svg className="w-5 h-5 text-rose-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
          </svg>
        ),
      },
      {
        title: "White-Label Client ROI Reports",
        desc: "Export customized client performance reports showing delivery rates, CTRs, and attributed sales volume.",
        tag: "Reporting",
        icon: (
          <svg className="w-5 h-5 text-rose-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 3v18h18" />
            <path d="m19 9-5 5-4-4-3 3" />
          </svg>
        ),
      },
      {
        title: "0% Meta API Pass-Through Pricing",
        desc: "Pass official Meta rates straight to your clients or package WhatsApp management into your monthly retainer.",
        tag: "Agency Margins",
        icon: (
          <svg className="w-5 h-5 text-rose-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="10" />
            <path d="m15 9-6 6" />
          </svg>
        ),
      },
      {
        title: "Meta Verified Green Tick Assistance",
        desc: "Fast-track WhatsApp Official Business Account (Green Tick) verification for your agency clients.",
        tag: "Green Tick",
        icon: (
          <svg className="w-5 h-5 text-rose-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10" />
          </svg>
        ),
      },
    ],
    interactiveChat: {
      businessName: "Velocity Media Agency",
      statusText: "Agency Master Dashboard • Verified",
      avatarInitials: "VM",
      initialMessages: [
        {
          sender: "business",
          text: "Agency Alert: Broadcast 'Client-B Summer Flash Drop' dispatched to 85,000 opted-in contacts.",
          time: "12:00 PM",
          badge: "Campaign: Client-B Summer",
        },
      ],
      options: [
        {
          id: "view-metrics",
          chipLabel: "📊 Real-Time Campaign ROI",
          userReplyText: "📊 Real-Time Campaign ROI",
          botReplyText: "📊 Metrics: 98.6% Delivered (83,810) • 42.1% Read (35,780) • 16.4% Click-Throughs (13,940). Attributed Revenue: $38,400 recorded in the first 2 hours!",
          actionCard: {
            type: "link",
            title: "Open Live Revenue Analytics",
            subtext: "Track conversion heatmaps per city",
          },
        },
        {
          id: "export-report",
          chipLabel: "📈 Export White-Label PDF",
          userReplyText: "📈 Export White-Label PDF",
          botReplyText: "Generated white-label PDF with your agency logo and client KPI summary:",
          actionCard: {
            type: "pdf",
            title: "Client-B Campaign Report (PDF)",
            subtext: "Ready for monthly client presentation",
          },
        },
        {
          id: "manage-workspaces",
          chipLabel: "⚙️ Switch Sub-Workspace",
          userReplyText: "⚙️ Switch Sub-Workspace",
          botReplyText: "You have 14 active client accounts connected. Which workspace would you like to inspect?",
          actionCard: {
            type: "button",
            title: "Switch to Client-C (D2C Apparel)",
            subtext: "3 automated cart flows active",
          },
        },
      ],
    },
    templates: [
      {
        category: "UTILITY",
        title: "Client Campaign Dispatch Summary",
        readRate: "99.1% Read Rate",
        body: "Hello {{1}}, campaign '{{2}}' has been deployed to {{3}} contacts. Average delivery rate is {{4}}.",
        variables: ["{{1}} = Client Name", "{{2}} = Campaign Name", "{{3}} = Contact Count", "{{4}} = Delivery %"],
        buttons: ["📊 View Analytics", "📥 Export PDF"],
      },
      {
        category: "MARKETING",
        title: "Seasonal Brand Promotional Broadcast",
        readRate: "98.4% Read Rate",
        body: "Hi {{1}}, {{2}} is celebrating with {{3}}% OFF all weekend long! Tap to explore the limited collection.",
        variables: ["{{1}} = Customer Name", "{{2}} = Brand Name", "{{3}} = Discount %"],
        buttons: ["🛍️ Shop Now", "💬 Talk to Stylist"],
      },
      {
        category: "UTILITY",
        title: "Automated Template Approval Notice",
        readRate: "99.5% Read Rate",
        body: "Notice: Meta has approved {{1}} new message templates for account {{2}}. You can now schedule live broadcasts.",
        variables: ["{{1}} = Template Count", "{{2}} = Client Name"],
        buttons: ["🚀 Launch Broadcast"],
      },
    ],
    comparison: [
      { metric: "Account Isolation", chatify: "100% Dedicated Sub-Accounts", legacyEmail: "Shared pool / Risk mixing", legacySms: "Aggregator portal" },
      { metric: "SaaS Markup", chatify: "0% markup (Direct Meta)", legacyEmail: "High volume markups", legacySms: "Aggregator fees" },
      { metric: "Number Ban Protection", chatify: "Meta Cloud API Health Monitor", legacyEmail: "Domain blacklisting", legacySms: "Sender ID bans" },
      { metric: "White-Label Reports", chatify: "1-Click PDF exports", legacyEmail: "Manual spreadsheet builds", legacySms: "Basic CSV logs" },
    ],
    faqs: [
      {
        question: "How do sub-accounts work for marketing agencies?",
        answer:
          "Each agency client gets their own completely isolated sub-workspace with dedicated phone numbers, contact lists, templates, and permissions. You manage everything from a single master agency dashboard.",
      },
      {
        question: "Can agencies resell Chatify or charge their own pricing?",
        answer:
          "Yes! Chatify offers 0% Meta API markup. You can charge clients your standard management fee, or bundle WhatsApp campaigns into your creative retainer.",
      },
      {
        question: "Can we get the WhatsApp Green Tick for our clients?",
        answer:
          "Yes. Chatify guides agencies through the Meta Green Tick verification submission process to ensure your clients earn official business verification.",
      },
    ],
  },
};

const ALL_SOLUTION_KEYS: Exclude<SolutionId, "all">[] = [
  "marketing",
  "sales",
  "support",
  "e-commerce",
  "healthcare",
  "e-learning",
  "marketing-agency",
];

export interface SolutionsViewProps {
  initialTab?: string;
}

export function SolutionsView({ initialTab }: SolutionsViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isDemoModalOpen, setIsDemoModalOpen] = useState(false);

  // Normalize active tab from query param or prop
  const currentTabParam = (searchParams?.get("tab") || initialTab || "all").toLowerCase();
  const validTab: SolutionId = (ALL_SOLUTION_KEYS as string[]).includes(currentTabParam)
    ? (currentTabParam as SolutionId)
    : "all";

  const [activeTab, setActiveTab] = useState<SolutionId>(validTab);
  const [activeTeamTab, setActiveTeamTab] = useState<"marketing" | "sales" | "support">("marketing");

  // Phone Simulator state per solution
  const [activeChipId, setActiveChipId] = useState<string | null>(null);
  const [simulatedChatHistory, setSimulatedChatHistory] = useState<
    { sender: "business" | "customer"; text: string; time: string; badge?: string }[]
  >([]);

  // Selected Template Tab inside single solution view
  const [activeTemplateIdx, setActiveTemplateIdx] = useState(0);

  // Sync state if URL changes
  useEffect(() => {
    if (currentTabParam && (ALL_SOLUTION_KEYS as string[]).includes(currentTabParam)) {
      setActiveTab(currentTabParam as SolutionId);
    } else if (currentTabParam === "all") {
      setActiveTab("all");
    }
  }, [currentTabParam]);

  // Handle hash fallback
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash) {
      const hash = window.location.hash.replace("#", "").toLowerCase();
      if ((ALL_SOLUTION_KEYS as string[]).includes(hash)) {
        setActiveTab(hash as SolutionId);
      }
    }
  }, []);

  // Reset simulator whenever activeTab changes
  useEffect(() => {
    setActiveChipId(null);
    setActiveTemplateIdx(0);
    if (activeTab !== "all") {
      const sol = SOLUTIONS_DATA[activeTab];
      if (sol) {
        setSimulatedChatHistory(sol.interactiveChat.initialMessages);
      }
    }
  }, [activeTab]);

  const selectTab = (id: SolutionId) => {
    setActiveTab(id);
    const newUrl = id === "all" ? "/solutions" : `/solutions?tab=${id}`;
    router.replace(newUrl, { scroll: false });
  };

  const selectedSolution = activeTab !== "all" ? SOLUTIONS_DATA[activeTab] : null;

  // Handle Interactive Phone Simulator Click
  const handleChipClick = (opt: ChatSimulationOption) => {
    if (!selectedSolution) return;
    setActiveChipId(opt.id);

    const now = new Date();
    const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

    // Append user message then bot response
    const updated = [
      ...selectedSolution.interactiveChat.initialMessages,
      {
        sender: "customer" as const,
        text: opt.userReplyText,
        time: timeStr,
      },
      {
        sender: "business" as const,
        text: opt.botReplyText,
        time: timeStr,
      },
    ];

    if (opt.botFollowUpText) {
      updated.push({
        sender: "business" as const,
        text: opt.botFollowUpText,
        time: timeStr,
      });
    }

    setSimulatedChatHistory(updated);
  };

  const resetSimulator = () => {
    if (!selectedSolution) return;
    setActiveChipId(null);
    setSimulatedChatHistory(selectedSolution.interactiveChat.initialMessages);
  };

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* ============================================================ */}
      {/* 1. TOP HERO SECTION (WATI-INSPIRED ARCHITECTURE)             */}
      {/* ============================================================ */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-8 sm:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Column: Copy & Actions */}
          <div className="lg:col-span-7 space-y-6 text-left">
            {/* Pill Badge */}
            <div className="inline-flex items-center px-4 py-1.5 rounded-full bg-[#fce7f3] text-slate-900 text-xs sm:text-sm font-bold tracking-tight">
              {selectedSolution ? `Chatify for ${selectedSolution.name}` : "Chatify for Marketing"}
            </div>

            {/* Headline with decorative rays */}
            <div className="relative">
              <div className="absolute -left-7 sm:-left-9 top-1.5 text-[#00e676] hidden sm:block">
                <svg
                  className="w-6 h-6 sm:w-7 sm:h-7"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                >
                  <line x1="2" y1="12" x2="8" y2="12" />
                  <line x1="4" y1="5" x2="9" y2="9" />
                  <line x1="4" y1="19" x2="9" y2="15" />
                </svg>
              </div>
              <h1 className="text-3xl sm:text-5xl lg:text-[50px] xl:text-[54px] font-black tracking-tight text-slate-950 leading-[1.12]">
                {selectedSolution
                  ? `Turn Conversations into Revenue with WhatsApp ${selectedSolution.name}`
                  : "Turn Conversations into Revenue with WhatsApp Marketing"}
              </h1>
            </div>

            {/* Subtitle */}
            <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
              {selectedSolution
                ? selectedSolution.tagline
                : "Capture leads, automate engagement, and drive loyalty. Chatify makes WhatsApp Marketing work smarter for your business."}
            </p>

            {/* Signature Wati-style CTA Buttons */}
            <div className="flex flex-wrap items-center gap-3.5 pt-2">
              <Link
                href="/register"
                className="inline-flex items-center justify-center px-6 sm:px-7 py-3 rounded-xl border-2 border-slate-950 bg-[#00e676] text-slate-950 font-bold text-sm sm:text-base hover:bg-[#00c853] transition-all hover:scale-105 active:scale-[0.98] cursor-pointer shadow-xs"
              >
                Free 7 Day Trial
              </Link>
              <button
                type="button"
                onClick={() => setIsDemoModalOpen(true)}
                className="inline-flex items-center justify-center px-6 sm:px-7 py-3 rounded-xl border-2 border-slate-950 bg-white text-slate-950 font-bold text-sm sm:text-base hover:bg-slate-50 transition-all hover:scale-105 active:scale-[0.98] cursor-pointer shadow-xs"
              >
                Book Demo
              </button>
            </div>
          </div>

          {/* Right Column: Visual Graphic */}
          <div className="lg:col-span-5 flex items-center justify-center lg:justify-end">
            <img
              src="/wati-hero-graphic.png"
              alt="WhatsApp Marketing Automation and ROI Dashboard"
              className="w-full max-w-[440px] sm:max-w-[480px] lg:max-w-[520px] h-auto object-contain select-none"
            />
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. DEDICATED SPOTLIGHT VIEW (WHEN SINGLE TAB IS SELECTED)    */}
      {/* ============================================================ */}
      {selectedSolution ? (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 sm:space-y-16 animate-in fade-in duration-200">
          {/* Breadcrumb / Back Navigation */}
          <div className="flex items-center justify-between text-left">
            <button
              type="button"
              onClick={() => selectTab("all")}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-[#075e54] transition-colors cursor-pointer group"
            >
              <span className="group-hover:-translate-x-1 transition-transform">←</span>
              <span>All Solutions</span>
              <span className="text-slate-300">/</span>
              <span className="text-slate-900">{selectedSolution.category}</span>
              <span className="text-slate-300">/</span>
              <span className="text-[#075e54] font-extrabold">{selectedSolution.name}</span>
            </button>
          </div>

          {/* Hero Bento Spotlight Card */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-10 lg:p-12 shadow-sm space-y-8">
            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 border-b border-slate-100 pb-8">
              <div className="space-y-3 max-w-3xl text-left">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-10 h-10 rounded-2xl ${selectedSolution.iconBg} border flex items-center justify-center shadow-2xs shrink-0`}
                  >
                    {selectedSolution.icon}
                  </div>
                  <span className="text-xs font-bold tracking-wider text-[#075e54] uppercase bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                    {selectedSolution.badge}
                  </span>
                  <span className="text-xs font-semibold text-slate-400">
                    • {selectedSolution.category}
                  </span>
                </div>

                <h1 className="text-2xl sm:text-4xl lg:text-[40px] font-black tracking-tight text-slate-900 leading-tight">
                  {selectedSolution.title}
                </h1>
                <p className="text-base sm:text-lg text-slate-600 leading-relaxed font-medium">
                  {selectedSolution.tagline}
                </p>
                <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                  {selectedSolution.description}
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 shrink-0 w-full lg:w-auto">
                <Link
                  href="/register"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#075e54] text-white font-bold text-sm shadow-md hover:bg-[#064e46] transition-all hover:scale-105 active:scale-[0.98] cursor-pointer"
                >
                  <span>Start Free Trial</span>
                  <span>➔</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setIsDemoModalOpen(true)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-white text-slate-800 font-bold text-sm border border-slate-200 shadow-2xs hover:bg-slate-50 transition-all hover:scale-105 active:scale-[0.98] cursor-pointer"
                >
                  <span>Book Demo</span>
                </button>
              </div>
            </div>

            {/* Measurable KPI Metrics Strip */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {selectedSolution.kpis.map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-2xl bg-slate-50 border border-slate-200/80 p-5 text-left space-y-1"
                >
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-wider block">
                    {kpi.label}
                  </span>
                  <div className="text-3xl sm:text-4xl font-black text-[#075e54]">
                    {kpi.value}
                  </div>
                  <p className="text-xs text-slate-500 font-medium mt-1">
                    {kpi.subtext}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* ============================================================ */}
          {/* INTERACTIVE WHATSAPP SIMULATOR + CAPABILITIES GRID           */}
          {/* ============================================================ */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left 7 Cols: Core Capabilities Bento */}
            <div className="lg:col-span-7 space-y-6 text-left">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  Engineered Capabilities
                </span>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-2">
                  Built specifically for {selectedSolution.name}
                </h2>
                <p className="text-sm text-slate-500 mt-1">
                  Everything your organization needs to automate, scale, and deliver measurable business outcomes.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {selectedSolution.features.map((feat) => (
                  <div
                    key={feat.title}
                    className="p-5 rounded-2xl bg-white border border-slate-200/90 shadow-2xs hover:shadow-xs transition-shadow space-y-2.5 text-left"
                  >
                    <div className="flex items-center justify-between">
                      <div className="w-10 h-10 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-center">
                        {feat.icon}
                      </div>
                      <span className="text-[10px] font-bold text-slate-500 bg-slate-100 px-2 py-0.5 rounded-md uppercase tracking-wider">
                        {feat.tag}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug">
                      {feat.title}
                    </h3>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {feat.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Right 5 Cols: Interactive Live WhatsApp Phone Simulator */}
            <div className="lg:col-span-5 space-y-4">
              <div className="text-left flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    Live Demo Experience
                  </span>
                  <h3 className="text-base font-bold text-slate-900 mt-1">
                    Test the WhatsApp Flow Live
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={resetSimulator}
                  className="text-xs font-semibold text-slate-500 hover:text-[#075e54] underline cursor-pointer"
                >
                  ↻ Reset Demo
                </button>
              </div>

              {/* Realistic Smartphone Shell */}
              <div className="rounded-[2.5rem] bg-slate-950 p-3 sm:p-4 shadow-2xl border-4 border-slate-800 text-left">
                {/* Dynamic Island Notch */}
                <div className="w-24 h-4 bg-slate-900 rounded-full mx-auto mb-2 flex items-center justify-center gap-1.5">
                  <div className="w-1.5 h-1.5 rounded-full bg-slate-800" />
                  <div className="w-6 h-1 bg-slate-700 rounded-full" />
                </div>

                {/* Inner Screen */}
                <div className="rounded-[2rem] bg-[#efeae2] overflow-hidden border border-slate-200 flex flex-col min-h-[460px] max-h-[520px]">
                  {/* WhatsApp Chat Header */}
                  <div className="bg-[#075e54] text-white p-3 flex items-center justify-between shadow-xs shrink-0">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-full bg-white text-[#075e54] flex items-center justify-center font-black text-xs shadow-2xs">
                        {selectedSolution.interactiveChat.avatarInitials}
                      </div>
                      <div>
                        <div className="flex items-center gap-1 text-xs font-bold leading-tight">
                          <span>{selectedSolution.interactiveChat.businessName}</span>
                          <span className="text-[11px] text-emerald-300">✓</span>
                        </div>
                        <span className="text-[9px] text-emerald-100 block">
                          {selectedSolution.interactiveChat.statusText}
                        </span>
                      </div>
                    </div>
                    <div className="text-white text-xs opacity-80">•••</div>
                  </div>

                  {/* Chat Message Stream */}
                  <div className="p-3 space-y-2.5 flex-1 overflow-y-auto text-[11px] leading-snug">
                    <div className="text-center my-1">
                      <span className="px-2 py-0.5 rounded-md bg-white/70 text-slate-500 text-[9px] uppercase font-bold shadow-2xs">
                        TODAY • OFFICIAL CLOUD API
                      </span>
                    </div>

                    {simulatedChatHistory.map((msg, idx) => (
                      <div
                        key={idx}
                        className={`flex ${
                          msg.sender === "customer" ? "justify-end" : "justify-start"
                        } animate-in fade-in duration-150`}
                      >
                        <div
                          className={`max-w-[85%] rounded-xl p-2.5 shadow-2xs text-slate-900 space-y-1 ${
                            msg.sender === "customer"
                              ? "bg-[#dcf8c6] rounded-tr-none border border-emerald-300/60"
                              : "bg-white rounded-tl-none border border-slate-200/80"
                          }`}
                        >
                          {msg.badge && (
                            <span className="text-[9px] font-bold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded-sm block w-fit">
                              {msg.badge}
                            </span>
                          )}
                          <p>{msg.text}</p>
                          <span className="text-[8px] text-slate-400 float-right mt-0.5">
                            {msg.time} {msg.sender === "customer" && "✓✓"}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Interactive Quick Action Buttons Drawer */}
                  <div className="bg-white/95 border-t border-slate-200 p-2.5 space-y-1.5 shrink-0">
                    <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block px-1">
                      Tap a button to test automated response:
                    </span>
                    <div className="flex flex-col gap-1">
                      {selectedSolution.interactiveChat.options.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => handleChipClick(opt)}
                          className={`w-full py-1.5 px-2.5 rounded-lg text-left text-[11px] font-bold transition-all border flex items-center justify-between cursor-pointer ${
                            activeChipId === opt.id
                              ? "bg-[#075e54] text-white border-[#075e54] shadow-xs"
                              : "bg-slate-50 text-slate-800 border-slate-200 hover:bg-emerald-50 hover:border-emerald-300"
                          }`}
                        >
                          <span>{opt.chipLabel}</span>
                          <span className="text-[10px]">➔</span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* PRODUCTION-READY META MESSAGE TEMPLATES SHOWCASE             */}
          {/* ============================================================ */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-10 shadow-xs space-y-8 text-left">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-100 pb-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  Pre-Approved Templates
                </span>
                <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                  Ready-to-Use Meta Message Templates
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                  Pre-tested message templates approved by Meta for high delivery and read rates.
                </p>
              </div>

              {/* Template Switcher Tabs */}
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl">
                {selectedSolution.templates.map((tmpl, idx) => (
                  <button
                    key={tmpl.title}
                    type="button"
                    onClick={() => setActiveTemplateIdx(idx)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                      activeTemplateIdx === idx
                        ? "bg-white text-slate-900 shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Template {idx + 1}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Template Showcase Card */}
            {selectedSolution.templates[activeTemplateIdx] && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center bg-slate-50 rounded-2xl p-6 border border-slate-200/80">
                {/* Left 7 Cols: Template Specs */}
                <div className="lg:col-span-7 space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-purple-100 text-purple-800 uppercase tracking-wider">
                      {selectedSolution.templates[activeTemplateIdx].category}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                      ✓ {selectedSolution.templates[activeTemplateIdx].readRate}
                    </span>
                  </div>

                  <h4 className="text-lg font-bold text-slate-900">
                    {selectedSolution.templates[activeTemplateIdx].title}
                  </h4>

                  <div className="p-4 rounded-xl bg-white border border-slate-200/90 shadow-2xs font-mono text-xs leading-relaxed text-slate-800">
                    {selectedSolution.templates[activeTemplateIdx].body}
                  </div>

                  <div className="space-y-1.5">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Dynamic Variables:
                    </span>
                    <div className="flex flex-wrap gap-2">
                      {selectedSolution.templates[activeTemplateIdx].variables.map((v) => (
                        <span
                          key={v}
                          className="px-2 py-0.5 rounded-md bg-slate-200/80 text-slate-700 text-xs font-mono"
                        >
                          {v}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: WhatsApp Interactive Preview */}
                <div className="lg:col-span-5">
                  <div className="rounded-2xl bg-white border border-slate-300 p-4 shadow-sm space-y-3">
                    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                      <div className="flex items-center gap-1.5">
                        <div className="w-5 h-5 rounded-full bg-[#075e54] text-white flex items-center justify-center text-[10px] font-bold">
                          W
                        </div>
                        <span className="text-xs font-bold text-slate-900">
                          {selectedSolution.name} Official Template
                        </span>
                      </div>
                      <span className="text-[10px] text-slate-400">Preview</span>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed">
                      {selectedSolution.templates[activeTemplateIdx].body}
                    </p>

                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      {selectedSolution.templates[activeTemplateIdx].buttons.map((btn) => (
                        <div
                          key={btn}
                          className="w-full py-2 px-3 rounded-lg bg-slate-50 text-[#075e54] text-xs font-bold text-center border border-slate-200 shadow-2xs"
                        >
                          {btn}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* ============================================================ */}
          {/* HOW IT WORKS: 3-STEP IMPLEMENTATION BLUEPRINT                */}
          {/* ============================================================ */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-10 shadow-xs space-y-8 text-left">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                Fast Deployment
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                Deploy in 3 Simple Steps
              </h3>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                Go live with official Meta Cloud API infrastructure without writing a single line of backend code.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="w-9 h-9 rounded-xl bg-[#075e54] text-white flex items-center justify-center font-black text-sm shadow-xs">
                  1
                </div>
                <h4 className="text-base font-bold text-slate-900">
                  Connect WhatsApp Number
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Use Meta Embedded Signup to link your existing business phone number or provision a new dedicated line in under 3 minutes.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="w-9 h-9 rounded-xl bg-[#075e54] text-white flex items-center justify-center font-black text-sm shadow-xs">
                  2
                </div>
                <h4 className="text-base font-bold text-slate-900">
                  Activate Pre-Built Flows
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Choose ready-to-deploy templates and visual bot flows tailored specifically for {selectedSolution.name}. Sync your CRM with 1 click.
                </p>
              </div>

              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-3">
                <div className="w-9 h-9 rounded-xl bg-[#075e54] text-white flex items-center justify-center font-black text-sm shadow-xs">
                  3
                </div>
                <h4 className="text-base font-bold text-slate-900">
                  Engage, Convert & Scale
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Dispatch targeted broadcasts, manage live chats across unlimited team members, and track real revenue attribution at 0% markup.
                </p>
              </div>
            </div>
          </div>

          {/* ============================================================ */}
          {/* SOLUTION-SPECIFIC FAQ ACCORDION                              */}
          {/* ============================================================ */}
          <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-10 shadow-xs space-y-6 text-left">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                Got Questions?
              </span>
              <h3 className="text-xl sm:text-2xl font-black text-slate-900 mt-2">
                Frequently Asked Questions about {selectedSolution.name}
              </h3>
            </div>

            <div className="space-y-4">
              {selectedSolution.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl border border-slate-200/80 p-5 bg-slate-50/60 space-y-2"
                >
                  <h4 className="text-sm font-bold text-slate-900">
                    {faq.question}
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* ============================================================ */}
          {/* BOTTOM HIGH-CONVERTING CTA BANNER                            */}
          {/* ============================================================ */}
          <div className="rounded-3xl bg-[#072420] text-white p-8 sm:p-12 text-center max-w-5xl mx-auto space-y-5 shadow-xl">
            <span className="text-xs font-bold text-emerald-300 uppercase tracking-wider bg-emerald-950 px-3.5 py-1 rounded-full border border-emerald-800">
              Ready to deploy {selectedSolution.name}?
            </span>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Scale Your {selectedSolution.name} with Official WhatsApp Cloud API
            </h2>
            <p className="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
              Join leading organizations driving 3.2x higher engagement and automated conversions. Start free with 0% platform markup and live onboarding assistance.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href="/register"
                className="px-8 py-3.5 rounded-full text-sm font-bold bg-[#25d366] text-slate-950 hover:bg-[#20bd5a] transition-all shadow-md active:scale-[0.98]"
              >
                Start Free 14-Day Trial
              </Link>
              <button
                type="button"
                onClick={() => setIsDemoModalOpen(true)}
                className="px-7 py-3.5 rounded-full text-sm font-semibold bg-white/10 text-white hover:bg-white/20 transition-all border border-white/20 active:scale-[0.98] cursor-pointer"
              >
                Schedule Live Product Tour
              </button>
            </div>
            <p className="text-[11px] text-slate-400 font-medium">
              No credit card required • Official Meta Cloud API • 24/7 dedicated support
            </p>
          </div>
        </section>
      ) : (
        /* ============================================================ */
        /* 4. "ALL SOLUTIONS" COMPREHENSIVE DIRECTORY                   */
        /* ============================================================ */
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-20 animate-in fade-in duration-200">
          {/* ========================================================== */}
          {/* CATEGORY 1: BY DEPARTMENT (INTERACTIVE ENTERPRISE WORKFLOW)*/}
          {/* ========================================================== */}
          <div className="space-y-8 text-left">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-200/80 pb-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                  Department Suites
                </span>
                <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 mt-2">
                  Empower Every Department on WhatsApp
                </h2>
                <p className="text-sm sm:text-base text-slate-600 mt-1 max-w-2xl">
                  Purpose-built conversational workflows engineered for modern marketing, sales, and customer care operations.
                </p>
              </div>

              {/* Department Selector Tabs */}
              <div className="flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl border border-slate-200/80 shrink-0">
                {(["marketing", "sales", "support"] as const).map((teamKey) => {
                  const sol = SOLUTIONS_DATA[teamKey];
                  const isActive = activeTeamTab === teamKey;
                  return (
                    <button
                      key={teamKey}
                      type="button"
                      onClick={() => setActiveTeamTab(teamKey)}
                      className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex items-center gap-2 ${
                        isActive
                          ? "bg-[#075e54] text-white shadow-xs"
                          : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
                      }`}
                    >
                      <span>
                        {teamKey === "marketing" && "📣"}
                        {teamKey === "sales" && "🎯"}
                        {teamKey === "support" && "🎧"}
                      </span>
                      <span>{sol.name}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Department Workflow Showcase Card */}
            {(() => {
              const activeSol = SOLUTIONS_DATA[activeTeamTab];
              return (
                <div className="rounded-3xl border border-slate-200/90 bg-white p-6 sm:p-10 lg:p-12 shadow-sm">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
                    {/* Left 7 Columns: Department Information & KPIs */}
                    <div className="lg:col-span-7 space-y-6">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={`w-10 h-10 rounded-2xl ${activeSol.iconBg} border flex items-center justify-center shadow-2xs shrink-0`}
                        >
                          {activeSol.icon}
                        </div>
                        <span className="text-xs font-bold tracking-wider text-[#075e54] uppercase bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                          {activeSol.badge}
                        </span>
                        <span className="text-xs font-semibold text-slate-400">
                          • Official Meta Cloud API
                        </span>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-2xl sm:text-3xl font-black text-slate-900 leading-tight">
                          {activeSol.title}
                        </h3>
                        <p className="text-sm sm:text-base text-slate-600 leading-relaxed font-medium">
                          {activeSol.tagline}
                        </p>
                        <p className="text-xs sm:text-sm text-slate-500 leading-relaxed">
                          {activeSol.description}
                        </p>
                      </div>

                      {/* Measurable Impact KPIs */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                        {activeSol.kpis.map((kpi) => (
                          <div
                            key={kpi.label}
                            className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 text-left space-y-0.5"
                          >
                            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                              {kpi.label}
                            </span>
                            <div className="text-2xl font-black text-[#075e54]">
                              {kpi.value}
                            </div>
                            <p className="text-[10px] text-slate-500 font-medium">
                              {kpi.subtext}
                            </p>
                          </div>
                        ))}
                      </div>

                      {/* 4 Core Workflow Capabilities */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        {activeSol.features.slice(0, 4).map((f) => (
                          <div
                            key={f.title}
                            className="flex items-start gap-2.5 p-3 rounded-xl bg-white border border-slate-100 shadow-2xs"
                          >
                            <div className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                              ✓
                            </div>
                            <div>
                              <div className="text-xs font-bold text-slate-900 leading-tight">
                                {f.title}
                              </div>
                              <p className="text-[11px] text-slate-500 leading-snug mt-0.5 line-clamp-2">
                                {f.desc}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Department Actions */}
                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() => selectTab(activeTeamTab)}
                          className="px-6 py-3 rounded-xl font-bold text-xs sm:text-sm bg-[#075e54] text-white hover:bg-[#064e46] transition-all hover:scale-105 active:scale-[0.98] shadow-sm cursor-pointer flex items-center gap-2"
                        >
                          <span>Explore {activeSol.name} Blueprint</span>
                          <span>➔</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsDemoModalOpen(true)}
                          className="px-5 py-3 rounded-xl font-bold text-xs sm:text-sm bg-white text-slate-800 border border-slate-200 hover:bg-slate-50 transition-all cursor-pointer"
                        >
                          Book Live Demo
                        </button>
                      </div>
                    </div>

                    {/* Right 5 Columns: Realistic Software Interface Mockup */}
                    <div className="lg:col-span-5">
                      <div className="rounded-2xl border-2 border-slate-800 bg-slate-950 p-3.5 sm:p-4 text-white shadow-2xl space-y-3">
                        {/* Mockup Title Bar */}
                        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                          <div className="flex items-center gap-2">
                            <div className="flex gap-1.5">
                              <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
                              <div className="w-2.5 h-2.5 rounded-full bg-yellow-500/80" />
                              <div className="w-2.5 h-2.5 rounded-full bg-green-500/80" />
                            </div>
                            <span className="text-[11px] font-mono text-slate-400 pl-1">
                              {activeTeamTab === "marketing" && "campaign-dispatch-engine.ts"}
                              {activeTeamTab === "sales" && "inbound-ad-lead-intake.ts"}
                              {activeTeamTab === "support" && "multi-agent-live-inbox.ts"}
                            </span>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-emerald-950 text-emerald-400 border border-emerald-800">
                            LIVE SYNC
                          </span>
                        </div>

                        {/* Department-Specific Content Screen */}
                        {activeTeamTab === "marketing" && (
                          <div className="space-y-3 font-sans text-xs">
                            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] text-slate-400">Audience Segment</span>
                                <span className="font-bold text-emerald-400">VIP Buyers (14,850)</span>
                              </div>
                              <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                                <div className="bg-[#25d366] h-full w-[98.4%]" />
                              </div>
                              <div className="flex justify-between text-[10px] text-slate-400">
                                <span>98.4% Delivered (14,612)</span>
                                <span>42.1% Read Rate</span>
                              </div>
                            </div>

                            {/* WhatsApp Message Bubble Simulation */}
                            <div className="p-3 rounded-xl bg-[#0b141a] border border-slate-800 space-y-2">
                              <div className="p-2.5 rounded-lg bg-[#202c33] text-slate-200 text-[11px] space-y-1.5">
                                <div className="h-16 rounded bg-slate-800 flex items-center justify-center font-bold text-slate-400 text-xs">
                                  🎁 VIP Summer Flash Sale • 30% OFF
                                </div>
                                <p>Hi Sarah! Your VIP Flash Sale coupon code is activated. Tap below to shop:</p>
                                <div className="space-y-1 pt-1">
                                  <div className="w-full py-1 rounded bg-[#2a3942] text-center text-[10px] text-emerald-300 font-bold">
                                    ⚡ Apply Code: FLASH30
                                  </div>
                                  <div className="w-full py-1 rounded bg-[#2a3942] text-center text-[10px] text-emerald-300 font-bold">
                                    🛍️ View VIP Catalog
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center justify-between text-[10px] text-emerald-400 font-mono">
                                <span>Attributed Revenue:</span>
                                <span className="font-bold text-white">+$7,840.00</span>
                              </div>
                            </div>
                          </div>
                        )}

                        {activeTeamTab === "sales" && (
                          <div className="space-y-3 font-sans text-xs">
                            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] text-slate-400">Meta Referral Ad</span>
                                <span className="font-bold text-blue-400">Instagram Stories #AD-90</span>
                              </div>
                              <div className="flex items-center gap-2 pt-1 text-[11px]">
                                <div className="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center font-bold">
                                  AM
                                </div>
                                <div>
                                  <div className="font-bold text-white">Alex Morgan</div>
                                  <span className="text-[10px] text-slate-400">Company Size: 50+ reps</span>
                                </div>
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-[#0b141a] border border-slate-800 space-y-2">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="text-slate-400">Lead Score</span>
                                <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 font-bold">
                                  HOT LEAD (94/100)
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-300 space-y-1">
                                <div>• Budget: $5,000+/month</div>
                                <div>• Purchase Need: Immediate (7 Days)</div>
                                <div>• Auto-Assigned: Jason Reed (0.4s)</div>
                              </div>
                              <div className="p-2 rounded bg-[#202c33] text-center text-emerald-300 font-bold text-[10px]">
                                📅 Live Demo Booked: Today, 3:30 PM (Google Meet)
                              </div>
                            </div>
                          </div>
                        )}

                        {activeTeamTab === "support" && (
                          <div className="space-y-3 font-sans text-xs">
                            <div className="p-3 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] text-slate-400">Active Live Ticket</span>
                                <span className="font-bold text-purple-400">Ticket #SUP-4819</span>
                              </div>
                              <div className="flex items-center justify-between text-[10px] text-slate-300">
                                <span>24h Meta Window:</span>
                                <span className="font-mono text-emerald-400">23h 48m left</span>
                              </div>
                              <div className="text-[10px] text-slate-400">
                                Assigned Agent: Marcus • Collision Shield: Active
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-[#0b141a] border border-slate-800 space-y-2">
                              <div className="p-2 rounded bg-[#202c33] text-[11px] text-slate-200">
                                Customer: "Hi, need to update shipping address for Order #9942."
                              </div>
                              <div className="p-2 rounded bg-emerald-950/80 border border-emerald-800 text-[11px] text-emerald-200">
                                Marcus: "Updated! Address is changed to Flat 402, Green Valley. Dispatch on track."
                              </div>
                              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                                <span>Response Time: 12 seconds</span>
                                <span className="text-yellow-400 font-bold">⭐ 5.0 CSAT</span>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>

          {/* ========================================================== */}
          {/* CATEGORY 2: BY INDUSTRY (VERTICAL IMPACT ARCHITECTURE)     */}
          {/* ========================================================== */}
          <div className="space-y-8 text-left">
            <div className="border-b border-slate-200/80 pb-5">
              <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                Specialized Vertical Architecture
              </span>
              <h2 className="text-2xl sm:text-3xl lg:text-4xl font-black text-slate-900 mt-2">
                Tailored for Your Vertical
              </h2>
              <p className="text-sm sm:text-base text-slate-600 mt-1 max-w-2xl">
                Pre-configured business logic, compliance rules, and Meta message templates engineered for your industry.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              {(
                [
                  "e-commerce",
                  "healthcare",
                  "e-learning",
                  "marketing-agency",
                ] as const
              ).map((key) => {
                const sol = SOLUTIONS_DATA[key];
                return (
                  <div
                    key={sol.id}
                    className="rounded-3xl border border-slate-200/90 bg-white p-7 sm:p-9 shadow-xs hover:shadow-md transition-all flex flex-col justify-between group space-y-6"
                  >
                    <div className="space-y-5">
                      {/* Top Row: Icon + Badge + Key Metric */}
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-12 h-12 rounded-2xl ${sol.iconBg} border flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform`}
                          >
                            {sol.icon}
                          </div>
                          <div>
                            <span className="text-xs font-bold text-emerald-900 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 block w-fit">
                              {sol.badge}
                            </span>
                          </div>
                        </div>
                        <span className="text-xs font-mono font-bold text-[#075e54] bg-slate-50 border border-slate-200 px-2.5 py-1 rounded-lg">
                          {sol.kpis[0].label}: {sol.kpis[0].value}
                        </span>
                      </div>

                      {/* Title & Tagline */}
                      <div className="space-y-2">
                        <h3 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight leading-snug">
                          {sol.title}
                        </h3>
                        <p className="text-slate-600 text-xs sm:text-sm leading-relaxed font-medium">
                          {sol.tagline}
                        </p>
                      </div>

                      {/* Pre-Built Production Workflows */}
                      <div className="space-y-2 pt-3 border-t border-slate-100">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
                          Pre-Built Industry Automations:
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {sol.features.slice(0, 4).map((f) => (
                            <div
                              key={f.title}
                              className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-200/70 text-left space-y-0.5"
                            >
                              <div className="text-xs font-bold text-slate-900 leading-tight">
                                {f.title}
                              </div>
                              <span className="text-[10px] text-slate-500 line-clamp-1">
                                {f.desc}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Strip */}
                    <div className="pt-4 border-t border-slate-100 flex items-center justify-between gap-4">
                      <div className="text-xs text-slate-500 font-semibold">
                        <span>Benchmark: </span>
                        <span className="font-black text-[#075e54]">{sol.kpis[1].value} {sol.kpis[1].label}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => selectTab(key)}
                        className="px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-900 hover:bg-[#075e54] text-white transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs group-hover:bg-[#075e54]"
                      >
                        <span>Explore Blueprint</span>
                        <span>➔</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Directory Bottom Enterprise Architecture Card */}
          <div className="rounded-3xl bg-[#072420] text-white p-8 sm:p-12 text-center max-w-5xl mx-auto space-y-4 shadow-xl">
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
              Don't See Your Specific Industry?
            </h2>
            <p className="text-slate-300 text-sm sm:text-base max-w-xl mx-auto">
              Chatify connects with any software via REST APIs and Webhooks. Talk with our solutions architects to design custom workflows for your enterprise.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsDemoModalOpen(true)}
                className="px-8 py-3.5 rounded-full text-sm font-bold bg-[#25d366] text-slate-950 hover:bg-[#20bd5a] transition-all shadow-md active:scale-[0.98] cursor-pointer"
              >
                Request Custom Solution Architecture
              </button>
              <Link
                href="/register"
                className="px-6 py-3.5 rounded-full text-sm font-semibold bg-white/10 text-white hover:bg-white/20 transition-all border border-white/20 active:scale-[0.98]"
              >
                Start Free Trial
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Book Demo Modal */}
      <BookDemoModal
        isOpen={isDemoModalOpen}
        onClose={() => setIsDemoModalOpen(false)}
      />
    </div>
  );
}
