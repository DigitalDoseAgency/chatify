"use client";

import React, { useState } from "react";
import { Send, ArrowLeft, Phone, Video, MoreVertical, CheckCheck, Smile, Paperclip } from "./icons";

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
}

export function WhatsAppPhoneMockup({
  businessName = "Your Business",
  businessPhone = "+1 (555) 000-1234",
  greetingText,
  mode,
  autofillContent = "Hi! I am interested in your offer.",
  icebreakers = [],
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
      {/* Device Frame */}
      <div className="w-[310px] h-[580px] bg-slate-900 rounded-[38px] p-3 shadow-2xl border-4 border-slate-800 relative flex flex-col overflow-hidden">
        {/* Notch / Dynamic Island */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 w-28 h-4 bg-slate-950 rounded-full z-20 flex items-center justify-center">
          <div className="w-2.5 h-2.5 rounded-full bg-slate-900/80 mr-4" />
          <div className="w-2 h-2 rounded-full bg-emerald-500/20" />
        </div>

        {/* WhatsApp App Screen */}
        <div className="w-full h-full bg-[#0b141a] rounded-[28px] flex flex-col overflow-hidden relative">
          {/* WhatsApp Header */}
          <div className="bg-[#1f2c34] text-white pt-6 pb-2.5 px-3 flex items-center justify-between shrink-0 shadow-sm z-10 border-b border-[#2a3942]">
            <div className="flex items-center gap-2">
              <ArrowLeft className="w-4 h-4 text-slate-300" />
              <div className="relative">
                <div className="w-8 h-8 rounded-full bg-emerald-600 flex items-center justify-center font-bold text-xs text-white uppercase shadow">
                  {businessName.slice(0, 2)}
                </div>
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-emerald-400 rounded-full border border-[#1f2c34] flex items-center justify-center text-[7px]">
                  ✓
                </div>
              </div>
              <div className="flex flex-col max-w-[120px]">
                <span className="font-semibold text-xs truncate leading-tight text-slate-100">{businessName}</span>
                <span className="text-[9px] text-emerald-400 leading-tight truncate">{businessPhone}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 text-slate-300">
              <Video className="w-3.5 h-3.5" />
              <Phone className="w-3.5 h-3.5" />
              <MoreVertical className="w-3.5 h-3.5" />
            </div>
          </div>

          {/* Chat Background & Message Area */}
          <div
            className="flex-1 p-3 overflow-y-auto space-y-2 flex flex-col"
            style={{
              backgroundImage: "radial-gradient(#1f2c34 1px, transparent 1px)",
              backgroundSize: "16px 16px",
            }}
          >
            {/* Timestamp Badge */}
            <div className="self-center bg-[#182229]/80 backdrop-blur text-slate-400 text-[9px] font-medium py-0.5 px-2 rounded-md shadow-xs">
              TODAY
            </div>

            {/* Ad Attribution Header Pill */}
            <div className="self-center bg-emerald-950/80 border border-emerald-500/30 text-emerald-200 text-[9px] font-medium py-0.5 px-2.5 rounded-full flex items-center gap-1 shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              Ad Lead (Free 72h Window)
            </div>

            {/* Business Greeting Bubble */}
            <div className="self-start max-w-[85%] bg-[#202c33] text-slate-100 rounded-2xl rounded-tl-xs p-2.5 text-xs shadow-sm relative border border-slate-700/20">
              <p className="text-[11px] leading-relaxed whitespace-pre-wrap">
                {greetingText || "Welcome! How can we help you today?"}
              </p>
              <div className="flex items-center justify-end gap-1 mt-1 text-[8px] text-slate-400">
                <span>{currentTime}</span>
              </div>
            </div>

            {/* Customer Sent Bubbles (from interaction) */}
            {activeResponses.map((resp, idx) => (
              <div
                key={idx}
                className="self-end max-w-[85%] bg-[#005c4b] text-emerald-50 rounded-2xl rounded-tr-xs p-2.5 text-xs shadow-sm relative animate-in fade-in slide-in-from-bottom-2 duration-200"
              >
                <p className="text-[11px] leading-relaxed">{resp}</p>
                <div className="flex items-center justify-end gap-1 mt-1 text-[8px] text-emerald-200/80">
                  <span>{currentTime}</span>
                  <CheckCheck className="w-3 h-3 text-sky-400" />
                </div>
              </div>
            ))}

            {/* Icebreaker Quick Action Pills (Mode B) */}
            {mode === "ice_breakers" && icebreakers.length > 0 && (
              <div className="mt-auto pt-2 space-y-1.5">
                <p className="text-[10px] text-slate-400 font-medium px-1">Suggested questions:</p>
                <div className="flex flex-col gap-1.5">
                  {icebreakers.map((ib, index) => (
                    <button
                      key={index}
                      type="button"
                      onClick={() => handlePillClick(ib)}
                      className="text-left bg-[#1f2c34] hover:bg-[#2a3942] active:scale-[0.98] border border-emerald-500/30 hover:border-emerald-500/60 text-emerald-300 text-[10px] font-medium py-1.5 px-2.5 rounded-xl shadow-xs transition-all flex items-center justify-between group"
                    >
                      <span className="truncate pr-1">{ib.title}</span>
                      <span className="text-[11px] text-emerald-400 opacity-60 group-hover:opacity-100 transition-opacity">
                        ↗
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Chat Input Bar */}
          <div className="bg-[#202c33] p-2 flex items-center gap-1.5 border-t border-[#2a3942] shrink-0">
            <div className="flex-1 bg-[#2a3942] rounded-full px-3 py-1.5 flex items-center gap-1.5">
              <Smile className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                readOnly={mode === "ice_breakers"}
                value={mode === "autofill" ? interactiveInput : ""}
                onChange={(e) => setInteractiveInput(e.target.value)}
                placeholder={mode === "ice_breakers" ? "Select a question above..." : "Message"}
                className="w-full bg-transparent text-[10px] text-slate-100 outline-hidden placeholder:text-slate-400"
              />
              <Paperclip className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            </div>

            <button
              type="button"
              onClick={handleSendAutofill}
              disabled={mode === "ice_breakers" || !interactiveInput.trim()}
              className={`w-7 h-7 rounded-full flex items-center justify-center shadow transition-all ${
                mode === "autofill" && interactiveInput.trim()
                  ? "bg-emerald-500 hover:bg-emerald-600 text-slate-950 cursor-pointer active:scale-95"
                  : "bg-slate-700 text-slate-400 cursor-not-allowed"
              }`}
            >
              <Send className="w-3.5 h-3.5 translate-x-[0.5px]" />
            </button>
          </div>
        </div>
      </div>

      <span className="mt-2 text-[11px] font-medium text-slate-400">
        Live WhatsApp Experience Mockup
      </span>
    </div>
  );
}
