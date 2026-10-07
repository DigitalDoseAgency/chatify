"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";

export interface UploadedMedia {
  id?: string;
  filename: string;
  url: string;
  mimeType?: string;
}

interface MediaPickerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (media: UploadedMedia) => void;
  allowedType?: "image" | "video" | "document" | "all";
  title?: string;
}

export default function MediaPickerModal({
  isOpen,
  onClose,
  onSelect,
  allowedType = "all",
  title = "Upload Image or Media",
}: MediaPickerModalProps) {
  const [activeTab, setActiveTab] = useState<"upload" | "url">("upload");
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [previewMedia, setPreviewMedia] = useState<UploadedMedia | null>(null);
  const [customUrl, setCustomUrl] = useState("");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Validate type
    if (allowedType === "image" && !file.type.startsWith("image/")) {
      setUploadError("Please select an image file (JPEG, PNG, WebP).");
      return;
    }
    if (allowedType === "video" && !file.type.startsWith("video/")) {
      setUploadError("Please select a video file (MP4, WebM).");
      return;
    }

    setIsUploading(true);
    setUploadError(null);

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/medias/upload", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (json.success && json.data) {
        setPreviewMedia({
          filename: json.data.filename,
          url: json.data.url,
          mimeType: json.data.mimeType,
        });
      } else {
        setUploadError(json.error || "Failed to upload file");
      }
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Error uploading file");
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleConfirm = () => {
    if (activeTab === "url") {
      if (!customUrl.trim()) {
        setUploadError("Please enter a valid URL");
        return;
      }
      const filename = customUrl.split("/").pop() || "media.bin";
      onSelect({
        filename,
        url: customUrl.trim(),
        mimeType: allowedType === "image" ? "image/jpeg" : "application/octet-stream",
      });
      onClose();
    } else if (previewMedia) {
      onSelect(previewMedia);
      onClose();
    }
  };

  const acceptMime =
    allowedType === "image"
      ? "image/*"
      : allowedType === "video"
      ? "video/*"
      : allowedType === "document"
      ? ".pdf,.doc,.docx,.txt"
      : "*/*";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="bg-white rounded-3xl shadow-2xl border border-slate-200/80 w-full max-w-xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-100 flex items-center justify-center shadow-xs">
              <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">{title}</h3>
              <p className="text-xs text-slate-500">
                Upload a file directly from your device or specify a public URL
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full hover:bg-slate-200/70 text-slate-400 hover:text-slate-700 flex items-center justify-center transition-colors cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex border-b border-slate-100 bg-slate-50 px-6 pt-3 gap-4 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setActiveTab("upload")}
            className={`pb-2.5 px-1 border-b-2 transition cursor-pointer ${
              activeTab === "upload"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            Upload File
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("url")}
            className={`pb-2.5 px-1 border-b-2 transition cursor-pointer ${
              activeTab === "url"
                ? "border-emerald-600 text-emerald-700"
                : "border-transparent text-slate-500 hover:text-slate-700"
            }`}
          >
            Direct URL
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-4">
          {uploadError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700">
              {uploadError}
            </div>
          )}

          {activeTab === "upload" ? (
            <div>
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                accept={acceptMime}
                className="hidden"
              />

              {previewMedia ? (
                <div className="space-y-3">
                  <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-slate-100 border border-slate-200 flex items-center justify-center">
                    {previewMedia.mimeType?.startsWith("image/") ? (
                      <Image
                        src={previewMedia.url}
                        alt={previewMedia.filename}
                        fill
                        className="object-contain"
                      />
                    ) : (
                      <div className="text-center p-4">
                        <span className="text-xs font-semibold text-slate-700 block">
                          {previewMedia.filename}
                        </span>
                        <span className="text-[11px] text-emerald-600 font-medium">
                          Uploaded successfully
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs text-slate-500 truncate max-w-xs">
                      {previewMedia.filename}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewMedia(null);
                        fileInputRef.current?.click();
                      }}
                      className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 cursor-pointer"
                    >
                      Change file
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full py-12 border-2 border-dashed border-slate-300 hover:border-emerald-500 bg-slate-50 hover:bg-emerald-50/40 rounded-2xl flex flex-col items-center justify-center gap-2.5 text-slate-600 transition cursor-pointer disabled:opacity-50"
                >
                  {isUploading ? (
                    <>
                      <div className="w-6 h-6 border-2 border-emerald-600 border-t-transparent rounded-full animate-spin" />
                      <span className="text-xs font-semibold">Uploading to portal...</span>
                    </>
                  ) : (
                    <>
                      <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                        <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
                        </svg>
                      </div>
                      <span className="text-xs font-bold text-slate-800">
                        Click to upload {allowedType === "image" ? "an image" : "a media file"}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        Supports {allowedType === "image" ? "PNG, JPG, WebP" : "images, videos, audio, PDF"} up to 100MB
                      </span>
                    </>
                  )}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700">
                Direct Public URL
              </label>
              <input
                type="url"
                value={customUrl}
                onChange={(e) => setCustomUrl(e.target.value)}
                placeholder="https://example.com/image.jpg"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
              />
              <p className="text-[11px] text-slate-400">
                Provide a publicly accessible HTTPS image or media link.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/60 transition cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={activeTab === "upload" ? !previewMedia : !customUrl.trim()}
            className="px-5 py-2 rounded-xl text-xs font-bold bg-emerald-600 text-white hover:bg-emerald-700 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-xs"
          >
            Select & Use
          </button>
        </div>
      </div>
    </div>
  );
}
