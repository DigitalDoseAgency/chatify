"use client";

import React, { useState, useMemo, useTransition } from "react";
import Image from "next/image";
import { type Media } from "@/lib/db/schema";
import { deleteMediaAction, getMediasAction } from "@/app/(dashboard)/medias/actions";
import UploadModal from "./UploadModal";

interface MediasClientProps {
  initialMedias: Media[];
}

export default function MediasClient({ initialMedias }: MediasClientProps) {
  const [medias, setMedias] = useState<Media[]>(initialMedias);
  const [searchQuery, setSearchQuery] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  // Refresh media list
  const refreshMedias = () => {
    startTransition(async () => {
      const res = await getMediasAction();
      if (res.success && res.data) {
        setMedias(res.data);
      }
    });
  };

  // Calculate storage usage (Total Bytes / 100 MB max)
  const MAX_STORAGE_BYTES = 100 * 1024 * 1024; // 100 MB
  const totalStorageBytes = useMemo(() => {
    return medias.reduce((acc, curr) => acc + (Number(curr.sizeInBytes) || 0), 0);
  }, [medias]);

  const storagePercentage = useMemo(() => {
    if (totalStorageBytes === 0) return 0;
    const pct = (totalStorageBytes / MAX_STORAGE_BYTES) * 100;
    return pct < 1 && pct > 0 ? Math.round(pct) : Math.min(Math.round(pct), 100);
  }, [totalStorageBytes, MAX_STORAGE_BYTES]);

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 KB";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    const val = (bytes / Math.pow(k, i)).toFixed(1);
    return `${val} ${sizes[i]}`;
  };

  // Filter & Search Logic
  const filteredMedias = useMemo(() => {
    return medias.filter((item) => {
      const matchesSearch = item.filename
        .toLowerCase()
        .includes(searchQuery.toLowerCase().trim());

      if (!matchesSearch) return false;

      if (typeFilter === "all") return true;
      if (typeFilter === "image") return item.mimeType.startsWith("image/");
      if (typeFilter === "video") return item.mimeType.startsWith("video/");
      if (typeFilter === "audio") return item.mimeType.startsWith("audio/");
      if (typeFilter === "document")
        return (
          item.mimeType.includes("pdf") ||
          item.mimeType.includes("word") ||
          item.mimeType.includes("document")
        );

      return true;
    });
  }, [medias, searchQuery, typeFilter]);

  // Handle Copy link / filename
  const handleCopy = async (media: Media) => {
    const url = `${window.location.origin}/api/medias/${media.filename}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(media.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Fallback to filename if writeText is blocked
      navigator.clipboard.writeText(media.filename);
      setCopiedId(media.id);
      setTimeout(() => setCopiedId(null), 2000);
    }
  };

  // Handle Delete media
  const handleDelete = async (media: Media) => {
    if (window.confirm(`Are you sure you want to delete "${media.filename}"?`)) {
      setDeletingId(media.id);
      const res = await deleteMediaAction(media.id, media.filename);
      setDeletingId(null);
      if (res.success) {
        setMedias((prev) => prev.filter((m) => m.id !== media.id));
      }
    }
  };

  // Helper to extract file badge type
  const getBadgeType = (media: Media) => {
    if (media.mimeType) {
      if (media.mimeType.includes("jpeg") || media.mimeType.includes("jpg")) return "JPG";
      if (media.mimeType.includes("png")) return "PNG";
      if (media.mimeType.includes("webp")) return "WEBP";
      if (media.mimeType.includes("gif")) return "GIF";
      if (media.mimeType.includes("mp4")) return "MP4";
      if (media.mimeType.includes("pdf")) return "PDF";
    }
    const ext = media.filename.split(".").pop();
    return ext ? ext.toUpperCase().slice(0, 4) : "FILE";
  };

  return (
    <div className="w-full space-y-6">
      {/* Top Header Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
        {/* Top Row: Title, Asset Badge, Description & Upload Button */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl font-bold text-slate-900 tracking-tight">
                Media Library
              </h1>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100/90 text-slate-600 border border-slate-200/80">
                {medias.length} {medias.length === 1 ? "asset" : "assets"}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Upload, compress, and manage images & videos for WhatsApp campaigns.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsUploadModalOpen(true)}
            className="self-start sm:self-auto inline-flex items-center gap-2 px-4 py-2 bg-[#075E54] hover:bg-[#064E46] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer shrink-0"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5"
            >
              <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
              <path d="M12 12v9" />
              <path d="m16 16-4-4-4 4" />
            </svg>
            <span>Upload Media</span>
          </button>
        </div>

        {/* Bottom Row: Storage Used Info & Progress Bar */}
        <div className="mt-6 pt-5 border-t border-slate-100">
          <div className="flex items-center justify-between text-xs text-slate-700 mb-2">
            <div className="flex items-center gap-2 font-medium">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-3.5 h-3.5 text-slate-500"
              >
                <rect width="20" height="8" x="2" y="2" rx="2" ry="2" />
                <rect width="20" height="8" x="2" y="14" rx="2" ry="2" />
                <line x1="6" x2="6.01" y1="6" y2="6" />
                <line x1="6" x2="6.01" y1="18" y2="18" />
              </svg>
              <span>
                Storage Used: <span className="font-semibold text-slate-900">{formatBytes(totalStorageBytes)}</span> / 100 MB
              </span>
            </div>
            <span className="font-semibold text-slate-600">{storagePercentage}%</span>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-slate-800 rounded-full transition-all duration-300"
              style={{ width: `${Math.max(storagePercentage, 0)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Filter and Search Controls Row */}
      <div className="flex items-center justify-between gap-4">
        {/* Search Input */}
        <div className="relative w-full max-w-xs">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-3.5 h-3.5"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
          </div>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by filename..."
            className="w-full pl-9 pr-4 py-1.5 bg-slate-100/90 hover:bg-slate-100 focus:bg-white text-xs text-slate-800 placeholder-slate-400 rounded-full border border-transparent focus:border-slate-300 focus:outline-none transition-all"
          />
        </div>

        {/* Filter Dropdown */}
        <div className="relative shrink-0">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="appearance-none pl-4 pr-8 py-1.5 bg-slate-100/90 hover:bg-slate-100 text-xs font-medium text-slate-700 rounded-full border border-transparent focus:border-slate-300 focus:outline-none transition-all cursor-pointer"
          >
            <option value="all">all</option>
            <option value="image">Images</option>
            <option value="video">Videos</option>
            <option value="document">Documents</option>
            <option value="audio">Audio</option>
          </select>
          <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-slate-400">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 20 20"
              fill="currentColor"
              className="w-3.5 h-3.5"
            >
              <path
                fillRule="evenodd"
                d="M5.22 8.22a.75.75 0 0 1 1.06 0L10 11.94l3.72-3.72a.75.75 0 1 1 1.06 1.06l-4.25 4.25a.75.75 0 0 1-1.06 0L5.22 9.28a.75.75 0 0 1 0-1.06z"
                clipRule="evenodd"
              />
            </svg>
          </div>
        </div>
      </div>

      {/* Media Grid Cards */}
      {filteredMedias.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-12 text-center flex flex-col items-center justify-center">
          <div className="h-12 w-12 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="w-6 h-6"
            >
              <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
              <circle cx="9" cy="9" r="2" />
              <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
            </svg>
          </div>
          <p className="text-sm font-semibold text-slate-800">No media assets found</p>
          <p className="text-xs text-slate-400 mt-1 max-w-xs">
            {searchQuery
              ? "No files matched your search criteria."
              : "Upload images, videos or documents to start sending rich media WhatsApp campaigns."}
          </p>
          {!searchQuery && (
            <button
              type="button"
              onClick={() => setIsUploadModalOpen(true)}
              className="mt-4 px-4 py-2 bg-[#075E54] hover:bg-[#064E46] text-white text-xs font-semibold rounded-xl shadow-xs transition-colors cursor-pointer"
            >
              Upload First Asset
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-5">
          {filteredMedias.map((media) => {
            const isImage = media.mimeType.startsWith("image/");
            const isVideo = media.mimeType.startsWith("video/");
            const mediaUrl = `/api/medias/${media.filename}`;
            const isDeleting = deletingId === media.id;
            const isCopied = copiedId === media.id;

            return (
              <div
                key={media.id}
                className="group relative rounded-2xl border border-slate-200/90 bg-white overflow-hidden shadow-2xs hover:shadow-md transition-all duration-200 flex flex-col"
              >
                {/* Media Preview Container */}
                <div className="relative aspect-4/3 w-full bg-slate-100 overflow-hidden">
                  {isImage ? (
                    <img
                      src={mediaUrl}
                      alt={media.filename}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-102"
                      onError={(e) => {
                        // Fallback placeholder pattern if image is not loaded yet
                        (e.target as HTMLImageElement).src =
                          "data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='100%' height='100%' viewBox='0 0 200 150'><rect width='200' height='150' fill='%23f1f5f9'/><circle cx='100' cy='75' r='30' fill='%23e2e8f0'/><text x='100' y='80' text-anchor='middle' font-family='sans-serif' font-size='12' fill='%2364748b'>Media</text></svg>";
                      }}
                    />
                  ) : isVideo ? (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-900 text-white">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-8 h-8 opacity-80"
                      >
                        <polygon points="6 3 20 12 6 21 6 3" />
                      </svg>
                    </div>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 text-slate-400">
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-8 h-8"
                      >
                        <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                    </div>
                  )}

                  {/* Top-Left Media Type Badge */}
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-900/75 text-white backdrop-blur-xs tracking-wider uppercase">
                    {getBadgeType(media)}
                  </span>
                </div>

                {/* Card Info & Actions */}
                <div className="p-3.5 flex flex-col justify-between flex-1">
                  <div>
                    <p
                      className="text-xs font-semibold text-slate-800 truncate"
                      title={media.filename}
                    >
                      {media.filename}
                    </p>
                    <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                      {formatBytes(Number(media.sizeInBytes))}
                    </p>
                  </div>

                  {/* Action Icons: Copy Link & Delete */}
                  <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-slate-100 text-slate-400">
                    <button
                      type="button"
                      onClick={() => handleCopy(media)}
                      className="p-1 rounded-md hover:text-slate-700 hover:bg-slate-50 transition-colors cursor-pointer"
                      title={isCopied ? "Copied!" : "Copy link"}
                    >
                      {isCopied ? (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 20 20"
                          fill="currentColor"
                          className="w-3.5 h-3.5 text-emerald-600"
                        >
                          <path
                            fillRule="evenodd"
                            d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143z"
                            clipRule="evenodd"
                          />
                        </svg>
                      ) : (
                        <svg
                          xmlns="http://www.w3.org/2000/svg"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="w-3.5 h-3.5"
                        >
                          <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                        </svg>
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => handleDelete(media)}
                      className="p-1 rounded-md hover:text-red-600 hover:bg-red-50 transition-colors cursor-pointer disabled:opacity-50"
                      title="Delete media"
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        className="w-3.5 h-3.5"
                      >
                        <path d="M3 6h18" />
                        <path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6" />
                        <path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Centered Footer Loaded Indicator */}
      <div className="pt-8 pb-4 text-center">
        <p className="text-[11px] text-slate-400 font-mono tracking-widest uppercase">
          • All {filteredMedias.length} {filteredMedias.length === 1 ? "asset" : "assets"} loaded •
        </p>
      </div>

      {/* Upload Modal Dialog */}
      <UploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={refreshMedias}
      />
    </div>
  );
}
