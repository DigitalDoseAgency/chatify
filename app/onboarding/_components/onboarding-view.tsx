"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { FaWhatsapp } from "react-icons/fa6";
import {
  HiOutlineCreditCard,
  HiOutlineTicket,
  HiOutlineArrowTopRightOnSquare,
  HiOutlineArrowRight,
  HiOutlineXMark,
  HiOutlineQuestionMarkCircle,
  HiOutlineShieldCheck,
} from "react-icons/hi2";
import { LuPhoneCall, LuFileCheck, LuLayers } from "react-icons/lu";

interface OnboardingFaq {
  id: number;
  question: string;
  answer: string;
}

interface ImageLightboxModalProps {
  image: {
    src: string;
    title: string;
    caption: string;
  } | null;
  onClose: () => void;
}

const ONBOARDING_FAQS: OnboardingFaq[] = [
  {
    id: 1,
    question: "Can I use my existing WhatsApp personal or business number?",
    answer:
      "Yes, but you must first unlink and delete that number from the standard WhatsApp mobile application before connecting it to the Meta Cloud API. Chat history from your phone will not transfer over, so export any critical past conversations before unlinking. Once connected to Cloud API, all future messaging is managed through the Chatify portal.",
  },
  {
    id: 2,
    question: "Why does Meta reject my credit/debit card for billing?",
    answer:
      "Meta Business Suite requires cards with international transactions and recurring online e-mandates enabled. In India, RBI guidelines mandate recurring payment authorizations on commercial cards (preferably Visa, Mastercard, or American Express business credit cards). Debit cards without active international limits or non-compliant e-mandates will be declined by Meta.",
  },
  {
    id: 3,
    question: "How long does Meta Business Verification take?",
    answer:
      "Meta typically reviews legal business documents within 24 to 72 hours. Ensuring that the legal business name and registered address on your GST or Certificate of Incorporation match your Meta Business Account portfolio exactly prevents delays.",
  },
  {
    id: 4,
    question: "What is the 24-hour customer service window?",
    answer:
      "When a customer sends your business an inbound message on WhatsApp, a 24-hour service window opens during which you can reply with freeform text, media, documents, and voice notes at the lowest service rate. The first 1,000 service conversations each month are completely free from Meta. Outside of this 24-hour window, you must send pre-approved Meta message templates.",
  },
  {
    id: 5,
    question: "How do I qualify for the official WhatsApp Green Tick badge?",
    answer:
      "You must first complete Step 5 (Meta Business Manager Verification), enable Two-Factor Authentication in the Meta Security Center, and establish brand notability (consistent press coverage, recognized brand search volume, and high quality tier messaging). We assist qualified brands with direct Green Tick submissions.",
  },
  {
    id: 6,
    question: "Do I need to maintain an active subscription plan on Chatify?",
    answer:
      "Yes. An active Chatify subscription plan provides access to the multi-agent shared inbox, BullMQ campaign queues, visual chatbot flow builder, contacts CRM, and live analytics. All WhatsApp conversation charges are billed directly by Meta with zero platform surcharge.",
  },
];

function LightboxModal({ image, onClose }: ImageLightboxModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (image) {
      document.body.style.overflow = "hidden";
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.body.style.overflow = "unset";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [image, onClose]);

  if (!image) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-slate-900/80 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative max-w-5xl w-full max-h-[92vh] flex flex-col bg-white rounded-lg border border-slate-200 shadow-xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900 text-white">
          <div>
            <h4 className="text-sm sm:text-base font-semibold text-white">{image.title}</h4>
            <p className="text-xs sm:text-sm text-slate-300">{image.caption}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded text-slate-400 hover:text-white transition-colors cursor-pointer"
            aria-label="Close image preview"
          >
            <HiOutlineXMark className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Image Body */}
        <div className="flex-1 overflow-auto p-4 bg-slate-100 flex items-center justify-center">
          <img
            src={image.src}
            alt={image.title}
            className="w-auto h-auto max-w-full max-h-[82vh] object-contain rounded border border-slate-300"
          />
        </div>
      </div>
    </div>
  );
}

