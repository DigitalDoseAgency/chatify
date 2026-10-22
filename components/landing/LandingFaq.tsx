"use client";

import React, { useState } from "react";

export default function LandingFaq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const faqs = [
    {
      question: "What is Meta WhatsApp Cloud API and why is it better than QR-based tools?",
      answer:
        "Unofficial QR web-scraping tools violate Meta Terms of Service and carry an extremely high risk of permanent phone number bans. Chatify connects directly to Meta's official WhatsApp Cloud API servers. You get guaranteed 99.9% uptime, official Green Tick verification eligibility, high message throughput tiers, and zero ban risk.",
    },
    {
      question: "Can multiple team members chat with customers from the same WhatsApp number?",
      answer:
        "Yes! Chatify's Multi-Agent Shared Live Chat lets your entire support and sales team collaborate on a single WhatsApp Business number. You can assign conversations to specific agents, view real-time typing indicators, send canned responses, record voice notes, and leave internal private notes.",
    },
    {
      question: "Does Chatify charge any markup on WhatsApp message fees?",
      answer:
        "No. Unlike traditional aggregators that inflate costs by charging 20% to 50% per message markups, Chatify has zero per-message markup fees. You only pay your subscription fee to Chatify, and Meta bills you directly at their official base conversation rates.",
    },
    {
      question: "How do I obtain the official Meta Verified Green Tick on WhatsApp?",
      answer:
        "The Green Tick (Official Business Account badge) is granted directly by Meta to notable, authentic businesses. Because Chatify integrates with official Meta WABA credentials, you can submit your Green Tick verification request directly through Meta Business Manager with our guided checklist.",
    },
    {
      question: "Can I import existing customer lists from CSV or Excel?",
      answer:
        "Yes, our smart audience manager allows 1-click CSV contact imports. You can map custom attributes, phone numbers, customer names, and apply behavioral tags to segment audiences for targeted broadcast campaigns.",
    },
    {
      question: "How does the Visual Flow Builder work with Click to WhatsApp (CTWA) ads?",
      answer:
        "Our Flow Builder lets you create automated conversational state machines with interactive buttons, list menus, and media cards. When users click your Facebook or Instagram Click-to-WhatsApp ads, Chatify automatically triggers the matching flow node to qualify leads 24/7.",
    },
    {
      question: "How does the 7-day free trial and UPI mandate work?",
      answer:
        "When activating a 7-day free trial on Starter Growth or Professional Pro, you authorize a recurring payment mandate via UPI Autopay (Google Pay, PhonePe, Paytm, BHIM) or domestic credit/debit card with a nominal ₹2 refundable authorization fee. You won't be charged the subscription amount until Day 7, and you can cancel anytime before Day 7 from your billing dashboard with zero penalty.",
    },
    {
      question: "How are Meta WhatsApp conversation fees billed?",
      answer:
        "Chatify bills exclusively for portal software capabilities and team access. WhatsApp conversation charges (marketing, utility, authentication, service) are debited directly by Meta to your corporate card configured inside your Meta Business Manager account. Chatify adds zero per-message markup.",
    },
  ];

  return (
    <section id="faq" className="py-20 sm:py-28 bg-white border-b border-slate-200/80">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center mb-16">
          <span className="text-xs sm:text-sm font-bold tracking-wider text-[#075e54] uppercase bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            Frequently Asked Questions
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
            Got Questions? We’ve Got Answers.
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-600">
            Everything you need to know about official WhatsApp Cloud API, account safety, and team features.
          </p>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div
                key={idx}
                className="rounded-2xl border border-slate-200/90 overflow-hidden bg-slate-50/50 transition-all duration-200"
              >
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  className="w-full py-5 px-6 text-left flex items-center justify-between gap-4 font-bold text-slate-900 hover:text-[#075e54] transition-colors cursor-pointer"
                >
                  <span className="text-base sm:text-lg">{faq.question}</span>
                  <div
                    className={`h-7 w-7 rounded-full flex items-center justify-center shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180 bg-[#075e54] text-white" : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                      <path fillRule="evenodd" d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z" clipRule="evenodd" />
                    </svg>
                  </div>
                </button>

                {isOpen && (
                  <div className="px-6 pb-6 pt-1 text-slate-600 text-sm sm:text-base leading-relaxed border-t border-slate-100 bg-white">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
