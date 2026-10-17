"use client";

import React from "react";

export interface PhoneMockupFrameProps {
  children: React.ReactNode;
  businessName?: string;
  businessSubtitle?: string;
  isVerified?: boolean;
  theme?: "dark" | "light";
  className?: string;
  maxWidth?: string;
}

export function PhoneMockupFrame({
  children,
  businessName = "WhatsApp Broadcast",
  businessSubtitle = "Official Business Account",
  isVerified = true,
  theme = "light",
  className = "",
  maxWidth = "max-w-[340px]",
}: PhoneMockupFrameProps) {
  const isDark = theme === "dark";

  return (
    <div className={`w-full ${maxWidth} mx-auto relative ${className}`}>
      {/* Outer Hardware Chassis (Modern Flagship Frame in WhatsApp Green / Titanium Finish) */}
      <div
        className={`relative rounded-[48px] p-2.5 sm:p-3 border-[4px] shadow-[0_20px_50px_-15px_rgba(7,94,84,0.18),0_0_0_1px_rgba(7,94,84,0.12)] ${
          isDark
            ? "bg-slate-900 border-slate-800"
            : "bg-slate-100 border-emerald-700/25"
        }`}
      >
        {/* Left Side Hardware Buttons (Mute switch + Volume rockers) */}
        <div
          className={`absolute -left-[6px] top-20 w-[3px] h-6 rounded-l-sm ${
            isDark ? "bg-slate-700" : "bg-emerald-800/30"
          }`}
        />
        <div
          className={`absolute -left-[6px] top-32 w-[3px] h-11 rounded-l-sm ${
            isDark ? "bg-slate-700" : "bg-emerald-800/30"
          }`}
        />
        <div
          className={`absolute -left-[6px] top-47 w-[3px] h-11 rounded-l-sm ${
            isDark ? "bg-slate-700" : "bg-emerald-800/30"
          }`}
        />

        {/* Right Side Hardware Button (Power / Side key) */}
        <div
          className={`absolute -right-[6px] top-28 w-[3px] h-14 rounded-r-sm ${
            isDark ? "bg-slate-700" : "bg-emerald-800/30"
          }`}
        />

        {/* Inner Screen Display (Curved OLED Bezel) */}
        <div
          className={`rounded-[38px] overflow-hidden flex flex-col relative w-full ${
            isDark ? "bg-[#0b141a] text-white" : "bg-[#efeae2] text-slate-800"
          }`}
          style={{ minHeight: "560px" }}
        >
          {/* Top Dynamic Island Notch */}
          <div
            className={`absolute top-2.5 left-1/2 -translate-x-1/2 w-24 h-4.5 rounded-full z-30 flex items-center justify-between px-2 shadow-xs pointer-events-none ${
              isDark ? "bg-slate-900" : "bg-[#075e54]"
            }`}
          >
            {/* Front Camera Lens Reflection */}
            <div
              className={`w-2.5 h-2.5 rounded-full flex items-center justify-center border ${
                isDark
                  ? "bg-[#161616] border-slate-900"
                  : "bg-emerald-950 border-emerald-900"
              }`}
            >
              <span className="w-1 h-1 rounded-full bg-emerald-400/80" />
            </div>
            {/* Proximity / Sensor Dot */}
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300/40" />
          </div>

          {/* Status Bar (Clock, Cellular, Wi-Fi, Battery) */}
          <div
            className={`pt-2 px-5 pb-1 flex items-center justify-between text-[11px] font-semibold select-none z-20 ${
              isDark ? "bg-[#1f2c34] text-slate-300" : "bg-[#075e54] text-white"
            }`}
          >
            <span className="font-mono tracking-tight text-[11.5px]">9:41</span>
            <div className="flex items-center gap-1.5">
              {/* Cellular Signal Bars */}
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M2 17h2v4H2v-4zm4-5h2v9H6v-9zm4-4h2v13h-2V8zm4-5h2v18h-2V3zm4 3h2v15h-2V6z" />
              </svg>
              {/* Wi-Fi Icon */}
              <svg className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24">
                <path d="M12 4C7.31 4 3.07 5.9 0 8.98L12 21 24 8.98C20.93 5.9 16.69 4 12 4zm0 3.25c3.78 0 7.21 1.48 9.77 3.91L12 18.92 2.23 11.16C4.79 8.73 8.22 7.25 12 7.25z" />
              </svg>
              {/* Battery Pill */}
              <div className="flex items-center">
                <div
                  className={`w-5 h-2.5 rounded-[4px] border ${
                    isDark ? "border-slate-300" : "border-white"
                  } p-0.5 flex items-center`}
                >
                  <div className="w-full h-full bg-emerald-400 rounded-[2px]" />
                </div>
                <div
                  className={`w-0.5 h-1 rounded-r-xs ${
                    isDark ? "bg-slate-300" : "bg-white"
                  }`}
                />
              </div>
            </div>
          </div>

          {/* WhatsApp Brand Header Bar */}
          <div
            className={`px-3 py-2 flex items-center justify-between shrink-0 shadow-sm z-10 border-b ${
              isDark
                ? "bg-[#1f2c34] border-[#2a3942] text-white"
                : "bg-[#075e54] border-[#064e46] text-white"
            }`}
          >
            {/* Left: Back + Avatar + Contact Info */}
            <div className="flex items-center gap-2 min-w-0">
              {/* Back Arrow */}
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                className="w-4 h-4 shrink-0 opacity-90 cursor-pointer"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M15 19l-7-7 7-7"
                />
              </svg>

              {/* Avatar with Verified Badge */}
              <div className="relative shrink-0">
                <div className="w-8 h-8 rounded-full bg-emerald-600 border border-white/20 flex items-center justify-center font-bold text-xs text-white uppercase shadow-xs">
                  {businessName.slice(0, 2)}
                </div>
                {isVerified && (
                  <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 bg-emerald-500 rounded-full border-2 border-[#1f2c34] flex items-center justify-center text-[7px] text-white font-bold">
                    ✓
                  </div>
                )}
              </div>

              {/* Business Info */}
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="font-semibold text-xs truncate leading-tight">
                    {businessName}
                  </span>
                  {isVerified && (
                    <svg
                      className="w-3 h-3 text-emerald-400 shrink-0"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                    >
                      <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
                    </svg>
                  )}
                </div>
                <span className="text-[9.5px] opacity-75 truncate leading-tight">
                  {businessSubtitle}
                </span>
              </div>
            </div>

            {/* Right: Video, Call, More Icons */}
            <div className="flex items-center gap-3 opacity-90 shrink-0">
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                />
              </svg>
              <svg
                className="w-3.5 h-3.5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z"
                />
              </svg>
              <svg
                className="w-4 h-4"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path d="M10 6a2 2 0 110-4 2 2 0 010 4zM10 12a2 2 0 110-4 2 2 0 010 4zM10 18a2 2 0 110-4 2 2 0 010 4z" />
              </svg>
            </div>
          </div>

          {/* Chat Wallpaper & Message Stream */}
          <div
            className="flex-1 p-3 overflow-y-auto space-y-2.5 flex flex-col justify-start"
            style={{
              backgroundImage: isDark
                ? "radial-gradient(#1f2c34 1px, transparent 1px)"
                : "radial-gradient(#cbd5e1 1px, transparent 1px)",
              backgroundSize: "18px 18px",
            }}
          >
            {/* End-to-End Encryption Banner */}
            <div
              className={`p-1.5 px-2.5 rounded-lg text-[9px] text-center flex items-center justify-center gap-1 shadow-2xs mx-auto max-w-[92%] leading-tight ${
                isDark
                  ? "bg-[#182229]/90 text-[#ffd279] border border-amber-900/30"
                  : "bg-amber-50/95 text-amber-900 border border-amber-200/60"
              }`}
            >
              <svg
                className="w-3 h-3 shrink-0"
                fill="currentColor"
                viewBox="0 0 20 20"
              >
                <path
                  fillRule="evenodd"
                  d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Messages are end-to-end encrypted.</span>
            </div>

            {/* Date Pill */}
            <div className="flex justify-center">
              <span
                className={`text-[9px] font-mono px-2.5 py-0.5 rounded-md shadow-2xs ${
                  isDark
                    ? "bg-[#182229] text-[#8696a0]"
                    : "bg-slate-200/80 text-slate-600 font-bold"
                }`}
              >
                TODAY
              </span>
            </div>

            {/* Injected Preview Message Content */}
            <div className="w-full flex-1 flex flex-col justify-start">
              {children}
            </div>
          </div>

          {/* WhatsApp Simulated Bottom Message Bar */}
          <div
            className={`px-2.5 py-2 flex items-center gap-1.5 shrink-0 border-t ${
              isDark
                ? "bg-[#1f2c34] border-[#2a3942]"
                : "bg-[#f0f2f5] border-slate-200"
            }`}
          >
            {/* Input Pill */}
            <div
              className={`flex-1 rounded-full px-3 py-1.5 flex items-center justify-between text-xs shadow-2xs ${
                isDark ? "bg-[#2a3942] text-slate-400" : "bg-white text-slate-400"
              }`}
            >
              <div className="flex items-center gap-2">
                {/* Emoji Smile */}
                <svg
                  className="w-4 h-4 text-slate-400 shrink-0"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                  />
                </svg>
                <span className="text-[11px] select-none">Message</span>
              </div>

              <div className="flex items-center gap-2 text-slate-400">
                {/* Paperclip */}
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M15.172 7l-6.586 6.586a2 2 0 102.828 2.828l6.414-6.586a4 4 0 00-5.656-5.656l-6.415 6.585a6 6 0 108.486 8.486L20.5 13"
                  />
                </svg>
                {/* Camera */}
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
              </div>
            </div>

            {/* Mic / Send Button */}
            <div className="w-8 h-8 rounded-full bg-[#00a884] text-white flex items-center justify-center shrink-0 shadow-xs cursor-pointer">
              <svg className="w-4 h-4 fill-current" viewBox="0 0 24 24">
                <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3z" />
                <path d="M17 11c0 2.76-2.24 5-5 5s-5-2.24-5-5H5c0 3.53 2.61 6.43 6 6.92V21h2v-3.08c3.39-.49 6-3.39 6-6.92h-2z" />
              </svg>
            </div>
          </div>

          {/* Bottom Home Indicator Bar */}
          <div
            className={`pt-1 pb-1 flex justify-center shrink-0 ${
              isDark ? "bg-[#1f2c34]" : "bg-[#f0f2f5]"
            }`}
          >
            <div
              className={`w-28 h-1 rounded-full ${
                isDark ? "bg-white/40" : "bg-slate-400/50"
              }`}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
