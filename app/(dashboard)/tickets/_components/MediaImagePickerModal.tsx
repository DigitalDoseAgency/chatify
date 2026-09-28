"use client";

import React, { useState, useEffect, useMemo, useTransition } from "react";
import Image from "next/image";
import { type Media } from "@/lib/db/schema";
import { getMediasAction, uploadMediaAction } from "@/app/(dashboard)/medias/actions";

interface MediaImagePickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedUrls: string[];
  onConfirm: (urls: string[]) => void;
  maxSelection?: number;
}

export default function MediaImagePickerModal({
  isOpen,
  onClose,
  selectedUrls,
  onConfirm,
  maxSelection = 2,
}: MediaImagePickerModalProps) {
  const [medias, setMedias] = useState<Media[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [tempSelected, setTempSelected] = useState<string[]>(selectedUrls);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [, startTransition] = useTransition();

  // Load user medias
  useEffect(() => {
    if (isOpen) {
      setLoading(true);
      setTempSelected(selectedUrls);
      setUploadError(null);
      setSearch("");

      startTransition(async () => {
        const res = await getMediasAction();
        if (res.success && res.data) {
          // Filter to images only
          const imagesOnly = res.data.filter((m) =>
            m.mimeType.startsWith("image/")
          );
          setMedias(imagesOnly);
        }
        setLoading(false);
      });
    }
  }, [isOpen, selectedUrls]);

  // Filter medias by search
  const filteredImages = useMemo(() => {
    if (!search.trim()) return medias;
    const q = search.toLowerCase().trim();
    return medias.filter((m) => m.filename.toLowerCase().includes(q));
  }, [medias, search]);

  if (!isOpen) return null;

  // Toggle selection
  const handleToggle = (url: string) => {
    if (tempSelected.includes(url)) {
      setTempSelected((prev) => prev.filter((u) => u !== url));
      setUploadError(null);
    } else {
      if (tempSelected.length >= maxSelection) {
        setUploadError(`Maximum ${maxSelection} images can be selected. Please deselect an image first.`);
        return;
      }
      setTempSelected((prev) => [...prev, url]);
      setUploadError(null);
    }
  };

  // Direct file upload into medias library
  const handleDirectUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    setUploadError(null);

    try {
      const formData = new FormData();
      for (let i = 0; i < files.length; i++) {
        formData.append("files", files[i]);
      }

      const res = await uploadMediaAction(formData);
      if (res.success && res.data) {
        const newImages = res.data.filter((m) => m.mimeType.startsWith("image/"));
        setMedias((prev) => [...newImages, ...prev]);

        // Automatically select newly uploaded image if slots remain
        for (const img of newImages) {
          const url = `/api/medias/${img.filename}`;
          setTempSelected((prev) => {
            if (prev.length < maxSelection && !prev.includes(url)) {
              return [...prev, url];
            }
            return prev;
          });
        }
      } else {
        setUploadError(res.error || "Failed to upload image.");
      }
    } catch (err) {
      console.error("Direct upload error:", err);
      setUploadError("Error uploading image file.");
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  };

  const handleConfirm = () => {
    onConfirm(tempSelected);
    onClose();
  };

  const formatBytes = (bytes: number) => {
    if (!bytes || bytes === 0) return "0 KB";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    const val = (bytes / Math.pow(k, i)).toFixed(1);
    return `${val} ${sizes[i]}`;
  };

  return (
    <div className="fixed inset-0 z-60 overflow-hidden bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in-20 duration-200">
      <div className="w-full max-w-3xl bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col max-h-[85vh] overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="h-8 w-8 rounded-lg bg-emerald-100 text-emerald-700 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
                <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                <circle cx="9" cy="9" r="2" />
                <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
              </svg>
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Select Images from Media Library
              </h3>
              <p className="text-[11px] text-slate-500">
                Choose up to {maxSelection} images to attach to your support ticket.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {tempSelected.length} / {maxSelection} selected
            </span>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
            >
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-5 h-5">
                <path d="M18 6 6 18" />
                <path d="m6 6 12 12" />
              </svg>
            </button>
          </div>
        </div>

        {/* Toolbar: Search + Quick Upload */}
        <div className="p-4 border-b border-slate-100 bg-white flex flex-col sm:flex-row items-center gap-3 shrink-0">
          <div className="relative flex-1 w-full">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="text"
              placeholder="Search images by filename..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs outline-none focus:bg-white focus:ring-1 focus:ring-emerald-500"
            />
          </div>

          {/* Upload Button */}
          <label className="shrink-0 w-full sm:w-auto px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100 transition cursor-pointer inline-flex items-center justify-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-4 h-4">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span>{isUploading ? "Uploading..." : "Upload New Image"}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={isUploading}
              onChange={handleDirectUpload}
            />
          </label>
        </div>

        {/* Error Alert */}
        {uploadError && (
          <div className="mx-6 mt-3 p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-xs font-medium text-amber-800 flex items-center justify-between">
            <span>{uploadError}</span>
            <button
              type="button"
              onClick={() => setUploadError(null)}
              className="text-amber-600 hover:text-amber-800 font-bold ml-2"
            >
              ✕
            </button>
          </div>
        )}

        {/* Media Grid */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 animate-pulse">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div key={i} className="aspect-square rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : filteredImages.length === 0 ? (
            <div className="py-12 text-center space-y-3">
              <div className="h-12 w-12 rounded-full bg-slate-100 text-slate-400 mx-auto flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-6 h-6">
                  <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
                  <circle cx="9" cy="9" r="2" />
                  <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
                </svg>
              </div>
              <p className="text-xs font-semibold text-slate-700">
                {search ? "No matching images found" : "No images in your Media Library yet"}
              </p>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                Use the "Upload New Image" button above to add screenshots of your issue.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5">
              {filteredImages.map((img) => {
                const mediaUrl = `/api/medias/${img.filename}`;
                const isSelected = tempSelected.includes(mediaUrl);

                return (
                  <div
                    key={img.id}
                    onClick={() => handleToggle(mediaUrl)}
                    className={`group relative flex flex-col rounded-xl border p-2 cursor-pointer transition-all ${
                      isSelected
                        ? "border-emerald-600 bg-emerald-50/50 ring-2 ring-emerald-500/30 shadow-md"
                        : "border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs"
                    }`}
                  >
                    {/* Selected Badge Checkmark */}
                    {isSelected && (
                      <div className="absolute top-3 right-3 z-10 h-6 w-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow-md">
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" className="w-4 h-4">
                          <path fillRule="evenodd" d="M16.704 4.153a.75.75 0 0 1 .143 1.052l-8 10.5a.75.75 0 0 1-1.127.075l-4.5-4.5a.75.75 0 0 1 1.06-1.06l3.894 3.893 7.48-9.817a.75.75 0 0 1 1.05-.143Z" clipRule="evenodd" />
                        </svg>
                      </div>
                    )}

                    {/* Image Preview Box */}
                    <div className="relative aspect-square w-full rounded-lg overflow-hidden bg-slate-100 flex items-center justify-center">
                      <Image
                        src={mediaUrl}
                        alt={img.filename}
                        fill
                        sizes="(max-width: 768px) 50vw, 200px"
                        className="object-cover transition-transform group-hover:scale-105 duration-200"
                      />
                    </div>

                    {/* Filename & Info */}
                    <div className="mt-2 text-[11px]">
                      <span className="font-semibold text-slate-800 block truncate" title={img.filename}>
                        {img.filename}
                      </span>
                      <span className="text-[10px] text-slate-400 block font-mono">
                        {formatBytes(img.sizeInBytes)}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <span className="text-xs text-slate-500">
            {tempSelected.length === 0
              ? "Select up to 2 images"
              : `${tempSelected.length} of ${maxSelection} image(s) selected`}
          </span>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-lg text-xs font-medium text-slate-700 hover:bg-slate-200/60 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition cursor-pointer"
            >
              Confirm Selection
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