export function OnboardingView() {
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [activeImage, setActiveImage] = useState<{
    src: string;
    title: string;
    caption: string;
  } | null>(null);

  const toggleFaq = (id: number) => {
    setOpenFaq((prev) => (prev === id ? null : id));
  };

  const openZoom = (src: string, title: string, caption: string) => {
    setActiveImage({ src, title, caption });
  };

  return (
    <div className="space-y-14 sm:space-y-16 pb-20">
      {/* Lightbox Modal */}
      <LightboxModal image={activeImage} onClose={() => setActiveImage(null)} />

      {/* ============================================================ */}
      {/* 1. DOCUMENTATION HEADER                                      */}
      {/* ============================================================ */}
      <section className="pt-6 sm:pt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-3xl space-y-3">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium">
              <span>Setup Guide</span>
              <span className="text-slate-400">&bull;</span>
              <span>WhatsApp Cloud API</span>
            </div>

            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-slate-900 tracking-tight">
              Connect WhatsApp Business Account
            </h1>

            <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
              Follow this step-by-step setup guide to connect your phone number
              to the official Meta WhatsApp Cloud API, configure direct billing,
              and verify your Meta Business Portfolio.
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* STEP 1: LAUNCH FROM CHATIFY PORTAL                           */}
      {/* ============================================================ */}
      <section
        id="step-1"
        className="scroll-mt-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200 pt-10 sm:pt-12"
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="max-w-3xl space-y-1">
            <div className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[#075e54]">
              Step 1 of 6
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Start Connection Inside Chatify
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Initiate the connection from your Chatify workspace. Clicking the
              connect button opens Meta&apos;s official Embedded Signup window.
            </p>
          </div>

          {/* 2-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Steps */}
            <div className="lg:col-span-5 space-y-4">
              <h3 className="font-semibold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                <LuLayers className="w-4 h-4 text-[#075e54]" />
                <span>Instructions:</span>
              </h3>

              <ol className="space-y-3 text-sm sm:text-base text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    1
                  </span>
                  <div className="leading-relaxed">
                    Log in to your <strong>Chatify</strong> dashboard and go to{" "}
                    <strong>Live Chats</strong>.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    2
                  </span>
                  <div className="leading-relaxed">
                    Locate the <strong>Please Connect WhatsApp</strong> modal
                    prompt.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    3
                  </span>
                  <div className="leading-relaxed">
                    Click the <strong>Connect with WhatsApp &rarr;</strong>{" "}
                    button.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    4
                  </span>
                  <div className="leading-relaxed">
                    A secure Meta authentication window will open in your
                    browser.
                  </div>
                </li>
              </ol>

              {/* Note */}
              <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/70 text-xs sm:text-sm text-amber-900 leading-relaxed">
                <strong>Browser Note:</strong> If the popup does not open, allow
                popups for <code>business.facebook.com</code> in your browser
                address bar.
              </div>
            </div>

            {/* Right Screenshot */}
            <div className="lg:col-span-7">
              <div
                className="cursor-pointer rounded-lg border border-slate-200 bg-white overflow-hidden hover:border-slate-400 transition-colors"
                onClick={() =>
                  openZoom(
                    "/onboarding1.png",
                    "Step 1: Connect WhatsApp in Chatify Portal",
                    "Chatify Live Chats prompt to launch Meta Embedded Signup.",
                  )
                }
                title="Click to view full size"
              >
                <img
                  src="/onboarding1.png"
                  alt="Chatify Portal - Connect WhatsApp Screen"
                  className="w-full h-auto block object-contain"
                  loading="lazy"
                />
              </div>
              <p className="text-xs sm:text-sm text-slate-500 pt-1.5">
                Chatify Portal Live Chats view prompting one-click WhatsApp
                connection.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* STEP 2: META EMBEDDED SIGNUP AUTHORIZATION                   */}
      {/* ============================================================ */}
      <section
        id="step-2"
        className="scroll-mt-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200 pt-10 sm:pt-12"
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="max-w-3xl space-y-1">
            <div className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[#075e54]">
              Step 2 of 6
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Authorize Permissions in Meta Embedded Signup
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Connect your company&apos;s Meta Business Portfolio and authorize
              WhatsApp Business Cloud API access.
            </p>
          </div>

          {/* 2-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Steps */}
            <div className="lg:col-span-5 space-y-4">
              <h3 className="font-semibold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                <HiOutlineShieldCheck className="w-4 h-4 text-[#075e54]" />
                <span>Instructions:</span>
              </h3>

              <ol className="space-y-3 text-sm sm:text-base text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    1
                  </span>
                  <div className="leading-relaxed">
                    Log in with the Facebook account that manages your business
                    page or portfolio.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    2
                  </span>
                  <div className="leading-relaxed">
                    Review the connection dialog titled{" "}
                    <strong>
                      Seamlessly connect your account to Madose Media
                    </strong>
                    .
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    3
                  </span>
                  <div className="leading-relaxed">
                    Select your existing{" "}
                    <strong>Meta Business Portfolio</strong> or create one.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    4
                  </span>
                  <div className="leading-relaxed">
                    Review the required permissions and click{" "}
                    <strong>Continue</strong>.
                  </div>
                </li>
              </ol>

              {/* Note */}
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong>Security:</strong> All tokens are exchanged directly via
                Meta Graph API v26.0 protocol. Account ownership remains in your
                Meta Business Portfolio.
              </div>
            </div>

            {/* Right Screenshot */}
            <div className="lg:col-span-7">
              <div
                className="cursor-pointer rounded-lg border border-slate-200 bg-white overflow-hidden hover:border-slate-400 transition-colors"
                onClick={() =>
                  openZoom(
                    "/onboarding2.png",
                    "Step 2: Meta Embedded Signup Authorization",
                    "Meta Embedded Signup modal to authorize WhatsApp Cloud API permissions.",
                  )
                }
                title="Click to view full size"
              >
                <img
                  src="/onboarding2.png"
                  alt="Meta Embedded Signup Authorization Modal"
                  className="w-full h-auto block object-contain"
                  loading="lazy"
                />
              </div>
              <p className="text-xs sm:text-sm text-slate-500 pt-1.5">
                Official Meta popup authenticating business assets and partner
                permissions.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* STEP 3: PHONE NUMBER REGISTRATION & OTP VERIFICATION          */}
      {/* ============================================================ */}
      <section
        id="step-3"
        className="scroll-mt-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200 pt-10 sm:pt-12"
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="max-w-3xl space-y-1">
            <div className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[#075e54]">
              Step 3 of 6
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Register &amp; Verify Your WhatsApp Business Number
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Add your business phone number and confirm ownership via a 6-digit
              SMS or automated voice code.
            </p>
          </div>

          {/* 2-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Steps */}
            <div className="lg:col-span-5 space-y-4">
              <h3 className="font-semibold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                <LuPhoneCall className="w-4 h-4 text-[#075e54]" />
                <span>Instructions:</span>
              </h3>

              <ol className="space-y-3 text-sm sm:text-base text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    1
                  </span>
                  <div className="leading-relaxed">
                    Select your country calling code (e.g., <strong>+91</strong>{" "}
                    for India, <strong>+1</strong> for US, <strong>+44</strong>{" "}
                    for UK).
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    2
                  </span>
                  <div className="leading-relaxed">
                    Enter the phone number you wish to use for WhatsApp
                    Business.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    3
                  </span>
                  <div className="leading-relaxed">
                    Choose your verification method:{" "}
                    <strong>Text message (SMS)</strong> or{" "}
                    <strong>Phone call</strong>.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    4
                  </span>
                  <div className="leading-relaxed">
                    Enter the 6-digit OTP code to bind the phone number to your
                    Cloud API account.
                  </div>
                </li>
              </ol>

              {/* Note */}
              <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50 text-xs sm:text-sm text-slate-700 leading-relaxed">
                <strong>Existing Numbers:</strong> If using a number currently
                active on WhatsApp mobile, you must first delete that account in
                the mobile app (
                <em>Settings &gt; Account &gt; Delete Account</em>) before
                registering it here.
              </div>
            </div>

            {/* Right Screenshot */}
            <div className="lg:col-span-7">
              <div
                className="cursor-pointer rounded-lg border border-slate-200 bg-white overflow-hidden hover:border-slate-400 transition-colors"
                onClick={() =>
                  openZoom(
                    "/onboarding3.png",
                    "Step 3: Add & Verify WhatsApp Phone Number",
                    "Selecting country code, entering business phone number, and verifying ownership.",
                  )
                }
                title="Click to view full size"
              >
                <img
                  src="/onboarding3.png"
                  alt="Add WhatsApp Phone Number and Verify OTP Screen"
                  className="w-full h-auto block object-contain"
                  loading="lazy"
                />
              </div>
              <p className="text-xs text-slate-500 pt-1.5">
                Meta Embedded Signup screen for selecting country dialing code
                and choosing SMS or voice OTP.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* STEP 4: CONFIGURE DIRECT META BILLING & PAYMENT METHOD        */}
      {/* ============================================================ */}
      <section
        id="step-4"
        className="scroll-mt-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200 pt-10 sm:pt-12"
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="max-w-3xl space-y-1">
            <div className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[#075e54]">
              Step 4 of 6
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Add Payment Method in Meta Business Suite
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Add a payment method to your Meta Business Manager to cover
              official WhatsApp Cloud API conversation charges billed directly
              by Meta.
            </p>
          </div>

          {/* 2-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Steps */}
            <div className="lg:col-span-5 space-y-4">
              <h3 className="font-semibold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                <HiOutlineCreditCard className="w-4 h-4 text-[#075e54]" />
                <span>Instructions:</span>
              </h3>

              <ol className="space-y-3 text-sm sm:text-base text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    1
                  </span>
                  <div className="leading-relaxed">
                    Open{" "}
                    <a
                      href="https://business.facebook.com"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[#075e54] hover:underline"
                    >
                      Meta Business Suite
                    </a>{" "}
                    &gt; <strong>Settings</strong> &gt;{" "}
                    <strong>Billing &amp; Payments</strong>.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    2
                  </span>
                  <div className="leading-relaxed">
                    Click <strong>Add Payment Method</strong> and choose{" "}
                    <strong>Debit or Credit Card</strong>.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    3
                  </span>
                  <div className="leading-relaxed">
                    Add an international card (Visa, Mastercard, Amex) with
                    online recurring transactions enabled.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    4
                  </span>
                  <div className="leading-relaxed">
                    Assign this payment method to your{" "}
                    <strong>WhatsApp Business Account (WABA)</strong>.
                  </div>
                </li>
              </ol>

              {/* Pricing Reference Table */}
              <div className="rounded-lg border border-slate-200 overflow-hidden text-xs sm:text-sm">
                <div className="bg-slate-50 px-3.5 py-2.5 border-b border-slate-200 font-semibold text-slate-800 text-xs sm:text-sm">
                  Meta Official Conversation Rates
                </div>
                <div className="divide-y divide-slate-100">
                  <div className="p-3 flex items-center justify-between">
                    <span className="text-slate-700 font-medium">
                      Service / Inbound Support
                    </span>
                    <span className="font-semibold text-emerald-700">
                      Free 1,000 / month
                    </span>
                  </div>
                  <div className="p-3 flex items-center justify-between">
                    <span className="text-slate-700 font-medium">
                      Utility (Order alerts, OTPs)
                    </span>
                    <span className="font-mono text-slate-600">
                      ~₹0.11 / conv
                    </span>
                  </div>
                  <div className="p-3 flex items-center justify-between">
                    <span className="text-slate-700 font-medium">
                      Marketing (Broadcasts)
                    </span>
                    <span className="font-mono text-slate-600">
                      ~₹0.78 / conv
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Screenshot */}
            <div className="lg:col-span-7 space-y-2">
              <div
                className="cursor-pointer rounded-lg border border-slate-200 bg-white overflow-hidden hover:border-slate-400 transition-colors"
                onClick={() =>
                  openZoom(
                    "/onboarding4-billing.png",
                    "Step 4: Meta Business Settings — Payment Methods",
                    "Assign international credit/debit card to your WhatsApp account in Meta Business Settings.",
                  )
                }
                title="Click to view full size"
              >
                <img
                  src="/onboarding4-billing.png"
                  alt="Meta Business Settings Payment Methods Screen"
                  className="w-full h-auto block object-contain"
                  loading="lazy"
                />
              </div>

              {/* Direct Link */}
              <div className="flex items-center justify-between pt-1 text-xs sm:text-sm">
                <span className="text-slate-500">
                  Meta Business Settings &gt; Payment Methods tab.
                </span>
                <a
                  href="https://business.facebook.com/billing_hub"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#075e54] hover:underline shrink-0"
                >
                  <span>Open Meta Billing Hub</span>
                  <HiOutlineArrowTopRightOnSquare className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* STEP 5: VERIFY META BUSINESS MANAGER                         */}
      {/* ============================================================ */}
      <section
        id="step-5"
        className="scroll-mt-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200 pt-10 sm:pt-12"
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="max-w-3xl space-y-1">
            <div className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[#075e54]">
              Step 5 of 6
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Verify Facebook Business Manager
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Verify your Meta Business Manager to elevate messaging limits
              beyond 250 conversations/day and qualify for the official WhatsApp
              Green Tick badge.
            </p>
          </div>

          {/* Tier Limits Progress Table */}
          <div className="rounded-lg border border-slate-200 overflow-hidden text-xs sm:text-sm">
            <div className="bg-slate-50 px-3.5 py-2.5 border-b border-slate-200 font-semibold text-slate-800 text-xs sm:text-sm">
              Daily Customer Messaging Limits
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              <div className="p-3 text-center">
                <span className="text-xs sm:text-sm text-slate-500 block">
                  Unverified
                </span>
                <span className="font-semibold text-slate-900 text-sm sm:text-base mt-0.5 block">
                  250 / day
                </span>
              </div>
              <div className="p-3 text-center bg-emerald-50/50">
                <span className="text-xs sm:text-sm text-emerald-800 font-medium block">
                  Tier 1 (Verified)
                </span>
                <span className="font-semibold text-emerald-800 text-sm sm:text-base mt-0.5 block">
                  1,000 / day
                </span>
              </div>
              <div className="p-3 text-center">
                <span className="text-xs sm:text-sm text-slate-500 block">Tier 2</span>
                <span className="font-semibold text-slate-900 text-sm sm:text-base mt-0.5 block">
                  10,000 / day
                </span>
              </div>
              <div className="p-3 text-center">
                <span className="text-xs sm:text-sm text-slate-500 block">Tier 3</span>
                <span className="font-semibold text-slate-900 text-sm sm:text-base mt-0.5 block">
                  100,000 / day
                </span>
              </div>
            </div>
          </div>

          {/* 2-Column Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Steps */}
            <div className="lg:col-span-5 space-y-4">
              <h3 className="font-semibold text-slate-900 text-sm sm:text-base flex items-center gap-2">
                <LuFileCheck className="w-4 h-4 text-[#075e54]" />
                <span>Accepted Verification Proofs:</span>
              </h3>

              <ol className="space-y-3 text-sm sm:text-base text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    1
                  </span>
                  <div className="leading-relaxed">
                    <strong>Business Legal Name:</strong> Certificate of
                    Incorporation, GST Certificate, Udyam Registration, or
                    Partnership Deed.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    2
                  </span>
                  <div className="leading-relaxed">
                    <strong>Registered Address:</strong> Commercial utility bill
                    (electricity, telephone), bank statement, or lease deed
                    matching legal name.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    3
                  </span>
                  <div className="leading-relaxed">
                    <strong>Domain Verification:</strong> Verification code sent
                    to your company domain email (e.g.{" "}
                    <code>info@yourbrand.com</code>) or DNS TXT record.
                  </div>
                </li>

                <li className="flex items-start gap-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                    4
                  </span>
                  <div className="leading-relaxed">
                    Meta reviews documentation within 24 to 72 hours. Once
                    verified, limits increase automatically.
                  </div>
                </li>
              </ol>

              {/* Verified Result Badge */}
              <div className="rounded-lg border border-slate-200 p-3 bg-white flex items-center justify-between">
                <span className="text-xs sm:text-sm font-semibold text-slate-800">
                  Approved Status Badge:
                </span>
                <img
                  src="/onboarding5-verified.png"
                  alt="Business Verification Status: Verified"
                  className="h-7 object-contain"
                />
              </div>
            </div>

            {/* Right Screenshots Column */}
            <div className="lg:col-span-7 space-y-4">
              <div>
                <div
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white overflow-hidden hover:border-slate-400 transition-colors"
                  onClick={() =>
                    openZoom(
                      "/onboarding5-security.png",
                      "Step 5A: Meta Security Center — Business Verification",
                      "Meta Security Center menu showing 'Start Verification' button.",
                    )
                  }
                  title="Click to view full size"
                >
                  <img
                    src="/onboarding5-security.png"
                    alt="Meta Security Center Start Verification"
                    className="w-full h-auto block object-contain"
                    loading="lazy"
                  />
                </div>
                <p className="text-xs sm:text-sm text-slate-500 pt-1">
                  Meta Security Center &gt; Business Verification prompt.
                </p>
              </div>

              <div>
                <div
                  className="cursor-pointer rounded-lg border border-slate-200 bg-white overflow-hidden hover:border-slate-400 transition-colors"
                  onClick={() =>
                    openZoom(
                      "/onboarding5-docs.png",
                      "Step 5B: Upload Legal Business Documents",
                      "Official legal document upload screen in Meta Security Center.",
                    )
                  }
                  title="Click to view full size"
                >
                  <img
                    src="/onboarding5-docs.png"
                    alt="Meta Document Upload Interface"
                    className="w-full h-auto block object-contain"
                    loading="lazy"
                  />
                </div>
                <p className="text-xs sm:text-sm text-slate-500 pt-1">
                  Meta document upload dialog for business registration proofs.
                </p>
              </div>

              {/* Direct Link */}
              <div className="flex items-center justify-between pt-1 text-xs sm:text-sm">
                <span className="text-slate-500">
                  Submit government documents in Meta Security Center.
                </span>
                <a
                  href="https://business.facebook.com/settings/security"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#075e54] hover:underline shrink-0"
                >
                  <span>Open Meta Security Center</span>
                  <HiOutlineArrowTopRightOnSquare className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* STEP 6: BRAND PROFILE & GO-LIVE IN CHATIFY                   */}
      {/* ============================================================ */}
      <section
        id="step-6"
        className="scroll-mt-24 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200 pt-10 sm:pt-12"
      >
        <div className="space-y-6">
          {/* Header */}
          <div className="max-w-3xl space-y-1">
            <div className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-[#075e54]">
              Step 6 of 6
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
              Configure Business Profile &amp; Start Messaging
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              Complete your WhatsApp Business profile settings in Chatify and
              start handling live customer chats.
            </p>
          </div>

          <div className="max-w-3xl space-y-4">
            <ol className="space-y-3 text-sm sm:text-base text-slate-700">
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                  1
                </span>
                <div className="leading-relaxed">
                  Go to <strong>Settings</strong> &gt;{" "}
                  <strong>WhatsApp Accounts</strong> inside Chatify.
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                  2
                </span>
                <div className="leading-relaxed">
                  Upload your business profile picture (640x640px square format
                  PNG/JPEG).
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                  3
                </span>
                <div className="leading-relaxed">
                  Enter your official business description, website URL, support
                  email, and category.
                </div>
              </li>
              <li className="flex items-start gap-3">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#075e54] text-xs font-semibold text-white mt-0.5">
                  4
                </span>
                <div className="leading-relaxed">
                  Navigate to <strong>Live Chats</strong> to receive incoming
                  messages, or open <strong>Campaigns</strong> to send approved
                  template broadcasts.
                </div>
              </li>
            </ol>

            <div className="pt-2">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm sm:text-base font-semibold bg-[#075e54] text-white hover:bg-[#064e46] transition-colors"
              >
                <span>Go to dashboard</span>
                <HiOutlineArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 5. FREQUENTLY ASKED QUESTIONS                                */}
      {/* ============================================================ */}
      <section
        id="faq-section"
        className="scroll-mt-24 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200 pt-10 sm:pt-12"
      >
        <div className="max-w-2xl space-y-2 mb-6">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-100 text-slate-700 text-xs sm:text-sm font-medium">
            <HiOutlineQuestionMarkCircle className="w-4 h-4 text-slate-500" />
            <span>Troubleshooting</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            Frequently Asked Questions
          </h2>
          <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
            Common questions regarding WhatsApp Cloud API onboarding,
            verification, and messaging limits.
          </p>
        </div>

        {/* Clean Accordion List */}
        <div className="rounded-lg border border-slate-200 divide-y divide-slate-200 bg-white">
          {ONBOARDING_FAQS.map((faq) => {
            const isOpen = openFaq === faq.id;
            return (
              <div key={faq.id} className="p-4 sm:p-5">
                <button
                  type="button"
                  onClick={() => toggleFaq(faq.id)}
                  className="w-full text-left flex items-center justify-between gap-4 cursor-pointer"
                >
                  <span className="font-semibold text-slate-900 text-base sm:text-lg">
                    {faq.question}
                  </span>
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className={`w-5 h-5 text-slate-500 shrink-0 transition-transform duration-200 ${
                      isOpen ? "rotate-180" : ""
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
                  <div className="pt-3 pr-8 text-sm sm:text-base text-slate-600 leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* ============================================================ */}
      {/* 6. SUPPORT BANNER                                            */}
      {/* ============================================================ */}
      <section
        id="support-section"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 border-t border-slate-200 pt-10 sm:pt-12"
      >
        <div className="relative rounded-2xl border border-[#064e46] bg-[#075e54] p-6 sm:p-8 lg:p-10 text-white shadow-xl overflow-hidden flex flex-col lg:flex-row lg:items-center justify-between gap-6 transition-all duration-300 hover:shadow-2xl">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs sm:text-sm font-semibold bg-white/10 text-emerald-200 border border-white/20">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#25d366] opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#25d366]" />
              </span>
              <span>Live technical support</span>
            </div>

            <h3 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Need Assistance with Your Setup?
            </h3>

            <p className="text-sm sm:text-base text-emerald-100 max-w-xl leading-relaxed">
              Our technical support team can help you with Meta verification,
              card billing configuration, and API integration.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <a
              href="https://wa.me/918104845843?text=Hi%2C%20I%20need%20help%20with%20WhatsApp%20onboarding."
              target="_blank"
              rel="noopener noreferrer"
              className="group inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-[#25d366] text-slate-950 hover:bg-[#20bd5a] shadow-md hover:shadow-lg transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
            >
              <FaWhatsapp className="w-4 h-4 text-slate-950 group-hover:scale-110 transition-transform duration-200" />
              <span>WhatsApp support</span>
            </a>

            <Link
              href="/tickets"
              className="group inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-white text-slate-900 hover:bg-slate-100 shadow-sm hover:shadow-md transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
            >
              <HiOutlineTicket className="w-4 h-4 text-[#075e54] group-hover:scale-110 transition-transform duration-200" />
              <span>Open support ticket</span>
            </Link>

            <a
              href="mailto:info@digitaldose.in?subject=WhatsApp%20Onboarding%20Support%20Request"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-white/10 text-white hover:bg-white/20 border border-white/20 transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] cursor-pointer"
            >
              <span>Email support</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
