"use client";

import React, { useState, useEffect, useMemo, useTransition } from "react";
import Image from "next/image";
import { type Media } from "@/lib/db/schema";
import { getUserMediasAction } from "@/app/(dashboard)/flows/actions";

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (media: Media) => void;
  allowedType?: "image" | "video" | "document" | "all";
  title?: string;
}

export default function MediaPickerModal({
  isOpen,
  onClose,
  onSelect,
  allowedType = "all",
  title = "Select from Media Library",
}: MediaPickerModalProps) {
  const [medias, setMedias] = useState<Media[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedType, setSelectedType] = useState<"all" | "image" | "video" | "document">(
    allowedType === "all" ? "all" : allowedType
  );
  const [selectedMediaId, setSelectedMediaId] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  // Load user medias
  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      startTransition(async () => {
        const res = await getUserMediasAction();
        if (res.success && res.data) {
          setMedias(res.data);
        }
        setLoading(false);
      });
      setSelectedType(allowedType === "all" ? "all" : allowedType);
      setSelectedMediaId(null);
      setSearch("");
      setUploadError(null);
    }
  }, [isOpen, allowedType]);

  // Filter medias
  const filteredMedias = useMemo(() => {
    return medias.filter((item) => {
      // Type filter
      if (selectedType === "image" && !item.mimeType.startsWith("image/")) return false;
      if (selectedType === "video" && !item.mimeType.startsWith("video/")) return false;
      if (
        selectedType === "document" &&
        !(
          item.mimeType.includes("pdf") ||
          item.mimeType.includes("word") ||
          item.mimeType.includes("document") ||
          item.mimeType.includes("text") ||
          item.mimeType.includes("sheet") ||
          item.mimeType.includes("presentation") ||
          item.mimeType.includes("zip") ||
          item.mimeType.includes("octet-stream")
        )
      ) {
        return false;
      }

      // If allowedType is strict (e.g. only image), enforce it
      if (allowedType === "image" && !item.mimeType.startsWith("image/")) return false;
      if (allowedType === "video" && !item.mimeType.startsWith("video/")) return false;
      if (
        allowedType === "document" &&
        item.mimeType.startsWith("image/") &&
        !item.mimeType.includes("pdf")
      ) {
        return false;
      }

      // Search filter
      if (search.trim()) {
        return item.filename.toLowerCase().includes(search.toLowerCase().trim());
      }
      return true;
    });
  }, [medias, selectedType, allowedType, search]);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 KB";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    const val = (bytes / Math.pow(k, i)).toFixed(1);
    return `${val} ${sizes[i]}`;
  };

  // Direct file upload handler
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append("files", file);

    try {
      // Import the upload server action dynamically or call /api/medias upload
      const { uploadMediaAction } = await import("@/app/(dashboard)/medias/actions");
      const res = await uploadMediaAction(formData);
      if (res.success && res.data && res.data.length > 0) {
        const uploaded = res.data[0];
        setMedias((prev) => [uploaded, ...prev]);
        setSelectedMediaId(uploaded.id);
      } else {
        setUploadError(res.error || "Failed to upload file");
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Upload error");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleConfirmSelect = () => {
    const selected = medias.find((m) => m.id === selectedMediaId);
    if (selected) {
      onSelect(selected);
      onClose();
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shadow-xs">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                className="w-5 h-5"
              >
                <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-500">
                Choose a media asset already uploaded to your platform account
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Toolbar: Search & Filters & Quick Upload */}
        <div className="p-4 border-b border-slate-100 bg-white flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="flex items-center gap-2 w-full sm:w-auto flex-1">
            <div className="relative flex-1 max-w-sm">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search media files..."
                className="w-full pl-9.5 pr-4 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all text-slate-800"
              />
            </div>

            {allowedType === "all" && (
              <div className="flex bg-slate-100 p-0.5 rounded-xl text-xs font-semibold text-slate-600">
                {(["all", "image", "video", "document"] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => setSelectedType(type)}
                    className={`px-2.5 py-1.5 rounded-lg capitalize transition-all ${
                      selectedType === type
                        ? "bg-white text-emerald-700 shadow-xs font-bold"
                        : "hover:text-slate-900"
                    }`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick upload input button */}
          <label className="shrink-0 flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 hover:border-emerald-300 transition-all cursor-pointer">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12"
              />
            </svg>
            <span>{isUploading ? "Uploading..." : "Upload New File"}</span>
            <input
              type="file"
              className="hidden"
              disabled={isUploading}
              onChange={handleFileUpload}
              accept={
                allowedType === "image"
                  ? "image/*"
                  : allowedType === "video"
                  ? "video/*"
                  : allowedType === "document"
                  ? ".pdf,.doc,.docx,.txt"
                  : "*/*"
              }
            />
          </label>
        </div>

        {uploadError && (
          <div className="mx-6 mt-3 p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-600 flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 shrink-0" viewBox="0 0 20 20" fill="currentColor">
              <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
            </svg>
            <span>{uploadError}</span>
          </div>
        )}

        {/* Media Grid */}
        <div className="flex-1 p-6 overflow-y-auto min-h-[300px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center h-56 text-slate-400 gap-3">
              <div className="w-8 h-8 border-3 border-emerald-600 border-t-transparent rounded-full animate-spin" />
              <span className="text-xs">Loading your media files...</span>
            </div>
          ) : filteredMedias.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-56 text-center text-slate-400 gap-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                  />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-700">No media found</p>
                <p className="text-xs text-slate-400 mt-1">
                  Upload a media file using the button above to add it to this flow.
                </p>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filteredMedias.map((media) => {
                const isSelected = selectedMediaId === media.id;
                const isImg = media.mimeType.startsWith("image/");
                const isVid = media.mimeType.startsWith("video/");
                const isDoc = !isImg && !isVid;
                const mediaUrl = `/api/medias/${media.filename}`;

                return (
                  <div
                    key={media.id}
                    onClick={() => setSelectedMediaId(media.id)}
                    onDoubleClick={() => {
                      setSelectedMediaId(media.id);
                      onSelect(media);
                      onClose();
                    }}
                    className={`group relative flex flex-col rounded-2xl border p-2.5 cursor-pointer transition-all duration-150 ${
                      isSelected
                        ? "border-emerald-600 bg-emerald-50/40 ring-2 ring-emerald-500/20 shadow-md"
                        : "border-slate-200/80 bg-white hover:border-slate-300 hover:shadow-xs"
                    }`}
                  >
                    {/* Media Preview Box */}
                    <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-slate-100 flex items-center justify-center">
                      {isImg ? (
                        <Image
                          src={mediaUrl}
                          alt={media.filename}
                          fill
                          sizes="(max-width: 768px) 100vw, 200px"
                          className="object-cover transition-transform group-hover:scale-105 duration-200"
                        />
                      ) : isVid ? (
                        <div className="flex flex-col items-center justify-center text-purple-600 gap-1">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="w-10 h-10"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z"
                            />
                          </svg>
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-purple-100 text-purple-700 px-1.5 py-0.5 rounded">
                            Video
                          </span>
                        </div>
                      ) : (
                        <div className="flex flex-col items-center justify-center text-amber-600 gap-1">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="w-10 h-10"
                            fill="none"
                            viewBox="0 0 24 24"
                            stroke="currentColor"
                          >
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2"
                              d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                            />
                          </svg>
                          <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded">
                            {media.filename.split(".").pop() || "Doc"}
                          </span>
                        </div>
                      )}

                      {/* Selected checkmark badge */}
                      {isSelected && (
                        <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-md animate-in zoom-in">
                          <svg
                            xmlns="http://www.w3.org/2000/svg"
                            className="w-3.5 h-3.5"
                            viewBox="0 0 20 20"
                            fill="currentColor"
                          >
                            <path
                              fillRule="evenodd"
                              d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                              clipRule="evenodd"
                            />
                          </svg>
                        </div>
                      )}
                    </div>

                    {/* Metadata */}
                    <div className="mt-2 text-left">
                      <p
                        className="text-xs font-semibold text-slate-800 truncate"
                        title={media.filename}
                      >
                        {media.filename}
                      </p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        {formatBytes(Number(media.sizeInBytes))}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-xs text-slate-500">
            {selectedMediaId ? (
              <span className="text-emerald-700 font-semibold">1 media item selected</span>
            ) : (
              "Click an item to select"
            )}
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!selectedMediaId}
              onClick={handleConfirmSelect}
              className="px-5 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-xl hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed shadow-md shadow-emerald-600/20 transition-all"
            >
              Select Media
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
