"use client";

import React, { useState, useEffect, useMemo } from "react";
import { getTemplatesAction } from "@/app/(dashboard)/templates/actions";
import { getMediasAction, uploadMediaAction } from "@/app/(dashboard)/medias/actions";
import { type Media } from "@/lib/db/schema";
import {
  type MetaTemplate,
  getTemplateHeader,
  getTemplateBody,
  getTemplateFooter,
  getTemplateButtons,
  extractTemplateVariables,
} from "@/lib/meta/templates";
import { ConversationItemData, formatDisplayPhoneNumber } from "./types";

interface TemplateSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendTemplate: (templateData: {
    templateName: string;
    languageCode: string;
    components: Array<Record<string, unknown>>;
    resolvedText?: string;
  }) => Promise<void>;
  conversation?: ConversationItemData;
}

export const TemplateSelectorModal: React.FC<TemplateSelectorModalProps> = ({
  isOpen,
  onClose,
  onSendTemplate,
  conversation,
}) => {
  const [templates, setTemplates] = useState<MetaTemplate[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTemplate, setSelectedTemplate] = useState<MetaTemplate | null>(null);
  const [headerVariables, setHeaderVariables] = useState<Record<string, string>>({});
  const [bodyVariables, setBodyVariables] = useState<Record<string, string>>({});
  const [headerMediaUrl, setHeaderMediaUrl] = useState<string>("");
  const [userMedias, setUserMedias] = useState<Media[]>([]);
  const [loadingMedias, setLoadingMedias] = useState(false);
  const [mediaSearch, setMediaSearch] = useState("");
  const [mediaTab, setMediaTab] = useState<"library" | "custom">("library");
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [mediaUploadError, setMediaUploadError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("ALL");

  // Load approved templates and user medias on open
  useEffect(() => {
    if (!isOpen) return;

    let mounted = true;
    async function loadInitialData() {
      setLoading(true);
      setError(null);
      setLoadingMedias(true);
      try {
        const [templatesRes, mediasRes] = await Promise.all([
          getTemplatesAction(100),
          getMediasAction(),
        ]);

        if (!mounted) return;

        if (templatesRes.success && templatesRes.data) {
          // Filter to approved templates only
          const approved = templatesRes.data.filter(
            (t) => t.status?.toUpperCase() === "APPROVED"
          );
          setTemplates(approved);
          if (approved.length > 0) {
            setSelectedTemplate(approved[0]);
          }
        } else {
          setError(templatesRes.error || "Failed to load templates.");
        }

        if (mediasRes.success && mediasRes.data) {
          setUserMedias(mediasRes.data);
        }
      } catch (err) {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Failed to load data.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
          setLoadingMedias(false);
        }
      }
    }

    loadInitialData();

    return () => {
      mounted = false;
    };
  }, [isOpen]);

  // Extract components of currently selected template
  const header = useMemo(
    () => (selectedTemplate ? getTemplateHeader(selectedTemplate) : undefined),
    [selectedTemplate]
  );
  const body = useMemo(
    () => (selectedTemplate ? getTemplateBody(selectedTemplate) : undefined),
    [selectedTemplate]
  );
  const footer = useMemo(
    () => (selectedTemplate ? getTemplateFooter(selectedTemplate) : undefined),
    [selectedTemplate]
  );
  const buttons = useMemo(
    () => (selectedTemplate ? getTemplateButtons(selectedTemplate) : []),
    [selectedTemplate]
  );

  const headerVars = useMemo(
    () => (header?.format === "TEXT" ? extractTemplateVariables(header?.text) : []),
    [header]
  );
  const bodyVars = useMemo(
    () => extractTemplateVariables(body?.text),
    [body]
  );

  // Initialize variables & media selection when selected template changes
  useEffect(() => {
    if (!selectedTemplate) {
      setHeaderVariables({});
      setBodyVariables({});
      setHeaderMediaUrl("");
      setSelectedMediaId(null);
      return;
    }

    const contactName = conversation?.contactName?.trim() || "";

    // Header variables
    const initHeader: Record<string, string> = {};
    const exampleHeader = header?.example?.header_text || [];
    headerVars.forEach((v, idx) => {
      if ((v === "1" || v.toLowerCase() === "name") && contactName) {
        initHeader[v] = contactName;
      } else if (exampleHeader[idx]) {
        initHeader[v] = exampleHeader[idx];
      } else {
        initHeader[v] = "";
      }
    });
    setHeaderVariables(initHeader);

    // Body variables
    const initBody: Record<string, string> = {};
    const exampleBody = body?.example?.body_text?.[0] || [];
    bodyVars.forEach((v, idx) => {
      if ((v === "1" || v.toLowerCase() === "name") && contactName) {
        initBody[v] = contactName;
      } else if (exampleBody[idx]) {
        initBody[v] = exampleBody[idx];
      } else {
        initBody[v] = "";
      }
    });
    setBodyVariables(initBody);

    // Auto-select available image if header is IMAGE
    if (header?.format === "IMAGE") {
      const availableImages = userMedias.filter((m) => m.mimeType.startsWith("image/"));
      if (availableImages.length > 0) {
        setSelectedMediaId(availableImages[0].id);
        setHeaderMediaUrl(`/api/medias/${availableImages[0].filename}`);
      } else {
        setSelectedMediaId(null);
        setHeaderMediaUrl("");
      }
    } else if (header?.format === "VIDEO") {
      const availableVideos = userMedias.filter((m) => m.mimeType.startsWith("video/"));
      if (availableVideos.length > 0) {
        setSelectedMediaId(availableVideos[0].id);
        setHeaderMediaUrl(`/api/medias/${availableVideos[0].filename}`);
      } else {
        setSelectedMediaId(null);
        setHeaderMediaUrl("");
      }
    } else if (header?.format === "DOCUMENT") {
      const availableDocs = userMedias.filter(
        (m) => !m.mimeType.startsWith("image/") && !m.mimeType.startsWith("video/")
      );
      if (availableDocs.length > 0) {
        setSelectedMediaId(availableDocs[0].id);
        setHeaderMediaUrl(`/api/medias/${availableDocs[0].filename}`);
      } else {
        setSelectedMediaId(null);
        setHeaderMediaUrl("");
      }
    } else {
      setSelectedMediaId(null);
      setHeaderMediaUrl("");
    }
  }, [selectedTemplate, header, headerVars, body, bodyVars, conversation, userMedias]);

  // If userMedias loads after template selection, auto-select first matching media if not yet set
  useEffect(() => {
    if (!header || !header.format || header.format === "TEXT") return;
    if (headerMediaUrl && selectedMediaId) return;

    if (header.format === "IMAGE") {
      const availableImages = userMedias.filter((m) => m.mimeType.startsWith("image/"));
      if (availableImages.length > 0 && !headerMediaUrl) {
        setSelectedMediaId(availableImages[0].id);
        setHeaderMediaUrl(`/api/medias/${availableImages[0].filename}`);
      }
    }
  }, [userMedias, header, headerMediaUrl, selectedMediaId]);

  // Format file size helper
  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`;
  };

  // Direct upload handler
  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingMedia(true);
    setMediaUploadError(null);

    const formData = new FormData();
    formData.append("files", file);

    try {
      const res = await uploadMediaAction(formData);
      if (res.success && res.data && res.data.length > 0) {
        const uploaded = res.data[0];
        setUserMedias((prev) => [uploaded, ...prev]);
        setSelectedMediaId(uploaded.id);
        setHeaderMediaUrl(`/api/medias/${uploaded.filename}`);
        setMediaTab("library");
      } else {
        setMediaUploadError(res.error || "Failed to upload media file.");
      }
    } catch (err) {
      setMediaUploadError(err instanceof Error ? err.message : "Error uploading file.");
    } finally {
      setUploadingMedia(false);
      e.target.value = "";
    }
  };

  // Filter user medias matching current header format and search term
  const relevantMedias = useMemo(() => {
    if (!header || !header.format) return [];
    let items = userMedias;
    if (header.format === "IMAGE") {
      items = items.filter((m) => m.mimeType.startsWith("image/"));
    } else if (header.format === "VIDEO") {
      items = items.filter((m) => m.mimeType.startsWith("video/"));
    } else if (header.format === "DOCUMENT") {
      items = items.filter(
        (m) => !m.mimeType.startsWith("image/") && !m.mimeType.startsWith("video/")
      );
    }

    if (mediaSearch.trim()) {
      const q = mediaSearch.toLowerCase().trim();
      items = items.filter((m) => m.filename.toLowerCase().includes(q));
    }
    return items;
  }, [userMedias, header, mediaSearch]);

  const selectedMedia = useMemo(() => {
    if (selectedMediaId) {
      return userMedias.find((m) => m.id === selectedMediaId);
    }
    if (headerMediaUrl.startsWith("/api/medias/")) {
      const fname = headerMediaUrl.replace("/api/medias/", "");
      return userMedias.find((m) => m.filename === fname);
    }
    return undefined;
  }, [userMedias, selectedMediaId, headerMediaUrl]);

  if (!isOpen) return null;

  // Filter templates by search and category
  const filteredTemplates = templates.filter((t) => {
    const matchesSearch =
      t.name?.toLowerCase().includes(search.toLowerCase()) ||
      t.category?.toLowerCase().includes(search.toLowerCase());
    const matchesCategory =
      categoryFilter === "ALL" ||
      t.category?.toUpperCase() === categoryFilter.toUpperCase();
    return matchesSearch && matchesCategory;
  });

  // Calculate variable counts & media validation
  const totalVarsCount = headerVars.length + bodyVars.length;
  const configuredVarsCount =
    Object.values(headerVariables).filter(Boolean).length +
    Object.values(bodyVariables).filter(Boolean).length;
  const hasMissingVariables = configuredVarsCount < totalVarsCount;
  const hasMissingImage = Boolean(header && header.format && header.format !== "TEXT" && !headerMediaUrl.trim());

  // Quick insertion helpers
  const todayFormatted = new Date().toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const timeFormatted = new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  // Build resolved live text for preview & database storage
  const getResolvedHeaderText = () => {
    if (!header || header.format !== "TEXT") return "";
    let text = header.text || "";
    headerVars.forEach((v) => {
      const val = headerVariables[v];
      const regex = new RegExp(`\\{\\{\\s*${v}\\s*\\}\\}`, "g");
      text = text.replace(regex, val ? val : `{{${v}}}`);
    });
    return text;
  };

  const getResolvedBodyText = () => {
    if (!body) return "";
    let text = body.text || "";
    bodyVars.forEach((v) => {
      const val = bodyVariables[v];
      const regex = new RegExp(`\\{\\{\\s*${v}\\s*\\}\\}`, "g");
      text = text.replace(regex, val ? val : `{{${v}}}`);
    });
    return text;
  };

  const handleSend = async () => {
    if (!selectedTemplate) return;

    setSending(true);
    try {
      const components: Array<Record<string, unknown>> = [];

      // 1. Header parameters
      if (header?.format === "TEXT" && headerVars.length > 0) {
        components.push({
          type: "header",
          parameters: headerVars.map((v) => ({
            type: "text",
            text: headerVariables[v] || "Customer",
          })),
        });
      } else if (header?.format === "IMAGE" && headerMediaUrl.trim()) {
        components.push({
          type: "header",
          parameters: [
            {
              type: "image",
              image: { link: headerMediaUrl.trim() },
            },
          ],
        });
      } else if (header?.format === "DOCUMENT" && headerMediaUrl.trim()) {
        const docFilename = selectedMedia?.filename || "document.pdf";
        components.push({
          type: "header",
          parameters: [
            {
              type: "document",
              document: {
                link: headerMediaUrl.trim(),
                filename: docFilename,
              },
            },
          ],
        });
      } else if (header?.format === "VIDEO" && headerMediaUrl.trim()) {
        components.push({
          type: "header",
          parameters: [
            {
              type: "video",
              video: { link: headerMediaUrl.trim() },
            },
          ],
        });
      }

      // 2. Body parameters
      if (bodyVars.length > 0) {
        components.push({
          type: "body",
          parameters: bodyVars.map((v) => ({
            type: "text",
            text: bodyVariables[v] || "Customer",
          })),
        });
      }

      // Resolved human-readable representation
      const headerPart = getResolvedHeaderText();
      const bodyPart = getResolvedBodyText();
      const footerPart = footer?.text ? `\n\n_${footer.text}_` : "";
      const fullResolved = `${headerPart ? `*${headerPart}*\n\n` : ""}${bodyPart}${footerPart}`;

      await onSendTemplate({
        templateName: selectedTemplate.name,
        languageCode: selectedTemplate.language || "en_US",
        components,
        resolvedText: fullResolved.trim(),
      });

      onClose();
    } catch (err) {
      console.error("[Template Send Error]:", err);
    } finally {
      setSending(false);
    }
  };

  // Helper to render text with highlighted dynamic variable tokens
  const renderHighlightedText = (
    templateText: string,
    varValues: Record<string, string>,
    isHeader: boolean = false
  ) => {
    if (!templateText) return null;
    const parts = templateText.split(/(\{\{\s*[a-zA-Z0-9_-]+\s*\}\})/g);

    return parts.map((part, i) => {
      const match = part.match(/^\{\{\s*([a-zA-Z0-9_-]+)\s*\}\}$/);
      if (match) {
        const varKey = match[1];
        const val = varValues[varKey];
        if (val) {
          return (
            <span
              key={i}
              className="inline-block px-1.5 py-0.2 mx-0.5 rounded font-semibold text-emerald-900 bg-emerald-100/90 border border-emerald-300 shadow-2xs transition-all animate-fadeIn"
              title={`Variable {{${varKey}}}`}
            >
              {val}
            </span>
          );
        }
        return (
          <span
            key={i}
            className="inline-block px-1.5 py-0.2 mx-0.5 rounded font-mono text-[11px] font-semibold text-amber-800 bg-amber-100 border border-dashed border-amber-300 transition-all"
            title={`Variable {{${varKey}}} is empty`}
          >
            {`{{${varKey}}}`}
          </span>
        );
      }
      return <React.Fragment key={i}>{part}</React.Fragment>;
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-900/50 backdrop-blur-xs animate-fadeIn">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-4xl overflow-hidden flex flex-col max-h-[92vh] border border-slate-200">
        {/* Modal Top Header */}
        <div className="px-5 py-3.5 bg-gradient-to-r from-[#075E54] to-[#128C7E] text-white flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm sm:text-base text-white">
                  Send WhatsApp Template
                </h3>
                <span className="px-2 py-0.5 text-[10px] font-bold uppercase rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  Bypasses 24h Window
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Configure dynamic template variables and verify the live message preview.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer transition-colors"
            title="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Modal Main Body: Split Layout */}
        <div className="flex-1 overflow-y-auto flex flex-col md:flex-row divide-y md:divide-y-0 md:divide-x divide-slate-200 bg-slate-50">
          {/* Left Column: Template Selection & Variables Configuration */}
          <div className="flex-1 p-4 sm:p-5 overflow-y-auto space-y-4 bg-white">
            {loading ? (
              <div className="py-16 text-center text-slate-400 text-sm space-y-2">
                <div className="w-8 h-8 mx-auto border-3 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                <p>Loading approved templates from Meta...</p>
              </div>
            ) : error ? (
              <div className="p-4 bg-rose-50 border border-rose-200 text-rose-700 text-sm rounded-xl">
                {error}
              </div>
            ) : templates.length === 0 ? (
              <div className="py-16 text-center text-slate-500 text-sm">
                No approved WhatsApp templates found in your connected account.
              </div>
            ) : (
              <>
                {/* 1. Template Search & Dropdown Selection */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                      Select Template
                    </label>
                    <span className="text-[11px] text-slate-400">
                      {filteredTemplates.length} approved available
                    </span>
                  </div>

                  {/* Search and Category Filter */}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <input
                        type="text"
                        placeholder="Search templates..."
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800"
                      />
                      <svg
                        className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                    </div>

                    <select
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                      className="text-xs px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-slate-700 font-medium cursor-pointer"
                    >
                      <option value="ALL">All Categories</option>
                      <option value="MARKETING">Marketing</option>
                      <option value="UTILITY">Utility</option>
                      <option value="AUTHENTICATION">Auth</option>
                    </select>
                  </div>

                  {/* Template Select Picker */}
                  <select
                    value={selectedTemplate?.name || ""}
                    onChange={(e) => {
                      const found = templates.find((t) => t.name === e.target.value);
                      setSelectedTemplate(found || null);
                    }}
                    className="w-full p-2.5 text-xs font-semibold rounded-xl border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 cursor-pointer shadow-2xs"
                  >
                    {filteredTemplates.map((t) => {
                      const hVars = t.components?.find((c) => c.type === "HEADER")?.text
                        ? extractTemplateVariables(t.components?.find((c) => c.type === "HEADER")?.text)
                        : [];
                      const bVars = extractTemplateVariables(
                        t.components?.find((c) => c.type === "BODY")?.text
                      );
                      const totalVars = hVars.length + bVars.length;

                      return (
                        <option key={t.id || t.name} value={t.name}>
                          {t.name} • {t.category} ({t.language}) {totalVars > 0 ? `• [${totalVars} vars]` : "• [static]"}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {/* 2. Header Media Configuration (IMAGE, VIDEO, DOCUMENT) */}
                {header && header.format && header.format !== "TEXT" && (
                  <div className="p-3.5 sm:p-4 rounded-2xl border border-emerald-200/90 bg-gradient-to-b from-emerald-50/40 via-white to-slate-50/40 shadow-2xs space-y-3">
                    {/* Header bar of the media picker */}
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-1 text-[11px] font-bold uppercase rounded-lg bg-emerald-600 text-white shadow-2xs flex items-center gap-1.5">
                          {header.format === "IMAGE" ? (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                            </svg>
                          ) : (
                            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                            </svg>
                          )}
                          Header {header.format}
                        </span>
                        <span className="text-xs font-bold text-slate-800">
                          Choose {header.format === "IMAGE" ? "Image" : "Media Asset"}
                        </span>
                      </div>

                      {/* Mode Toggle: Media Library vs Custom URL */}
                      <div className="flex bg-slate-100 p-0.5 rounded-xl border border-slate-200 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setMediaTab("library")}
                          className={`px-3 py-1 rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
                            mediaTab === "library"
                              ? "bg-white text-emerald-700 shadow-2xs font-bold"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          <span>From Medias</span>
                          <span
                            className={`px-1.5 py-0.2 rounded-full text-[10px] ${
                              mediaTab === "library"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-slate-200 text-slate-600"
                            }`}
                          >
                            {relevantMedias.length}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setMediaTab("custom")}
                          className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                            mediaTab === "custom"
                              ? "bg-white text-emerald-700 shadow-2xs font-bold"
                              : "text-slate-600 hover:text-slate-900"
                          }`}
                        >
                          Custom URL
                        </button>
                      </div>
                    </div>

                    {/* Content for Media Library Tab */}
                    {mediaTab === "library" && (
                      <div className="space-y-2.5">
                        {/* Search and Upload bar */}
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <input
                              type="text"
                              placeholder={`Search ${header.format.toLowerCase()}s in media library...`}
                              value={mediaSearch}
                              onChange={(e) => setMediaSearch(e.target.value)}
                              className="w-full pl-7 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 placeholder:text-slate-400"
                            />
                            <svg
                              className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                              fill="none"
                              stroke="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                            </svg>
                          </div>

                          {/* Quick Upload Button */}
                          <label className="shrink-0 flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-semibold cursor-pointer transition-colors shadow-2xs">
                            <input
                              type="file"
                              accept={
                                header.format === "IMAGE"
                                  ? "image/*"
                                  : header.format === "VIDEO"
                                  ? "video/*"
                                  : "*/*"
                              }
                              onChange={handleDirectUpload}
                              disabled={uploadingMedia}
                              className="hidden"
                            />
                            {uploadingMedia ? (
                              <>
                                <div className="w-3.5 h-3.5 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                                <span>Uploading...</span>
                              </>
                            ) : (
                              <>
                                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                                </svg>
                                <span>Upload New</span>
                              </>
                            )}
                          </label>
                        </div>

                        {mediaUploadError && (
                          <p className="text-[11px] text-rose-600 font-medium">{mediaUploadError}</p>
                        )}

                        {/* Media Grid */}
                        {loadingMedias ? (
                          <div className="py-8 text-center text-slate-400 text-xs flex items-center justify-center gap-2">
                            <div className="w-4 h-4 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                            <span>Loading media assets...</span>
                          </div>
                        ) : relevantMedias.length === 0 ? (
                          <div className="p-4 rounded-xl border border-dashed border-slate-300 bg-white text-center space-y-2">
                            <div className="w-10 h-10 mx-auto rounded-full bg-slate-100 flex items-center justify-center text-slate-400">
                              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                              </svg>
                            </div>
                            <p className="text-xs font-semibold text-slate-700">
                              No {header.format.toLowerCase()}s found in Medias
                            </p>
                            <p className="text-[11px] text-slate-500">
                              Click &quot;Upload New&quot; above to add an image to your library.
                            </p>
                          </div>
                        ) : (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-52 overflow-y-auto pr-1">
                            {relevantMedias.map((m) => {
                              const isSelected =
                                selectedMediaId === m.id ||
                                headerMediaUrl === `/api/medias/${m.filename}`;
                              const fileUrl = `/api/medias/${m.filename}`;

                              return (
                                <div
                                  key={m.id}
                                  onClick={() => {
                                    setSelectedMediaId(m.id);
                                    setHeaderMediaUrl(fileUrl);
                                  }}
                                  className={`group relative rounded-xl border p-1.5 bg-white transition-all cursor-pointer flex flex-col justify-between ${
                                    isSelected
                                      ? "border-emerald-500 ring-2 ring-emerald-500/25 bg-emerald-50/20 shadow-xs"
                                      : "border-slate-200 hover:border-emerald-300 hover:shadow-2xs"
                                  }`}
                                >
                                  {/* Thumbnail */}
                                  <div className="relative aspect-video rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center">
                                    {m.mimeType.startsWith("image/") ? (
                                      // eslint-disable-next-line @next/next/no-img-element
                                      <img
                                        src={fileUrl}
                                        alt={m.filename}
                                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                                      />
                                    ) : (
                                      <div className="text-[10px] text-slate-500 font-bold uppercase">
                                        {m.mimeType.split("/")[1] || "FILE"}
                                      </div>
                                    )}

                                    {/* Selected Checkmark Badge */}
                                    {isSelected && (
                                      <div className="absolute top-1 right-1 w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-xs">
                                        <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                        </svg>
                                      </div>
                                    )}
                                  </div>

                                  {/* Info */}
                                  <div className="pt-1.5 px-0.5">
                                    <p
                                      className={`text-[11px] font-semibold truncate ${
                                        isSelected ? "text-emerald-950 font-bold" : "text-slate-700"
                                      }`}
                                      title={m.filename}
                                    >
                                      {m.filename}
                                    </p>
                                    <div className="flex items-center justify-between text-[10px] text-slate-400">
                                      <span>{formatFileSize(m.sizeInBytes)}</span>
                                      {isSelected && (
                                        <span className="text-emerald-600 font-bold">Selected</span>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Content for Custom URL Tab */}
                    {mediaTab === "custom" && (
                      <div className="space-y-2">
                        <input
                          type="url"
                          placeholder={`Enter public direct HTTPS ${header.format.toLowerCase()} URL`}
                          value={headerMediaUrl}
                          onChange={(e) => {
                            setSelectedMediaId(null);
                            setHeaderMediaUrl(e.target.value);
                          }}
                          className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800 placeholder:text-slate-400"
                        />
                        <p className="text-[11px] text-slate-500">
                          Direct public HTTPS URL reachable by Meta Cloud API (e.g. hosted on AWS S3, Cloudinary, or public CDN).
                        </p>
                      </div>
                    )}
                  </div>
                )}

                {/* 3. Dynamic Variables Configuration */}
                {totalVarsCount === 0 && (!header || header.format === "TEXT" || !header.format) ? (
                  <div className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/60 text-emerald-800 text-xs flex items-center gap-2.5">
                    <svg className="w-5 h-5 shrink-0 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                    <div>
                      <p className="font-semibold">Static Template</p>
                      <p className="text-[11px] text-emerald-700">
                        This template contains no dynamic parameters. It is ready to send immediately.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                      <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-2">
                        <span>Dynamic Variables</span>
                        <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-slate-100 text-slate-700 border border-slate-200">
                          {configuredVarsCount}/{totalVarsCount} configured
                        </span>
                      </h4>

                      {/* Quick Auto-Fill All Button */}
                      {conversation?.contactName && (
                        <button
                          type="button"
                          onClick={() => {
                            const name = conversation.contactName?.trim() || "";
                            if (headerVars.length > 0) {
                              setHeaderVariables((prev) => ({ ...prev, [headerVars[0]]: name }));
                            }
                            if (bodyVars.length > 0) {
                              setBodyVariables((prev) => ({ ...prev, [bodyVars[0]]: name }));
                            }
                          }}
                          className="text-[11px] text-emerald-700 hover:text-emerald-800 font-semibold flex items-center gap-1 hover:underline cursor-pointer"
                        >
                          Auto-fill Contact Name
                        </button>
                      )}
                    </div>

                    {/* Header Variables */}
                    {headerVars.length > 0 && (
                      <div className="space-y-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Header Variables
                        </span>
                        {headerVars.map((varKey) => (
                          <div key={`header-${varKey}`} className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                {`{{${varKey}}}`}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                Appears in Header
                              </span>
                            </div>
                            <input
                              type="text"
                              placeholder={`Value for header {{${varKey}}}`}
                              value={headerVariables[varKey] || ""}
                              onChange={(e) =>
                                setHeaderVariables({
                                  ...headerVariables,
                                  [varKey]: e.target.value,
                                })
                              }
                              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800"
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Body Variables */}
                    {bodyVars.length > 0 && (
                      <div className="space-y-3 p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                          Body Variables
                        </span>
                        {bodyVars.map((varKey, idx) => (
                          <div key={`body-${varKey}`} className="space-y-1.5">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-mono font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                                {`{{${varKey}}}`}
                              </span>
                              <span className="text-[10px] text-slate-400">
                                Variable #{idx + 1}
                              </span>
                            </div>

                            <input
                              type="text"
                              placeholder={`Enter value for {{${varKey}}}`}
                              value={bodyVariables[varKey] || ""}
                              onChange={(e) =>
                                setBodyVariables({
                                  ...bodyVariables,
                                  [varKey]: e.target.value,
                                })
                              }
                              className="w-full px-3 py-1.5 text-xs rounded-lg border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 text-slate-800"
                            />

                            {/* Quick Insertion Chips */}
                            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                              <span className="text-[10px] text-slate-400 font-medium">
                                Quick Insert:
                              </span>
                              {conversation?.contactName && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBodyVariables({
                                      ...bodyVariables,
                                      [varKey]: conversation.contactName || "",
                                    })
                                  }
                                  className="px-2 py-0.5 text-[10px] rounded-md bg-white hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-200 hover:border-emerald-300 font-medium transition-colors cursor-pointer"
                                >
                                  👤 {conversation.contactName}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setBodyVariables({
                                    ...bodyVariables,
                                    [varKey]: todayFormatted,
                                  })
                                }
                                className="px-2 py-0.5 text-[10px] rounded-md bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 font-medium transition-colors cursor-pointer"
                              >
                                📅 {todayFormatted}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setBodyVariables({
                                    ...bodyVariables,
                                    [varKey]: timeFormatted,
                                  })
                                }
                                className="px-2 py-0.5 text-[10px] rounded-md bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 font-medium transition-colors cursor-pointer"
                              >
                                ⏰ {timeFormatted}
                              </button>
                              {varKey === "2" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBodyVariables({
                                      ...bodyVariables,
                                      [varKey]: `ORD-${Math.floor(10000 + Math.random() * 90000)}`,
                                    })
                                  }
                                  className="px-2 py-0.5 text-[10px] rounded-md bg-white hover:bg-slate-100 text-slate-600 border border-slate-200 font-medium transition-colors cursor-pointer"
                                >
                                  📦 Order Number
                                </button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </>
            )}
          </div>

          {/* Right Column: Live WhatsApp Message Preview Bubble */}
          <div className="w-full md:w-96 lg:w-[26rem] p-4 sm:p-5 flex flex-col justify-between bg-[#efeae2]/60 shrink-0">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Live WhatsApp Preview
                </span>
                <span className="text-[10px] font-semibold text-slate-500 bg-white/80 px-2 py-0.5 rounded-full border border-slate-200">
                  Recipient: +{conversation?.customerPhoneNumber?.replace(/\D/g, "") || "Customer"}
                </span>
              </div>

              {/* Realistic WhatsApp Chat Box */}
              <div className="rounded-2xl p-4 bg-[#efeae2] border border-slate-300/80 shadow-inner min-h-[280px] flex flex-col justify-end">
                {selectedTemplate ? (
                  <div className="bg-[#d9fdd3] rounded-2xl rounded-tr-none p-3.5 shadow-sm text-xs text-slate-900 space-y-2.5 max-w-[95%] ml-auto border border-emerald-200/60 relative animate-fadeIn">
                    {/* Header: Media or Text */}
                    {header && (
                      <div className="border-b border-emerald-200/50 pb-2">
                        {header.format === "IMAGE" ? (
                          <div className="rounded-xl overflow-hidden bg-slate-200 border border-emerald-200/60 aspect-video flex items-center justify-center relative shadow-2xs group">
                            {headerMediaUrl ? (
                              <>
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={headerMediaUrl}
                                  alt="Header Preview"
                                  className="w-full h-full object-cover transition-transform duration-300"
                                  onError={(e) => {
                                    (e.target as HTMLElement).style.display = "none";
                                  }}
                                />
                                {selectedMedia && (
                                  <div className="absolute bottom-1.5 right-1.5 px-2 py-0.5 rounded-md bg-slate-900/75 backdrop-blur-xs text-[10px] text-white font-medium flex items-center gap-1 shadow-xs">
                                    <svg className="w-3 h-3 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                                    </svg>
                                    <span className="truncate max-w-[140px]">{selectedMedia.filename}</span>
                                  </div>
                                )}
                              </>
                            ) : (
                              <div className="text-center text-slate-400 p-4">
                                <svg className="w-8 h-8 mx-auto text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                </svg>
                                <span className="text-[10px] mt-1 block font-medium">Header Image Preview</span>
                                <span className="text-[9px] text-slate-400">Select an image from medias</span>
                              </div>
                            )}
                          </div>
                        ) : header.format === "TEXT" && header.text ? (
                          <h4 className="font-bold text-sm text-slate-900 leading-snug">
                            {renderHighlightedText(header.text, headerVariables, true)}
                          </h4>
                        ) : null}
                      </div>
                    )}

                    {/* Body text with highlighted variables */}
                    <div className="whitespace-pre-wrap leading-relaxed text-slate-800">
                      {body?.text ? (
                        renderHighlightedText(body.text, bodyVariables, false)
                      ) : (
                        <span className="italic text-slate-400">No body text</span>
                      )}
                    </div>

                    {/* Footer text */}
                    {footer?.text && (
                      <p className="text-[10px] text-slate-500 pt-1 border-t border-emerald-200/40 font-medium">
                        {footer.text}
                      </p>
                    )}

                    {/* Message metadata (time & status) */}
                    <div className="flex items-center justify-end gap-1 text-[10px] text-slate-400 pt-0.5 font-medium">
                      <span>{timeFormatted}</span>
                      <span className="text-emerald-700 font-bold">✓✓</span>
                    </div>

                    {/* Buttons List */}
                    {buttons.length > 0 && (
                      <div className="pt-2 border-t border-emerald-200/60 space-y-1.5 -mx-1">
                        {buttons.map((b, idx) => (
                          <div
                            key={idx}
                            className="bg-white/90 hover:bg-white text-emerald-800 font-semibold py-1.5 px-3 rounded-xl border border-emerald-200 text-center text-[11px] shadow-2xs flex items-center justify-center gap-1.5"
                          >
                            {b.type === "URL" ? (
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                              </svg>
                            ) : b.type === "PHONE_NUMBER" ? (
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
                              </svg>
                            ) : (
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
                              </svg>
                            )}
                            <span>{b.text}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="text-center text-slate-400 py-12 text-xs">
                    Select a template to view the preview
                  </div>
                )}
              </div>
            </div>

            {/* Preview Hint */}
            <div className="text-[11px] text-slate-500 text-center pt-2">
              Values updated in the form automatically reflect in this live bubble.
            </div>
          </div>
        </div>

        {/* Modal Bottom Action Footer */}
        <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex items-center justify-between shrink-0">
          <div className="text-xs text-slate-500 flex items-center gap-2">
            {hasMissingImage ? (
              <span className="text-amber-600 font-medium flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
                Please select or upload a header {header?.format?.toLowerCase() || "media"}
              </span>
            ) : hasMissingVariables ? (
              <span className="text-amber-600 font-medium flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                {totalVarsCount - configuredVarsCount} variable(s) not yet configured
              </span>
            ) : totalVarsCount > 0 ? (
              <span className="text-emerald-600 font-medium flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                All {totalVarsCount} variables configured
              </span>
            ) : (
              <span className="text-emerald-600 font-medium flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Ready to dispatch
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-800 rounded-xl hover:bg-slate-100 cursor-pointer transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSend}
              disabled={!selectedTemplate || sending || hasMissingImage}
              className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-all shadow-xs cursor-pointer flex items-center gap-1.5 active:scale-95"
            >
              {sending ? (
                <>
                  <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Sending...</span>
                </>
              ) : (
                <>
                  <svg className="w-3.5 h-3.5 translate-x-0.5" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M3.478 2.404a.75.75 0 0 0-.926.941l2.432 7.905H13.5a.75.75 0 0 1 0 1.5H4.984l-2.432 7.905a.75.75 0 0 0 .926.94 60.519 60.519 0 0 0 18.445-8.986.75.75 0 0 0 0-1.218A60.517 60.517 0 0 0 3.478 2.404Z" />
                  </svg>
                  <span>Send Template</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
