"use client";

import React, { useState, useMemo, useTransition } from "react";
import {
  type MetaTemplate,
  getTemplatePreviewBodyText,
} from "@/lib/meta/templates";
import {
  getTemplatesAction,
  deleteTemplateAction,
} from "@/app/(dashboard)/templates/actions";
import TemplateCard from "./TemplateCard";
import TemplatePreviewModal from "./TemplatePreviewModal";
import CreateTemplateModal from "./CreateTemplateModal";
import DeleteTemplateModal from "./DeleteTemplateModal";

interface TemplatesClientProps {
  initialTemplates: MetaTemplate[];
  wabaId?: string;
  wabaName?: string;
  error?: string | null;
}

export default function TemplatesClient({
  initialTemplates,
  wabaId,
  wabaName,
  error: initialError,
}: TemplatesClientProps) {
  const [templates, setTemplates] = useState<MetaTemplate[]>(initialTemplates);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");

  // Modals state
  const [selectedTemplate, setSelectedTemplate] = useState<MetaTemplate | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [templateToDelete, setTemplateToDelete] = useState<MetaTemplate | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Alerts
  const [errorMessage, setErrorMessage] = useState<string | null>(initialError || null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Sync templates
  const handleSync = () => {
    setErrorMessage(null);
    setSuccessMessage(null);
    startTransition(async () => {
      const res = await getTemplatesAction();
      if (res.success && res.data) {
        setTemplates(res.data);
        setSuccessMessage(`Successfully synchronized ${res.data.length} template(s).`);
        setTimeout(() => setSuccessMessage(null), 4000);
      } else {
        setErrorMessage(res.error || "Failed to sync templates.");
      }
    });
  };

  // Open Delete Modal
  const handleRequestDelete = (template: MetaTemplate) => {
    setTemplateToDelete(template);
  };

  // Confirm Delete
  const handleConfirmDelete = async () => {
    if (!templateToDelete) return;

    setIsDeleting(true);
    setErrorMessage(null);
    setSuccessMessage(null);

    const res = await deleteTemplateAction(templateToDelete.name);
    setIsDeleting(false);

    if (res.success) {
      const deletedName = templateToDelete.name;
      setTemplates((prev) => prev.filter((t) => t.name !== deletedName));
      setTemplateToDelete(null);
      setSuccessMessage(`Template "${deletedName}" was deleted successfully.`);
      setTimeout(() => setSuccessMessage(null), 4000);
    } else {
      setErrorMessage(res.error || `Failed to delete template "${templateToDelete.name}".`);
    }
  };

  // Handle successful creation
  const handleCreateSuccess = (msg: string) => {
    setSuccessMessage(msg);
    setTimeout(() => setSuccessMessage(null), 5000);
    // Reload templates
    handleSync();
  };

  // Extract unique languages
  const availableLanguages = useMemo(() => {
    const langs = new Set<string>();
    templates.forEach((t) => {
      if (t.language) langs.add(t.language);
    });
    return Array.from(langs).sort();
  }, [templates]);

  // Key metrics calculated from live templates
  const metrics = useMemo(() => {
    const total = templates.length;
    const approved = templates.filter(
      (t) => t.status?.toUpperCase() === "APPROVED"
    ).length;
    const pending = templates.filter((t) =>
      ["PENDING", "IN_APPEAL"].includes(t.status?.toUpperCase())
    ).length;
    const rejected = templates.filter(
      (t) => t.status?.toUpperCase() === "REJECTED"
    ).length;

    return { total, approved, pending, rejected };
  }, [templates]);

  // Search & Filter
  const filteredTemplates = useMemo(() => {
    return templates.filter((t) => {
      const q = searchQuery.toLowerCase().trim();
      const previewBody = getTemplatePreviewBodyText(t).toLowerCase();
      const matchesSearch =
        !q ||
        t.name.toLowerCase().includes(q) ||
        previewBody.includes(q) ||
        t.category?.toLowerCase().includes(q) ||
        t.id.includes(q);

      if (!matchesSearch) return false;

      // Status Filter
      if (statusFilter !== "all") {
        const s = t.status?.toUpperCase();
        if (statusFilter === "approved" && s !== "APPROVED") return false;
        if (statusFilter === "pending" && !["PENDING", "IN_APPEAL"].includes(s))
          return false;
        if (statusFilter === "rejected" && s !== "REJECTED") return false;
        if (statusFilter === "paused" && s !== "PAUSED") return false;
      }

      // Category Filter
      if (categoryFilter !== "all") {
        if (t.category?.toUpperCase() !== categoryFilter.toUpperCase())
          return false;
      }

      // Language Filter
      if (languageFilter !== "all") {
        if (t.language !== languageFilter) return false;
      }

      return true;
    });
  }, [templates, searchQuery, statusFilter, categoryFilter, languageFilter]);

  return (
    <div className="space-y-4">
      {/* 1. Top Header Card */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-bold text-emerald-950 tracking-tight">
              Message Templates
            </h1>
            <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-50 border border-emerald-200 text-emerald-800 tracking-wide">
              WhatsApp Business Templates
            </span>
            {wabaId && (
              <span className="font-mono text-[11px] text-slate-500 font-medium">
                WABA: {wabaId}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-600 mt-1 font-normal leading-relaxed">
            Create, view, preview, and manage verified WhatsApp Business notification templates.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 flex-wrap">
          {/* Sync Templates button */}
          <button
            type="button"
            onClick={handleSync}
            disabled={isPending}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 hover:border-slate-300 transition-all shadow-2xs cursor-pointer disabled:opacity-60"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className={`w-3.5 h-3.5 text-slate-600 ${isPending ? "animate-spin" : ""}`}
            >
              <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
            </svg>
            <span>{isPending ? "Syncing..." : "Sync Templates"}</span>
          </button>

          {/* Create Template button (Opens Modal) */}
          <button
            type="button"
            onClick={() => setIsCreateModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#075e54] hover:bg-[#064e46] shadow-xs hover:shadow-sm transition-all cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" />
            </svg>
            <span>Create Template</span>
          </button>
        </div>
      </div>

      {/* Alert Messages */}
      {errorMessage && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-800 flex items-start justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-2.5">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-4 h-4 text-red-500 shrink-0 mt-0.5"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16ZM8.28 7.22a.75.75 0 0 0-1.06 1.06L8.94 10l-1.72 1.72a.75.75 0 1 0 1.06 1.06L10 11.06l1.72 1.72a.75.75 0 1 0 1.06-1.06L11.06 10l1.72-1.72a.75.75 0 0 0-1.06-1.06L10 8.94 8.28 7.22Z"
                clipRule="evenodd"
              />
            </svg>
            <div>
              <p className="text-xs font-bold text-red-900 tracking-tight">Template Notice</p>
              <p className="text-xs text-red-700 mt-0.5">{errorMessage}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setErrorMessage(null)}
            className="text-red-500 hover:text-red-800 p-1 rounded-md hover:bg-red-100 transition-colors cursor-pointer"
            aria-label="Dismiss error"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>
      )}

      {successMessage && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-2">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600"></span>
            <p className="text-xs font-semibold text-emerald-900">{successMessage}</p>
          </div>
          <button
            type="button"
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900 p-1 rounded-md hover:bg-emerald-100 transition-colors cursor-pointer"
            aria-label="Dismiss message"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path d="M6.28 5.22a.75.75 0 0 0-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 1 0 1.06 1.06L10 11.06l3.72 3.72a.75.75 0 1 0 1.06-1.06L11.06 10l3.72-3.72a.75.75 0 0 0-1.06-1.06L10 8.94 6.28 5.22z" />
            </svg>
          </button>
        </div>
      )}

      {/* 2. Four Metric Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Card 1: Total Templates */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider">Total Templates</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4 text-slate-400"
            >
              <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
              <polyline points="14 2 14 8 20 8" />
            </svg>
          </div>
          <div className="my-2">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-950 tracking-tight font-mono">
              {metrics.total}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">WhatsApp Account</span>
        </div>

        {/* Card 2: Approved */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">Approved</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              className="w-4 h-4 text-emerald-600"
            >
              <circle cx="10" cy="10" r="8" />
              <path d="m7 10 2 2 4-4" />
            </svg>
          </div>
          <div className="my-2">
            <span className="text-2xl sm:text-3xl font-bold text-emerald-700 tracking-tight font-mono">
              {metrics.approved}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">Ready to broadcast</span>
        </div>

        {/* Card 3: Pending Review */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-amber-700 uppercase tracking-wider">Pending Review</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4 text-amber-600"
            >
              <circle cx="12" cy="12" r="10" />
              <polyline points="12 6 12 12 16 14" />
            </svg>
          </div>
          <div className="my-2">
            <span className="text-2xl sm:text-3xl font-bold text-amber-700 tracking-tight font-mono">
              {metrics.pending}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">In review</span>
        </div>

        {/* Card 4: Rejected */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-semibold text-red-700 uppercase tracking-wider">Rejected</span>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-4 h-4 text-red-600"
            >
              <circle cx="12" cy="12" r="10" />
              <line x1="15" y1="9" x2="9" y2="15" />
              <line x1="9" y1="9" x2="15" y2="15" />
            </svg>
          </div>
          <div className="my-2">
            <span className="text-2xl sm:text-3xl font-bold text-red-600 tracking-tight font-mono">
              {metrics.rejected}
            </span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">Requires modification</span>
        </div>
      </div>

      {/* 3. Search & Filter Bar */}
      <div className="bg-white rounded-xl border border-slate-200 p-3 shadow-2xs flex flex-col sm:flex-row items-center gap-2.5">
        {/* Search */}
        <div className="relative flex-1 w-full">
          <span className="absolute inset-y-0 left-3 flex items-center text-slate-400 pointer-events-none">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path
                fillRule="evenodd"
                d="M9 3.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11ZM2 9a7 7 0 1 1 12.452 4.391l3.328 3.329a.75.75 0 1 1-1.06 1.06l-3.329-3.328A7 7 0 0 1 2 9Z"
                clipRule="evenodd"
              />
            </svg>
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search template name, ID, or text..."
            className="w-full pl-8 pr-4 py-1.5 text-xs rounded-lg bg-white border border-slate-200 text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 transition-all"
          />
        </div>

        {/* Status Dropdown */}
        <div className="relative w-full sm:w-auto min-w-[105px]">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-1.5 pr-7 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 appearance-none cursor-pointer"
          >
            <option value="all">All Statuses</option>
            <option value="approved">Approved</option>
            <option value="pending">Pending</option>
            <option value="rejected">Rejected</option>
            <option value="paused">Paused</option>
          </select>
          <span className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 pointer-events-none">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3 h-3"
            >
              <path
                fillRule="evenodd"
                d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
                clipRule="evenodd"
              />
            </svg>
          </span>
        </div>

        {/* Category Dropdown */}
        <div className="relative w-full sm:w-auto min-w-[115px]">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-1.5 pr-7 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 appearance-none cursor-pointer"
          >
            <option value="all">All Categories</option>
            <option value="marketing">Marketing</option>
            <option value="utility">Utility</option>
            <option value="authentication">Authentication</option>
          </select>
          <span className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 pointer-events-none">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3 h-3"
            >
              <path
                fillRule="evenodd"
                d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
                clipRule="evenodd"
              />
            </svg>
          </span>
        </div>

        {/* Language Dropdown */}
        <div className="relative w-full sm:w-auto min-w-[105px]">
          <select
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="w-full sm:w-auto px-3 py-1.5 pr-7 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600 appearance-none cursor-pointer"
          >
            <option value="all">All Languages</option>
            {availableLanguages.map((lang) => (
              <option key={lang} value={lang}>
                {lang}
              </option>
            ))}
          </select>
          <span className="absolute inset-y-0 right-2.5 flex items-center text-slate-400 pointer-events-none">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3 h-3"
            >
              <path
                fillRule="evenodd"
                d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06Z"
                clipRule="evenodd"
              />
            </svg>
          </span>
        </div>

        {/* View Mode Toggle (Grid vs Table) */}
        <div className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200 shrink-0">
          <button
            type="button"
            onClick={() => setViewMode("grid")}
            className={`p-1.5 rounded-md transition-all cursor-pointer ${
              viewMode === "grid"
                ? "bg-white text-emerald-950 shadow-2xs font-bold"
                : "text-slate-400 hover:text-slate-700"
            }`}
            title="Card Grid View"
            aria-label="Grid view"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path
                fillRule="evenodd"
                d="M4.25 2A2.25 2.25 0 0 0 2 4.25v2.5A2.25 2.25 0 0 0 4.25 9h2.5A2.25 2.25 0 0 0 9 6.75v-2.5A2.25 2.25 0 0 0 6.75 2h-2.5Zm0 9A2.25 2.25 0 0 0 2 13.25v2.5A2.25 2.25 0 0 0 4.25 18h2.5A2.25 2.25 0 0 0 9 15.75v-2.5A2.25 2.25 0 0 0 6.75 11h-2.5Zm9-9A2.25 2.25 0 0 0 11 4.25v2.5A2.25 2.25 0 0 0 13.25 9h2.5A2.25 2.25 0 0 0 18 6.75v-2.5A2.25 2.25 0 0 0 15.75 2h-2.5Zm0 9A2.25 2.25 0 0 0 11 13.25v2.5A2.25 2.25 0 0 0 13.25 18h2.5A2.25 2.25 0 0 0 18 15.75v-2.5A2.25 2.25 0 0 0 15.75 11h-2.5Z"
                clipRule="evenodd"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`p-1.5 rounded-md transition-all cursor-pointer ${
              viewMode === "table"
                ? "bg-white text-emerald-950 shadow-2xs font-bold"
                : "text-slate-400 hover:text-slate-700"
            }`}
            title="List Table View"
            aria-label="Table view"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path
                fillRule="evenodd"
                d="M2 4.75A.75.75 0 0 1 2.75 4h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 4.75ZM2 10a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75A.75.75 0 0 1 2 10Zm0 5.25a.75.75 0 0 1 .75-.75h14.5a.75.75 0 0 1 0 1.5H2.75a.75.75 0 0 1-.75-.75Z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* 4. Display Templates: Grid or Table View */}
      {filteredTemplates.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 p-10 text-center shadow-2xs space-y-3.5">
          <div className="h-14 w-14 mx-auto rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="w-7 h-7"
            >
              <rect width="18" height="7" x="3" y="3" rx="1" />
              <rect width="9" height="7" x="3" y="14" rx="1" />
              <rect width="5" height="7" x="16" y="14" rx="1" />
            </svg>
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-bold text-emerald-950 tracking-tight">
              {templates.length === 0
                ? "No WhatsApp Templates Found"
                : "No matching templates found"}
            </h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto font-normal leading-relaxed">
              {templates.length === 0
                ? "Create your first WhatsApp message template or synchronize existing templates from your WhatsApp Business Account."
                : "Try adjusting your search terms or filters to find what you're looking for."}
            </p>
          </div>
          <div className="pt-2 flex items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsCreateModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-white bg-[#075e54] hover:bg-[#064e46] shadow-xs hover:shadow-sm transition-all cursor-pointer"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5"
              >
                <path d="M10.75 4.75a.75.75 0 0 0-1.5 0v4.5h-4.5a.75.75 0 0 0 0 1.5h4.5v4.5a.75.75 0 0 0 1.5 0v-4.5h4.5a.75.75 0 0 0 0-1.5h-4.5v-4.5Z" />
              </svg>
              <span>Create Template</span>
            </button>
            <button
              type="button"
              onClick={handleSync}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 transition-all cursor-pointer shadow-2xs"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 20 20"
                fill="currentColor"
                className="w-3.5 h-3.5 text-slate-500"
              >
                <path
                  fillRule="evenodd"
                  d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.31V15a.75.75 0 0 1-1.5 0v-3.25A.75.75 0 0 1 5 11h3.25a.75.75 0 0 1 0 1.5H6.837l.26.26a4 4 0 1 0 6.69-2.072.75.75 0 1 1 1.525.736ZM4.688 8.576a5.5 5.5 0 0 1 9.201-2.466l.312.31V5a.75.75 0 0 1 1.5 0v3.25a.75.75 0 0 1-.75.75H11.75a.75.75 0 0 1 0-1.5h1.413l-.26-.26a4 4 0 1 0-6.69 2.072.75.75 0 1 1-1.525-.736Z"
                  clipRule="evenodd"
                />
              </svg>
              <span>Sync Templates</span>
            </button>
          </div>
        </div>
      ) : viewMode === "grid" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTemplates.map((template) => (
            <TemplateCard
              key={template.id || template.name}
              template={template}
              onPreview={(tpl) => setSelectedTemplate(tpl)}
              onDelete={handleRequestDelete}
            />
          ))}
        </div>
      ) : (
        /* Table View */
        <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold uppercase tracking-wider text-[10px]">
                <tr>
                  <th className="py-2.5 px-4">Template Name</th>
                  <th className="py-2.5 px-4">Category</th>
                  <th className="py-2.5 px-4">Language</th>
                  <th className="py-2.5 px-4">Status</th>
                  <th className="py-2.5 px-4">Components</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTemplates.map((tpl) => {
                  const bodyComp = tpl.components?.find((c) => c.type === "BODY");
                  const headerComp = tpl.components?.find((c) => c.type === "HEADER");
                  const buttonsComp = tpl.components?.find((c) => c.type === "BUTTONS");
                  const btnCount = buttonsComp?.buttons?.length || 0;

                  return (
                    <tr
                      key={tpl.id || tpl.name}
                      className="hover:bg-slate-50/70 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="font-bold text-emerald-950 tracking-tight text-xs">{tpl.name}</div>
                        <div className="text-[11px] text-slate-500 font-sans truncate max-w-xs leading-snug">
                          {getTemplatePreviewBodyText(tpl)}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-semibold px-2 py-0.5 rounded-md uppercase tracking-wider ${
                            tpl.category === "MARKETING"
                              ? "bg-purple-50 text-purple-700 border border-purple-200"
                              : tpl.category === "UTILITY"
                              ? "bg-blue-50 text-blue-700 border border-blue-200"
                              : tpl.category === "AUTHENTICATION"
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : "bg-slate-50 text-slate-700 border border-slate-200"
                          }`}
                        >
                          {tpl.category}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-mono font-medium text-slate-600">
                        {tpl.language}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full inline-flex items-center gap-1.5 ${
                            tpl.status === "APPROVED"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : tpl.status === "PENDING"
                              ? "bg-amber-50 text-amber-700 border border-amber-200"
                              : tpl.status === "REJECTED"
                              ? "bg-red-50 text-red-700 border border-red-200"
                              : "bg-slate-100 text-slate-600 border border-slate-200"
                          }`}
                        >
                          <span
                            className={`h-1.5 w-1.5 rounded-full ${
                              tpl.status === "APPROVED"
                                ? "bg-emerald-500"
                                : tpl.status === "PENDING"
                                ? "bg-amber-500"
                                : tpl.status === "REJECTED"
                                ? "bg-red-500"
                                : "bg-slate-400"
                            }`}
                          ></span>
                          <span>{tpl.status}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {headerComp && (
                            <span className="text-[10px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-medium border border-slate-200/60">
                              {headerComp.format || "TEXT"}
                            </span>
                          )}
                          {buttonsComp?.buttons?.some((b) => b.type === "OTP") ? (
                            <span className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.5 rounded font-mono font-bold">
                              OTP ({buttonsComp.buttons.find((b) => b.type === "OTP")?.otp_type || "CODE"})
                            </span>
                          ) : btnCount > 0 ? (
                            <span className="text-[10px] bg-purple-50 text-purple-700 px-1.5 py-0.5 rounded font-medium border border-purple-200/60">
                              {btnCount} {btnCount === 1 ? "Btn" : "Btns"}
                            </span>
                          ) : null}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedTemplate(tpl)}
                            className="px-2.5 py-1 text-xs font-semibold rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 transition-colors cursor-pointer shadow-2xs hover:border-slate-300"
                          >
                            Preview
                          </button>
                          <button
                            type="button"
                            onClick={() => handleRequestDelete(tpl)}
                            className="p-1 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                            title="Delete template"
                            aria-label="Delete template"
                          >
                            <svg
                              xmlns="http://www.w3.org/2000/svg"
                              viewBox="0 0 20 20"
                              fill="currentColor"
                              className="w-4 h-4"
                            >
                              <path
                                fillRule="evenodd"
                                d="M8.75 1A2.75 2.75 0 0 0 6 3.75v.443c-.795.077-1.584.176-2.365.298a.75.75 0 1 0 .23 1.482l.149-.022.841 10.518A2.75 2.75 0 0 0 7.596 19h4.807a2.75 2.75 0 0 0 2.742-2.53l.841-10.52.149.023a.75.75 0 0 0 .23-1.482A41.03 41.03 0 0 0 14 4.193V3.75A2.75 2.75 0 0 0 11.25 1h-2.5ZM10 4c.84 0 1.673.025 2.5.075V3.75c0-.69-.56-1.25-1.25-1.25h-2.5c-.69 0-1.25.56-1.25 1.25v.325C8.327 4.025 9.16 4 10 4ZM8.58 7.72a.75.75 0 0 1 .75.75v7a.75.75 0 0 1-1.5 0v-7a.75.75 0 0 1 .75-.75Zm3.34 0a.75.75 0 0 1 .75.75v7a.75.75 0 0 1-1.5 0v-7a.75.75 0 0 1 .75-.75Z"
                                clipRule="evenodd"
                              />
                            </svg>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 5. Create Template Studio Modal */}
      <CreateTemplateModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={handleCreateSuccess}
      />

      {/* 6. Delete Template Confirmation Modal */}
      <DeleteTemplateModal
        isOpen={Boolean(templateToDelete)}
        onClose={() => setTemplateToDelete(null)}
        onConfirm={handleConfirmDelete}
        template={templateToDelete}
        isDeleting={isDeleting}
      />

      {/* 7. Interactive WhatsApp Template Preview Modal */}
      <TemplatePreviewModal
        isOpen={Boolean(selectedTemplate)}
        onClose={() => setSelectedTemplate(null)}
        template={selectedTemplate}
        onDeleteRequest={handleRequestDelete}
      />
    </div>
  );
}
