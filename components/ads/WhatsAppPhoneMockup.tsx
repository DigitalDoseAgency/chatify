"use client";

import React, { useState } from "react";
import { Send, ArrowLeft, Phone, Video, MoreVertical, CheckCheck, Smile, Paperclip } from "./icons";
import { getCallToActionLabel } from "@/lib/meta/ads-classification";

interface Icebreaker {
  title: string;
  response?: string;
}

interface WhatsAppPhoneMockupProps {
  businessName?: string;
  businessPhone?: string;
  greetingText: string;
  mode: "autofill" | "ice_breakers";
  autofillContent?: string;
  icebreakers?: Icebreaker[];
  ctaType?: string;
}

export function WhatsAppPhoneMockup({
  businessName = "Your Business",
  businessPhone = "+1 (555) 000-1234",
  greetingText,
  mode,
  autofillContent = "Hi! I am interested in your offer.",
  icebreakers = [],
  ctaType = "WHATSAPP_MESSAGE",
}: WhatsAppPhoneMockupProps) {
  const [activeResponses, setActiveResponses] = useState<string[]>([]);
  const [interactiveInput, setInteractiveInput] = useState(autofillContent);

  // Sync autofillContent prop
  React.useEffect(() => {
    setInteractiveInput(autofillContent);
  }, [autofillContent]);

  const handlePillClick = (ib: Icebreaker) => {
    const textToSend = ib.response || ib.title;
    setActiveResponses((prev) => [...prev, textToSend]);
  };

  const handleSendAutofill = () => {
    if (interactiveInput.trim()) {
      setActiveResponses((prev) => [...prev, interactiveInput.trim()]);
      setInteractiveInput("");
    }
  };

  const currentTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

  return (
    <div className="flex flex-col items-center">
      {/* Device Frame - Clean light modern bezel */}
      <div className="w-[316px] h-[590px] bg-slate-100 rounded-[42px] p-2.5 shadow-xl border-4 border-slate-200/90 relative flex flex-col overflow-hidden">
        {/* Notch / Dynamic Island */}
        <div className="absolute top-2.5 left-1/2 -translate-x-1/2 w-24 h-4 bg-slate-300/80 rounded-full z-20 flex items-center justify-center">
          <div className="w-2.5 h-2.5 rounded-full bg-slate-400/80 mr-3" />
          <div className="w-1.5 h-1.5 rounded-full bg-emerald-600/30" />
        </div>

        {/* WhatsApp App Screen - Pure authentic light mode */}
        <div className="w-full h-full bg-[#efeae2] rounded-[32px] flex flex-col overflow-hidden relative border border-slate-200/60 shadow-inner">
          {/* WhatsApp Header - Authentic Emerald Green */}
          <div className="bg-[#008069] text-white pt-6 pb-2.5 px-3 flex items-center justify-between shrink-0 shadow-xs z-10">
            <div className="flex items-center gap-2">
              <ArrowLeft className="w-4 h-4 text-white/90" />
              <div className="relative">
                <div className="w-8 h-8 rounded-full bg-white text-[#008069] font-bold text-xs flex items-center justify-center uppercase shadow-xs">
                  {businessName.slice(0, 2)}
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 text-white rounded-full border-2 border-[#008069] flex items-center justify-center text-[8px] font-bold">
                  ✓
                </div>
              </div>
              <div className="flex flex-col max-w-[125px]">
                <span className="font-semibold text-xs truncate leading-tight text-white">{businessName}</span>
                <span className="text-[9px] text-emerald-100 leading-tight truncate">{businessPhone}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-white/90">
              <Video className="w-3.5 h-3.5 cursor-pointer hover:opacity-80" />
              <Phone className="w-3.5 h-3.5 cursor-pointer hover:opacity-80" />
              <MoreVertical className="w-3.5 h-3.5 cursor-pointer hover:opacity-80" />
            </div>
          </div>

          {/* Chat Background & Message Area */}
          <div
            className="flex-1 p-3 overflow-y-auto space-y-2 flex flex-col"
            style={{
              backgroundImage: "radial-gradient(#d1c7b7 0.9px, transparent 0.9px)",
              backgroundSize: "14px 14px",
            }}
          >
            {/* Timestamp Badge */}
            <div className="self-center bg-white/85 backdrop-blur-xs text-slate-600 text-[9px] font-medium py-0.5 px-2.5 rounded-md shadow-2xs border border-slate-200/60">
              TODAY
            </div>

            {/* Ad Attribution Header Pill */}
            <div className="self-center bg-emerald-50 border border-emerald-300 text-emerald-800 text-[9px] font-medium py-0.5 px-2.5 rounded-full flex items-center gap-1 shadow-2xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              <span>Ad Lead • {getCallToActionLabel(ctaType)} (72h Free Window)</span>
            </div>

            {/* Business Greeting Bubble */}
            <div className="self-start max-w-[85%] bg-white text-slate-800 rounded-2xl rounded-tl-xs p-2.5 text-xs shadow-2xs relative border border-slate-200/60">
              <p className="text-[11px] leading-relaxed whitespace-pre-wrap">
                {greetingText || "Hello! Thanks for reaching out. How can we assist you today?"}
              </p>
              <div className="flex items-center justify-end gap-1 mt-1 text-[8px] text-slate-400 font-mono">
                <span>{currentTime}</span>
              </div>
            </div>

            {/* Customer Sent Bubbles (from interaction) */}
            {activeResponses.map((resp, idx) => (
              <div
                key={idx}
                className="self-end max-w-[85%] bg-[#d9fdd3] text-slate-900 rounded-2xl rounded-tr-xs p-2.5 text-xs shadow-2xs relative border border-emerald-200/50 animate-in fade-in slide-in-from-bottom-2 duration-200"
              >
                <p className="text-[11px] leading-relaxed">{resp}</p>
                <div className="flex items-center justify-end gap-1 mt-1 text-[8px] text-emerald-800/80">
                  <span className="font-mono">{currentTime}</span>
                  <CheckCheck className="w-3 h-3 text-[#53bdeb]" />
                </div>
              </div>
            ))}

            {/* Icebreaker Quick Action Pills (Mode B) */}
            {mode === "ice_breakers" && icebreakers.length > 0 && (
              <div className="mt-auto pt-2 space-y-1.5">
                <p className="text-[10px] text-slate-600 font-medium px-1">Suggested questions:</p>
                <div className="flex flex-col gap-1.5">
                  {icebreakers.map((ib, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => handlePillClick(ib)}
                      className="text-left bg-white hover:bg-emerald-50/80 active:scale-[0.98] border border-emerald-300 text-emerald-900 text-[10px] font-medium py-1.5 px-2.5 rounded-xl shadow-2xs transition-all flex items-center justify-between group cursor-pointer"
                    >
                      <span className="truncate pr-1">{ib.title}</span>
                      <span className="text-[11px] text-emerald-700 opacity-70 group-hover:opacity-100 transition-opacity">
                        ↗
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Chat Input Bar */}
          <div className="bg-[#f0f2f5] p-2 flex items-center gap-1.5 border-t border-slate-200/80 shrink-0">
            <div className="flex-1 bg-white rounded-full px-3 py-1.5 flex items-center gap-1.5 border border-slate-200/70 shadow-2xs">
              <Smile className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                readOnly={mode === "ice_breakers"}
                value={mode === "autofill" ? interactiveInput : ""}
                onChange={(e) => setInteractiveInput(e.target.value)}
                placeholder={mode === "ice_breakers" ? "Tap a suggested question..." : "Type a message"}
                className="w-full bg-transparent text-[10px] text-slate-800 outline-hidden placeholder:text-slate-400"
              />
              <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </div>

            <button
              type="button"
              onClick={handleSendAutofill}
              disabled={mode === "ice_breakers" || !interactiveInput.trim()}
              className={`w-7 h-7 rounded-full flex items-center justify-center shadow-xs transition-all ${
                mode === "autofill" && interactiveInput.trim()
                  ? "bg-[#008069] hover:bg-[#00705a] text-white cursor-pointer active:scale-95"
                  : "bg-slate-200 text-slate-400 cursor-not-allowed"
              }`}
            >
              <Send className="w-3.5 h-3.5 translate-x-[0.5px]" />
            </button>
          </div>
        </div>
      </div>

      <span className="mt-2.5 text-[11px] font-medium text-slate-500">
        Live WhatsApp Experience Mockup
      </span>
    </div>
  );
}
