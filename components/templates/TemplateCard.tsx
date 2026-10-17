"use client";

import React, { useState } from "react";
import {
  type MetaTemplate,
  getTemplateHeader,
  getTemplateBody,
  getTemplateFooter,
  getTemplateButtons,
  getTemplatePreviewBodyText,
} from "@/lib/meta/templates";

interface TemplateCardProps {
  template: MetaTemplate;
  onPreview: (template: MetaTemplate) => void;
  onDelete?: (template: MetaTemplate) => void;
  isDeleting?: boolean;
}

export default function TemplateCard({
  template,
  onPreview,
  onDelete,
  isDeleting = false,
}: TemplateCardProps) {
  const [copied, setCopied] = useState(false);

  const header = getTemplateHeader(template);
  const body = getTemplateBody(template);
  const footer = getTemplateFooter(template);
  const buttons = getTemplateButtons(template);

  // Status Badge Helper
  const getStatusBadge = (status: string) => {
    const s = status?.toUpperCase() || "UNKNOWN";
    if (s === "APPROVED") {
      return (
        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full tracking-wide flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
          APPROVED
        </span>
      );
    }
    if (s === "PENDING" || s === "IN_APPEAL") {
      return (
        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded-full tracking-wide flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse"></span>
          PENDING
        </span>
      );
    }
    if (s === "REJECTED") {
      return (
        <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200 px-2 py-0.5 rounded-full tracking-wide flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-red-500"></span>
          REJECTED
        </span>
      );
    }
    if (s === "PAUSED") {
      return (
        <span className="text-[10px] font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full tracking-wide flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400"></span>
          PAUSED
        </span>
      );
    }
    return (
      <span className="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-full tracking-wide">
        {s}
      </span>
    );
  };

  // Quality score pill with professional dot indicator
  const getQualityPill = () => {
    const q = template.quality_score?.score?.toUpperCase();
    if (!q || q === "UNKNOWN") return null;
    if (q === "GREEN") {
      return (
        <span
          className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 inline-flex items-center gap-1.5"
          title="Quality Rating: High"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
          <span>High Quality</span>
        </span>
      );
    }
    if (q === "YELLOW") {
      return (
        <span
          className="text-[10px] font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-md border border-amber-200 inline-flex items-center gap-1.5"
          title="Quality Rating: Medium"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500"></span>
          <span>Medium Quality</span>
        </span>
      );
    }
    if (q === "RED") {
      return (
        <span
          className="text-[10px] font-semibold text-red-700 bg-red-50 px-2 py-0.5 rounded-md border border-red-200 inline-flex items-center gap-1.5"
          title="Quality Rating: Low"
        >
          <span className="h-1.5 w-1.5 rounded-full bg-red-500"></span>
          <span>Low Quality</span>
        </span>
      );
    }
    return null;
  };

  const handleCopyName = (e: React.MouseEvent) => {
    e.stopPropagation();
    navigator.clipboard.writeText(template.name);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Preview body text
  const previewText = getTemplatePreviewBodyText(template);

  return (
    <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 flex flex-col justify-between shadow-2xs hover:shadow-xs hover:border-slate-300 transition-all">
      {/* Top Header: Name, Category, Language & Status */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <h3
                className="font-bold text-emerald-950 text-sm tracking-tight leading-snug truncate"
                title={template.name}
              >
                {template.name}
              </h3>
              <button
                type="button"
                onClick={handleCopyName}
                className="text-slate-400 hover:text-emerald-700 p-1 rounded-md hover:bg-emerald-50 transition-colors cursor-pointer"
                title="Copy template name"
                aria-label="Copy template name"
              >
                {copied ? (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-3.5 h-3.5 text-emerald-600"
                  >
                    <path
                      fillRule="evenodd"
                      d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                      clipRule="evenodd"
                    />
                  </svg>
                ) : (
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 20 20"
                    fill="currentColor"
                    className="w-3.5 h-3.5"
                  >
                    <path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" />
                    <path
                      fillRule="evenodd"
                      d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z"
                      clipRule="evenodd"
                    />
                  </svg>
                )}
              </button>
            </div>
            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              <span
                className={`text-[10px] font-semibold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                  template.category === "MARKETING"
                    ? "bg-purple-50 text-purple-700 border border-purple-200"
                    : template.category === "UTILITY"
                    ? "bg-blue-50 text-blue-700 border border-blue-200"
                    : template.category === "AUTHENTICATION"
                    ? "bg-amber-50 text-amber-800 border border-amber-200"
                    : "bg-slate-50 text-slate-700 border border-slate-200"
                }`}
              >
                {template.category || "MARKETING"}
              </span>
              <span className="text-[11px] font-mono text-slate-500 font-medium">
                {template.language || "en_US"}
              </span>
              {getQualityPill()}
            </div>
          </div>
          <div className="shrink-0">{getStatusBadge(template.status)}</div>
        </div>

        {/* Inner Preview Box */}
        <div className="bg-slate-50 rounded-lg border border-slate-200/80 p-3 my-3 flex flex-col justify-between min-h-[105px]">
          {/* Message Text Preview */}
          <p className="text-xs text-slate-700 font-normal leading-relaxed line-clamp-3 whitespace-pre-line font-sans">
            {previewText}
          </p>

          {/* Component Tags Bar */}
          <div className="flex items-center gap-1.5 flex-wrap mt-2.5 pt-1.5 border-t border-slate-200/60">
            {header && (
              <span className="text-[10px] font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  className="w-3 h-3 text-sky-600"
                >
                  <path d="M2 3.75A.75.75 0 0 1 2.75 3h10.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 3.75ZM2 8a.75.75 0 0 1 .75-.75h10.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 8Zm0 4.25a.75.75 0 0 1 .75-.75h10.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z" />
                </svg>
                <span>Header: {header.format || "TEXT"}</span>
              </span>
            )}
            {buttons.some((b) => b.type === "OTP") ? (
              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1 font-mono">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  className="w-3 h-3 text-emerald-600"
                >
                  <path fillRule="evenodd" d="M10 1a4.5 4.5 0 0 0-4.5 4.5V9H5a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2h-.5V5.5A4.5 4.5 0 0 0 10 1Zm3 8V5.5a3 3 0 1 0-6 0V9h6Z" clipRule="evenodd" />
                </svg>
                <span>OTP ({buttons.find((b) => b.type === "OTP")?.otp_type || "CODE"})</span>
              </span>
            ) : buttons.length > 0 ? (
              <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 border border-purple-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  className="w-3 h-3 text-purple-600"
                >
                  <path d="M2 4.75C2 3.784 2.784 3 3.75 3h8.5c.966 0 1.75.784 1.75 1.75v6.5A1.75 1.75 0 0 1 12.25 13h-8.5A1.75 1.75 0 0 1 2 11.25v-6.5Zm1.75-.25a.25.25 0 0 0-.25.25v6.5c0 .138.112.25.25.25h8.5a.25.25 0 0 0 .25-.25v-6.5a.25.25 0 0 0-.25-.25h-8.5Z" />
                </svg>
                <span>{buttons.length} {buttons.length === 1 ? "Button" : "Buttons"}</span>
              </span>
            ) : null}
            {footer && (
              <span className="text-[10px] font-semibold text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md inline-flex items-center gap-1">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  className="w-3 h-3 text-slate-500"
                >
                  <path fillRule="evenodd" d="M1 8a7 7 0 1 1 14 0A7 7 0 0 1 1 8Zm7.75-3.25a.75.75 0 0 0-1.5 0V8c0 .414.336.75.75.75h2.5a.75.75 0 0 0 0-1.5H8.75V4.75Z" clipRule="evenodd" />
                </svg>
                <span>{footer.code_expiration_minutes ? `Expires in ${footer.code_expiration_minutes}m` : "Footer"}</span>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Actions Row */}
      <div className="flex items-center gap-2 pt-1">
        <button
          type="button"
          onClick={() => onPreview(template)}
          className="flex-1 flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs shadow-2xs hover:border-slate-300 transition-all cursor-pointer"
        >
          {/* WhatsApp icon */}
          <svg
            className="w-3.5 h-3.5 text-emerald-600 shrink-0"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.711 2.596 2.669-.699c.969.529 1.838.784 2.791.784 3.182 0 5.768-2.587 5.769-5.766.001-3.182-2.585-5.768-5.77-5.768zm3.364 8.167c-.14.394-.712.721-1.002.766-.279.043-.642.062-2.029-.512-1.637-.678-2.686-2.348-2.768-2.457-.08-.109-.652-.868-.652-1.657 0-.789.414-1.178.561-1.337.14-.15.305-.188.407-.188.102 0 .204.002.293.006.094.004.22-.036.344.262.129.311.44 1.074.479 1.153.039.08.065.173.013.277-.052.103-.078.168-.155.258-.078.09-.163.201-.233.27-.078.077-.159.16-.068.316.091.156.404.667.868 1.08 1.002.893 1.848 1.17 2.109 1.299.261.129.415.109.57-.069.155-.178.663-.772.84-1.037.177-.265.354-.221.597-.132.243.09 1.543.728 1.808.86.265.132.442.198.508.31.066.112.066.65-.074 1.044zM12 2C6.477 2 2 6.477 2 12c0 1.891.524 3.66 1.434 5.176L2 22l4.966-1.399C8.423 21.499 10.154 22 12 22c5.523 0 10-4.477 10-10S17.523 2 12 2zm0 18.2c-1.677 0-3.238-.49-4.557-1.334l-.327-.208-2.955.832.846-2.883-.226-.345A8.162 8.162 0 0 1 3.8 12c0-4.521 3.679-8.2 8.2-8.2 4.521 0 8.2 3.679 8.2 8.2 0 4.521-3.679 8.2-8.2 8.2z" />
          </svg>
          <span>WhatsApp Preview</span>
        </button>

        {onDelete && (
          <button
            type="button"
            onClick={() => onDelete(template)}
            disabled={isDeleting}
            className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            title="Delete template"
            aria-label="Delete template"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4"
            >
              <path d="M3 6h18m-2 0v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6m3 0V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
