"use client";

import React, { useEffect, useCallback } from "react";

export type VariantKey = "A" | "B" | "C" | "D" | "E";

export interface VariantMeta {
  key: VariantKey;
  label: string;
  badge: string;
  description: string;
  themeColor: string;
}

export const VARIANTS: VariantMeta[] = [
  {
    key: "A",
    label: "Provider Marketplace & Gateway Hub",
    badge: "Multi-Vendor / App Store",
    description:
      "Vendor-first hub with Twilio, AWS SNS, Vonage, Sinch cards, credential drawers, and live sandbox dispatch tool.",
    themeColor: "from-blue-600 to-indigo-600",
  },
  {
    key: "B",
    label: "Dual-Channel Unified Messenger & Fallback Matrix",
    badge: "Failover Pipeline",
    description:
      "Interactive failover routing pipeline: WhatsApp trigger → timeout/bounce detection → automated SMS fallback dispatch.",
    themeColor: "from-emerald-600 to-teal-700",
  },
  {
    key: "C",
    label: "DLT & Regulatory Compliance Studio",
    badge: "Telecom / TRAI / 10DLC",
    description:
      "Enterprise compliance studio for Principal Entity ID, registered Sender IDs, DLT templates, and live GSM-7/UCS-2 character calculator.",
    themeColor: "from-amber-600 to-orange-600",
  },
  {
    key: "D",
    label: "Developer API Terminal & Webhook Inspector",
    badge: "CLI / Webhooks / Postman",
    description:
      "Code-first dark IDE workbench with live cURL/Node/Python snippets, API key scoped permissions, and real-time DLR JSON inspector.",
    themeColor: "from-purple-600 to-slate-900",
  },
  {
    key: "E",
    label: "Campaign Broadcast Studio & Handset Cockpit",
    badge: "Marketer / Blast / Preview",
    description:
      "Broadcast blast console with audience slicing, dynamic SMS composer, live interactive phone simulator, and wallet estimator.",
    themeColor: "from-rose-600 to-pink-600",
  },
];

interface PrototypeSwitcherProps {
  currentVariant: VariantKey;
  onSelectVariant: (key: VariantKey) => void;
}

export default function PrototypeSwitcher({
  currentVariant,
  onSelectVariant,
}: PrototypeSwitcherProps) {
  const currentIndex = VARIANTS.findIndex((v) => v.key === currentVariant);
  const current = VARIANTS[currentIndex] || VARIANTS[0];

  const handlePrev = useCallback(() => {
    const nextIdx = (currentIndex - 1 + VARIANTS.length) % VARIANTS.length;
    onSelectVariant(VARIANTS[nextIdx].key);
  }, [currentIndex, onSelectVariant]);

  const handleNext = useCallback(() => {
    const nextIdx = (currentIndex + 1) % VARIANTS.length;
    onSelectVariant(VARIANTS[nextIdx].key);
  }, [currentIndex, onSelectVariant]);

  // Keyboard navigation: Left/Right arrows (ignore if user is typing in inputs)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === "INPUT" ||
          activeEl.tagName === "TEXTAREA" ||
          activeEl.hasAttribute("contenteditable"));

      if (isInput) return;

      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      } else if (
        ["1", "2", "3", "4", "5"].includes(e.key) &&
        !e.ctrlKey &&
        !e.metaKey
      ) {
        const num = parseInt(e.key, 10);
        if (num >= 1 && num <= 5) {
          onSelectVariant(VARIANTS[num - 1].key);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handlePrev, handleNext, onSelectVariant]);

  return (
    <aside
      aria-label="UI Prototype Switcher"
      className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[95%] max-w-4xl px-2 pointer-events-none select-none"
    >
      <div className="pointer-events-auto bg-slate-900/95 backdrop-blur-xl border border-slate-700/80 shadow-2xl rounded-2xl p-2.5 sm:p-3 text-white transition-all duration-200">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 sm:gap-4">
          {/* Left Arrow & Variant Title */}
          <div className="flex items-center gap-2 sm:gap-3 w-full sm:w-auto justify-between sm:justify-start">
            <button
              onClick={handlePrev}
              type="button"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 hover:border-slate-600 transition active:scale-95 shadow-sm"
              title="Previous Variant (or press ← arrow)"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M15 19l-7-7 7-7"
                />
              </svg>
            </button>

            <div className="flex items-center gap-2">
              <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-emerald-500 font-mono font-bold text-xs text-slate-950 shadow-sm">
                {current.key}
              </span>
              <div className="text-left">
                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-semibold tracking-tight text-white line-clamp-1">
                    {current.label}
                  </span>
                  <span className="hidden md:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-800 text-emerald-400 border border-emerald-500/20">
                    {current.badge}
                  </span>
                </div>
                <p className="text-[11px] text-slate-400 hidden sm:block line-clamp-1">
                  {current.description}
                </p>
              </div>
            </div>

            <button
              onClick={handleNext}
              type="button"
              className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white border border-slate-700 hover:border-slate-600 transition active:scale-95 shadow-sm"
              title="Next Variant (or press → arrow)"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2.5}
                  d="M9 5l7 7-7 7"
                />
              </svg>
            </button>
          </div>

          {/* Quick Jump Buttons (A, B, C, D, E) */}
          <div className="flex items-center gap-1.5 bg-slate-950/60 p-1 rounded-xl border border-slate-800/80">
            {VARIANTS.map((v, i) => {
              const isActive = v.key === currentVariant;
              return (
                <button
                  key={v.key}
                  onClick={() => onSelectVariant(v.key)}
                  type="button"
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                    isActive
                      ? "bg-emerald-500 text-slate-950 font-bold shadow-md shadow-emerald-500/20"
                      : "text-slate-300 hover:text-white hover:bg-slate-800/80"
                  }`}
                  title={`Jump to Variant ${v.key} (${v.label}) - key ${i + 1}`}
                >
                  <span>{v.key}</span>
                  <span
                    className={`text-[10px] hidden lg:inline opacity-80 ${isActive ? "text-slate-950" : "text-slate-400"}`}
                  >
                    {v.key === "A" && "Hub"}
                    {v.key === "B" && "Failover"}
                    {v.key === "C" && "DLT"}
                    {v.key === "D" && "Terminal"}
                    {v.key === "E" && "Campaign"}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Hint indicator */}
          <div className="hidden xl:flex items-center gap-1 text-[11px] text-slate-400 pr-1">
            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono text-[10px]">
              ←
            </span>
            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 font-mono text-[10px]">
              →
            </span>
            <span>or keys 1-5</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
