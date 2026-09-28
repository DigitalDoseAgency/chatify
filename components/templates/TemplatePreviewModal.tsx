"use client";

import React, { useState, useEffect, useMemo, useTransition } from "react";
import {
  type MetaTemplate,
  getTemplateHeader,
  getTemplateBody,
  getTemplateFooter,
  getTemplateButtons,
  extractTemplateVariables,
} from "@/lib/meta/templates";
import { getTemplateByIdAction } from "@/app/(dashboard)/templates/actions";
import { PhoneMockupFrame } from "@/components/common/PhoneMockupFrame";

interface TemplatePreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  template: MetaTemplate | null;
  onDeleteRequest?: (template: MetaTemplate) => void;
}

export default function TemplatePreviewModal({
  isOpen,
  onClose,
  template: initialTemplate,
  onDeleteRequest,
}: TemplatePreviewModalProps) {
  const [template, setTemplate] = useState<MetaTemplate | null>(initialTemplate);
  const [showSamplesPanel, setShowSamplesPanel] = useState(false);
  const [variableValues, setVariableValues] = useState<Record<string, string>>({});
  const [activeTab, setActiveTab] = useState<"whatsapp" | "details" | "json">("whatsapp");
  const [copiedNotification, setCopiedNotification] = useState<string | null>(null);
  const [isRefreshing, startRefreshTransition] = useTransition();
  const [refreshError, setRefreshError] = useState<string | null>(null);

  // Sync state with prop
  useEffect(() => {
    setTemplate(initialTemplate);
    setRefreshError(null);
  }, [initialTemplate]);

  const header = template ? getTemplateHeader(template) : undefined;
  const body = template ? getTemplateBody(template) : undefined;
  const footer = template ? getTemplateFooter(template) : undefined;
  const buttons = template ? getTemplateButtons(template) : [];

  // Extract variables from body & header
  const allVariables = useMemo(() => {
    if (!template) return [];
    const bodyVars = extractTemplateVariables(body?.text);
    const headerVars = extractTemplateVariables(header?.text);
    return Array.from(new Set([...headerVars, ...bodyVars]));
  }, [template, body, header]);

  // Initialize sample variable values
  useEffect(() => {
    if (!template) return;
    const initialValues: Record<string, string> = {};

    const exampleBody = body?.example?.body_text?.[0] || [];
    const exampleHeader = header?.example?.header_text || [];

    allVariables.forEach((v) => {
      const num = parseInt(v, 10);
      if (!isNaN(num) && num > 0) {
        if (exampleBody[num - 1]) {
          initialValues[v] = exampleBody[num - 1];
        } else if (exampleHeader[num - 1]) {
          initialValues[v] = exampleHeader[num - 1];
        } else {
          initialValues[v] = `Sample_${v}`;
        }
      } else {
        initialValues[v] =
          v.toLowerCase() === "name" ? "Customer" : `Sample_${v}`;
      }
    });

    setVariableValues(initialValues);
  }, [template, allVariables, body, header]);

  // Handle ESC key to close modal
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    if (isOpen) {
      document.addEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "hidden";
    }
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen || !template) return null;

  // Substitute variables in text
  const substituteVariables = (text?: string) => {
    if (!text) return "";
    let result = text;
    Object.entries(variableValues).forEach(([key, val]) => {
      const regex = new RegExp(`\\{\\{${key}\\}\\}`, "g");
      result = result.replace(regex, val || `{{${key}}}`);
    });
    return result;
  };

  // Copy to clipboard helper
  const handleCopy = (text: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedNotification(`Copied ${label} to clipboard!`);
    setTimeout(() => setCopiedNotification(null), 2500);
  };

  // Refresh single template directly from Meta Cloud API
  const handleRefreshFromMeta = () => {
    if (!template.id) return;
    setRefreshError(null);
    startRefreshTransition(async () => {
      const res = await getTemplateByIdAction(template.id);
      if (res.success && res.data) {
        setTemplate(res.data);
        setCopiedNotification("Refreshed latest template details from Meta!");
        setTimeout(() => setCopiedNotification(null), 3000);
      } else {
        setRefreshError(res.error || "Failed to fetch updated details from Meta.");
      }
    });
  };

  // Status Badge Helper
  const getStatusBadge = (status: string) => {
    const s = status?.toUpperCase() || "UNKNOWN";
    if (s === "APPROVED") {
      return (
        <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200/90 px-2.5 py-0.5 rounded-full tracking-wide flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
          APPROVED
        </span>
      );
    }
    if (s === "PENDING" || s === "IN_APPEAL") {
      return (
        <span className="text-[10px] font-bold text-amber-700 bg-amber-50 border border-amber-200/90 px-2.5 py-0.5 rounded-full tracking-wide flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 animate-pulse"></span>
          PENDING REVIEW
        </span>
      );
    }
    if (s === "REJECTED") {
      return (
        <span className="text-[10px] font-bold text-red-700 bg-red-50 border border-red-200/90 px-2.5 py-0.5 rounded-full tracking-wide flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-red-500"></span>
          REJECTED
        </span>
      );
    }
    if (s === "PAUSED") {
      return (
        <span className="text-[10px] font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full tracking-wide flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-slate-400"></span>
          PAUSED
        </span>
      );
    }
    return (
      <span className="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-2.5 py-0.5 rounded-full tracking-wide">
        {s}
      </span>
    );
  };

  const bodyContent =
    substituteVariables(body?.text) || "No message body defined";
  const headerContent = substituteVariables(header?.text);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 p-5 sm:p-6 overflow-hidden flex flex-col max-h-[95vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Modal Top Header */}
        <div className="flex items-start justify-between gap-3 shrink-0 pb-3 border-b border-slate-200/80">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="font-bold text-base sm:text-lg text-slate-900 truncate tracking-tight">
                {template.name}
              </h2>
              {getStatusBadge(template.status)}
            </div>
            <div className="flex items-center gap-2 text-[11px] font-semibold text-slate-400 mt-1 flex-wrap">
              <span className="uppercase text-slate-600 font-bold">{template.category || "MARKETING"}</span>
              {template.sub_category && (
                <>
                  <span>•</span>
                  <span className="text-slate-500">{template.sub_category}</span>
                </>
              )}
              <span>•</span>
              <span className="font-mono text-slate-600">{template.language}</span>
              <span>•</span>
              <span className="font-mono text-[10.5px] text-slate-400">ID: {template.id}</span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Tab switch */}
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-xl text-[10.5px] font-semibold border border-slate-200/80">
              <button
                type="button"
                onClick={() => setActiveTab("whatsapp")}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  activeTab === "whatsapp"
                    ? "bg-white text-slate-900 shadow-2xs font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Preview
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("details")}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  activeTab === "details"
                    ? "bg-white text-slate-900 shadow-2xs font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                Details
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("json")}
                className={`px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                  activeTab === "json"
                    ? "bg-white text-slate-900 shadow-2xs font-bold"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                JSON
              </button>
            </div>

            {/* Refresh from Meta Action */}
            <button
              type="button"
              onClick={handleRefreshFromMeta}
              disabled={isRefreshing}
              className="p-1.5 text-slate-400 hover:text-emerald-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer disabled:opacity-50"
              title="Refresh template details from Meta API"
              aria-label="Refresh from Meta"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className={`w-4 h-4 ${isRefreshing ? "animate-spin text-emerald-600" : ""}`}
              >
                <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
              </svg>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4"
              >
                <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22z" />
              </svg>
            </button>
          </div>
        </div>

        {/* Copy Notification Banner */}
        {copiedNotification && (
          <div className="my-2 p-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold text-center animate-in fade-in duration-150">
            {copiedNotification}
          </div>
        )}

        {/* Refresh Error Banner */}
        {refreshError && (
          <div className="my-2 p-2 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold text-center animate-in fade-in duration-150">
            {refreshError}
          </div>
        )}

        {/* 2. Rejection Banner (if rejected) */}
        {template.status?.toUpperCase() === "REJECTED" && (
          <div className="bg-red-50 border border-red-200 text-red-800 text-xs p-3.5 rounded-2xl my-3 shrink-0 space-y-1 shadow-2xs">
            <div className="flex items-center gap-2 font-bold text-red-900">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-4 h-4 text-red-600 shrink-0"
              >
                <path
                  fillRule="evenodd"
                  d="M8.485 2.495c.673-1.167 2.357-1.167 3.03 0l6.28 10.875c.673 1.167-.17 2.625-1.516 2.625H3.72c-1.347 0-2.189-1.458-1.515-2.625L8.485 2.495ZM10 5a.75.75 0 0 1 .75.75v3.5a.75.75 0 0 1-1.5 0v-3.5A.75.75 0 0 1 10 5Zm0 9a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Template Rejected by Meta</span>
            </div>
            <p className="text-[11.5px] text-red-700">
              Reason: <strong>{template.rejected_reason || "Content policy mismatch"}</strong>
            </p>
          </div>
        )}

        {/* 3. Optional Samples Parameter Editor Drawer */}
        {showSamplesPanel && allVariables.length > 0 && (
          <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 my-3 space-y-2 shrink-0 animate-in fade-in slide-in-from-top-2 duration-150">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800">
                Live Test Variables
              </span>
              <button
                type="button"
                onClick={() => setShowSamplesPanel(false)}
                className="text-[10px] text-slate-500 hover:text-slate-800 font-semibold cursor-pointer inline-flex items-center gap-1"
              >
                <span>Done</span>
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 16 16"
                  fill="currentColor"
                  className="w-3 h-3 text-slate-500"
                >
                  <path d="M5.28 4.22a.75.75 0 0 0-1.06 1.06L6.94 8l-2.72 2.72a.75.75 0 1 0 1.06 1.06L8 9.06l2.72 2.72a.75.75 0 1 0 1.06-1.06L9.06 8l2.72-2.72a.75.75 0 0 0-1.06-1.06L8 6.94 5.28 4.22Z" />
                </svg>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {allVariables.map((v) => (
                <div key={v} className="space-y-1">
                  <label className="text-[10px] font-mono text-slate-600 font-bold">
                    {`{{${v}}}`}
                  </label>
                  <input
                    type="text"
                    value={variableValues[v] || ""}
                    onChange={(e) =>
                      setVariableValues((prev) => ({
                        ...prev,
                        [v]: e.target.value,
                      }))
                    }
                    placeholder={`Value for {{${v}}}`}
                    className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 4. Main Body: WhatsApp Preview, Template Details or JSON Viewer */}
        <div className="flex-1 overflow-y-auto my-2 pr-0.5">
          {activeTab === "whatsapp" ? (
            /* Smartphone / WhatsApp Preview Mockup */
            <div className="flex flex-col items-center">
              {allVariables.length > 0 && (
                <div className="w-full max-w-[360px] flex items-center justify-between pb-2 mb-2 border-b border-slate-200/70">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    <span>WhatsApp Smartphone Preview</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSamplesPanel(!showSamplesPanel)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10.5px] font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-colors cursor-pointer shadow-2xs"
                    title="Test sample variables"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                      className="w-3 h-3 text-slate-500"
                    >
                      <path d="M10 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z" />
                      <path
                        fillRule="evenodd"
                        d="M.664 10.59a1.651 1.651 0 0 1 0-1.186A10.004 10.004 0 0 1 10 3c4.257 0 7.893 2.66 9.336 6.41.147.381.146.804 0 1.186A10.004 10.004 0 0 1 10 17c-4.257 0-7.893-2.66-9.336-6.41ZM14 10a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z"
                        clipRule="evenodd"
                      />
                    </svg>
                    <span>{showSamplesPanel ? "Hide Variables" : "Test Variables"}</span>
                  </button>
                </div>
              )}

              <PhoneMockupFrame
                theme="light"
                businessName="Business Official"
                businessSubtitle="Official Business Account"
                isVerified={true}
                maxWidth="max-w-[360px]"
              >
                {/* WhatsApp Message Bubble Container with Tail */}
                <div className="relative max-w-[95%]">
                  {/* Bubble */}
                  <div className="relative bg-white rounded-xl rounded-tl-none border border-slate-200/90 shadow-[0_1px_0.5px_rgba(11,20,26,0.13)] p-3 space-y-2 text-[#111b21]">
                    {/* WhatsApp Left Tail SVG */}
                    <svg
                      viewBox="0 0 8 13"
                      height="13"
                      width="8"
                      className="absolute top-0 -left-2 text-white fill-current drop-shadow-2xs"
                    >
                      <path d="M1.533 3.568L8 12.137V0H2.812C1.042 0 .474 2.156 1.533 3.568z" />
                    </svg>

                    {/* Header Preview */}
                    {header && (
                      <div className="pb-1 border-b border-slate-100">
                        {header.format === "TEXT" ? (
                          <h4 className="font-bold text-xs sm:text-[13.5px] text-[#111b21] leading-snug">
                            {headerContent}
                          </h4>
                        ) : (
                          <div className="rounded-lg bg-slate-100/90 border border-slate-200 p-4 flex flex-col items-center justify-center gap-1.5 text-center">
                            <div className="w-8 h-8 rounded-lg bg-white border border-slate-200 text-slate-600 flex items-center justify-center shadow-2xs">
                              {header.format === "IMAGE" && (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  className="w-4 h-4 text-slate-700"
                                >
                                  <rect width="18" height="18" x="3" y="3" rx="2" />
                                  <circle cx="9" cy="9" r="2" />
                                  <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                                </svg>
                              )}
                              {header.format === "VIDEO" && (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  className="w-4 h-4 text-slate-700"
                                >
                                  <polygon points="5 3 19 12 5 21 5 3" />
                                </svg>
                              )}
                              {header.format === "DOCUMENT" && (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  className="w-4 h-4 text-slate-700"
                                >
                                  <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                                  <polyline points="14 2 14 8 20 8" />
                                </svg>
                              )}
                              {header.format === "LOCATION" && (
                                <svg
                                  xmlns="http://www.w3.org/2000/svg"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  className="w-4 h-4 text-slate-700"
                                >
                                  <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" />
                                  <circle cx="12" cy="10" r="3" />
                                </svg>
                              )}
                            </div>
                            <span className="text-[10px] font-mono font-bold text-slate-600 uppercase tracking-wider">
                              {header.format || "MEDIA"}_HEADER
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Body Text */}
                    <div className="text-[13px] sm:text-[13.5px] text-[#111b21] leading-[19px] whitespace-pre-line break-words font-sans">
                      {bodyContent}
                    </div>

                    {/* Footer Text */}
                    {footer?.text && (
                      <p className="text-[11px] text-[#667781] font-medium pt-0.5">
                        {footer.text}
                      </p>
                    )}

                    {/* Timestamp & Double Blue Ticks */}
                    <div className="flex items-center justify-end gap-1 pt-0.5 text-[10.5px] text-[#667781]">
                      <span>10:45 AM</span>
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 20 20"
                        fill="currentColor"
                        className="w-3.5 h-3.5 text-[#53bdeb]"
                      >
                        <path
                          fillRule="evenodd"
                          d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                  </div>

                  {/* Attached Interactive Buttons in WhatsApp Style */}
                  {buttons.length > 0 && (
                    <div className="space-y-1.5 pt-1.5">
                      {buttons.map((btn, idx) => (
                        <div
                          key={idx}
                          onClick={() => {
                            if (btn.type === "COPY_CODE" && btn.example) {
                              handleCopy(btn.example[0] || btn.text, "promo code");
                            }
                          }}
                          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-xl border border-slate-200/90 bg-white text-[#008069] font-bold text-xs shadow-xs hover:bg-emerald-50/50 transition-colors cursor-pointer text-center"
                        >
                          {btn.type === "URL" && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-3.5 h-3.5 text-[#008069]"
                            >
                              <path
                                fillRule="evenodd"
                                d="M4.25 5.5a.75.75 0 0 0-.75.75v8.5c0 .414.336.75.75.75h8.5a.75.75 0 0 0 .75-.75v-4a.75.75 0 0 1 1.5 0v4A2.25 2.25 0 0 1 12.75 17h-8.5A2.25 2.25 0 0 1 2 14.75v-8.5A2.25 2.25 0 0 1 4.25 4h4a.75.75 0 0 1 0 1.5h-4Z"
                                clipRule="evenodd"
                              />
                              <path
                                fillRule="evenodd"
                                d="M6.194 12.753a.75.75 0 0 0 1.06.053L16.5 4.44v2.81a.75.75 0 0 0 1.5 0v-4.5a.75.75 0 0 0-.75-.75h-4.5a.75.75 0 0 0 0 1.5h2.553l-9.056 8.194a.75.75 0 0 0-.053 1.06Z"
                                clipRule="evenodd"
                              />
                            </svg>
                          )}
                          {btn.type === "PHONE_NUMBER" && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-3.5 h-3.5 text-[#008069]"
                            >
                              <path
                                fillRule="evenodd"
                                d="M2 3.5A1.5 1.5 0 0 1 3.5 2h1.148a1.5 1.5 0 0 1 1.465 1.175l.716 3.223a1.5 1.5 0 0 1-1.052 1.767l-.933.267c-.41.117-.643.555-.48.95a11.542 11.542 0 0 0 6.254 6.254c.395.163.833-.07.95-.48l.267-.933a1.5 1.5 0 0 1 1.767-1.052l3.223.716A1.5 1.5 0 0 1 18 15.352V16.5a1.5 1.5 0 0 1-1.5 1.5H15c-1.149 0-2.263-.15-3.326-.43A13.022 13.022 0 0 1 2.43 8.326 13.019 13.019 0 0 1 2 5V3.5Z"
                                clipRule="evenodd"
                              />
                            </svg>
                          )}
                          {btn.type === "COPY_CODE" && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-3.5 h-3.5 text-[#008069]"
                            >
                              <path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" />
                              <path
                                fillRule="evenodd"
                                d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z"
                                clipRule="evenodd"
                              />
                            </svg>
                          )}
                          {btn.type === "QUICK_REPLY" && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-3.5 h-3.5 text-[#008069]"
                            >
                              <path
                                fillRule="evenodd"
                                d="M10 2c-4.418 0-8 3.134-8 7 0 1.76.745 3.37 1.99 4.6-.298 1.042-.907 2.12-1.782 2.872a.75.75 0 0 0 .542 1.278c2.25 0 4.092-.934 5.093-1.637.702.126 1.436.187 2.157.187 4.418 0 8-3.134 8-7s-3.582-7-8-7Z"
                                clipRule="evenodd"
                              />
                            </svg>
                          )}
                          {btn.type === "FLOW" && (
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-3.5 h-3.5 text-[#008069]"
                            >
                              <path
                                fillRule="evenodd"
                                d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75ZM2 10a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 10Zm0 5.25a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z"
                                clipRule="evenodd"
                              />
                            </svg>
                          )}
                          <span>{btn.text}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </PhoneMockupFrame>

              {/* Template Category Badge */}
              <div className="mt-3 text-center text-xs text-slate-500 font-medium">
                Meta Category:{" "}
                <span className="font-bold text-emerald-600 uppercase">
                  {template.category || "MARKETING"}
                </span>
              </div>
            </div>
          ) : activeTab === "details" ? (
            /* Structured Meta Details View */
            <div className="space-y-4 text-xs animate-in fade-in duration-150">
              {/* Top Overview Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/90 space-y-1">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Meta Template ID
                  </span>
                  <div className="flex items-center gap-1">
                    <span className="font-mono font-bold text-slate-800 text-[11px] truncate">
                      {template.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(template.id, "Template ID")}
                      className="text-slate-400 hover:text-slate-700 p-0.5 cursor-pointer"
                      title="Copy Template ID"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-3.5 h-3.5">
                        <path d="M7 3.5A1.5 1.5 0 0 1 8.5 2h3.879a1.5 1.5 0 0 1 1.06.44l3.122 3.12A1.5 1.5 0 0 1 17 6.622V12.5a1.5 1.5 0 0 1-1.5 1.5h-1v-3.379a3 3 0 0 0-.879-2.121L10.5 5.379A3 3 0 0 0 8.379 4.5H7v-1Z" />
                        <path fillRule="evenodd" d="M4.5 6A1.5 1.5 0 0 0 3 7.5v9A1.5 1.5 0 0 0 4.5 18h7a1.5 1.5 0 0 0 1.5-1.5v-5.879a1.5 1.5 0 0 0-.44-1.06L9.44 6.439A1.5 1.5 0 0 0 8.378 6H4.5Z" clipRule="evenodd" />
                      </svg>
                    </button>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/90 space-y-1">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Category / Subcategory
                  </span>
                  <span className="font-bold text-slate-800 uppercase block truncate">
                    {template.category} {template.sub_category ? `(${template.sub_category})` : ""}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/90 space-y-1">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Language Code
                  </span>
                  <span className="font-mono font-bold text-slate-800 block">
                    {template.language}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/90 space-y-1">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Quality Rating
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className={`h-2 w-2 rounded-full ${
                      template.quality_score?.score === "GREEN"
                        ? "bg-emerald-500"
                        : template.quality_score?.score === "YELLOW"
                        ? "bg-amber-500"
                        : template.quality_score?.score === "RED"
                        ? "bg-red-500"
                        : "bg-slate-400"
                    }`}></span>
                    <span className="font-semibold text-slate-700">
                      {template.quality_score?.score || "UNKNOWN"}
                    </span>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/90 space-y-1">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Parameter Format
                  </span>
                  <span className="font-mono font-semibold text-slate-700 block">
                    {template.parameter_format || "POSITIONAL"}
                  </span>
                </div>

                <div className="p-3 bg-slate-50 rounded-2xl border border-slate-200/90 space-y-1">
                  <span className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider block">
                    Send TTL Seconds
                  </span>
                  <span className="font-semibold text-slate-700 block">
                    {template.message_send_ttl_seconds ? `${template.message_send_ttl_seconds}s` : "Default"}
                  </span>
                </div>
              </div>

              {/* Component Breakdown Table */}
              <div className="border border-slate-200 rounded-2xl overflow-hidden bg-white shadow-2xs">
                <div className="px-4 py-2.5 bg-slate-50 border-b border-slate-200 font-bold text-slate-700 flex items-center justify-between text-[11px] uppercase tracking-wider">
                  <span>Template Components</span>
                  <span>{template.components?.length || 0} Registered</span>
                </div>
                <div className="divide-y divide-slate-100 p-3 space-y-2">
                  {template.components?.map((comp, idx) => (
                    <div key={idx} className="pt-2 first:pt-0 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
                          <span>{comp.type}</span>
                          {comp.format && (
                            <span className="text-[10px] font-normal text-slate-500 font-mono">
                              ({comp.format})
                            </span>
                          )}
                        </span>
                        {comp.buttons && (
                          <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.5 rounded-full border border-purple-200/80">
                            {comp.buttons.length} Buttons
                          </span>
                        )}
                      </div>
                      {comp.text && (
                        <p className="text-slate-600 font-sans text-xs bg-slate-50 p-2.5 rounded-xl border border-slate-100 whitespace-pre-line">
                          {comp.text}
                        </p>
                      )}
                      {comp.buttons && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                          {comp.buttons.map((b, bIdx) => (
                            <div key={bIdx} className="p-2 rounded-lg bg-slate-50 border border-slate-100 text-[11px] text-slate-700 flex items-center justify-between">
                              <span className="font-semibold truncate">{b.text}</span>
                              <span className="text-[9.5px] font-mono text-slate-400 uppercase">{b.type}</span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            /* Meta JSON Payload View */
            <div className="bg-slate-900 text-emerald-400 p-4 rounded-2xl font-mono text-xs overflow-x-auto max-h-[420px] shadow-inner">
              <pre>{JSON.stringify(template, null, 2)}</pre>
            </div>
          )}
        </div>

        {/* 5. Bottom Actions Footer */}
        <div className="pt-3 border-t border-slate-200/80 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleCopy(template.name, "template name")}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer shadow-2xs"
            >
              Copy Name
            </button>
            <button
              type="button"
              onClick={() => handleCopy(JSON.stringify(template, null, 2), "JSON payload")}
              className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer shadow-2xs"
            >
              Copy JSON
            </button>
          </div>

          <div className="flex items-center gap-2">
            {onDeleteRequest && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onDeleteRequest(template);
                }}
                className="px-3 py-1.5 text-xs font-semibold rounded-xl border border-red-200 text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
              >
                Delete Template
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 text-xs font-semibold rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 transition-colors cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
