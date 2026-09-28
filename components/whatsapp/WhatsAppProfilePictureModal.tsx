"use client";

import React, { useState, useRef } from "react";
import {
  ALLOWED_IMAGE_MIME_TYPES,
  MAX_IMAGE_SIZE_BYTES,
} from "@/lib/validations/profile";

interface WhatsAppProfilePictureModalProps {
  isOpen: boolean;
  currentPictureUrl?: string | null;
  businessName?: string;
  onClose: () => void;
  onSuccess: (newPictureUrl: string) => void;
  onRemoveSuccess?: () => void;
}

export default function WhatsAppProfilePictureModal({
  isOpen,
  currentPictureUrl,
  businessName,
  onClose,
  onSuccess,
  onRemoveSuccess,
}: WhatsAppProfilePictureModalProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [imageDimensions, setImageDimensions] = useState<{ width: number; height: number } | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [isConfirmingRemove, setIsConfirmingRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileChange = (file: File) => {
    setError(null);
    setIsConfirmingRemove(false);

    if (!ALLOWED_IMAGE_MIME_TYPES.includes(file.type.toLowerCase())) {
      setError("Please upload a valid JPG or PNG image.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      setError("File size exceeds 5MB. Please choose a smaller image.");
      return;
    }

    // Inspect image resolution before initiating upload
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setImageDimensions({ width: img.naturalWidth, height: img.naturalHeight });

      if (img.naturalWidth < 192 || img.naturalHeight < 192) {
        setError(
          `Image resolution is too low (${img.naturalWidth} × ${img.naturalHeight} px). Meta WhatsApp Cloud API requires an image of at least 192 × 192 pixels.`,
        );
        setSelectedFile(null);
        setPreviewUrl(null);
        URL.revokeObjectURL(objectUrl);
        return;
      }

      setSelectedFile(file);
      setPreviewUrl(objectUrl);
    };

    img.onerror = () => {
      setError("Unable to read image file. Please provide a valid JPG or PNG image.");
      setSelectedFile(null);
      setPreviewUrl(null);
      URL.revokeObjectURL(objectUrl);
    };

    img.src = objectUrl;
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFileChange(e.dataTransfer.files[0]);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    setError(null);

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const res = await fetch("/api/whatsapp/profile/picture", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to update profile picture.");
      }

      onSuccess(data.profilePictureUrl || previewUrl || "");
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed.");
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemove = async () => {
    setIsRemoving(true);
    setError(null);

    try {
      const res = await fetch("/api/whatsapp/profile/picture", {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to remove profile picture.");
      }

      if (onRemoveSuccess) {
        onRemoveSuccess();
      } else {
        onSuccess("");
      }
      handleClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Removal failed.");
      setIsConfirmingRemove(false);
    } finally {
      setIsRemoving(false);
    }
  };

  const handleClose = () => {
    if (previewUrl && previewUrl.startsWith("blob:")) {
      URL.revokeObjectURL(previewUrl);
    }
    setSelectedFile(null);
    setPreviewUrl(null);
    setImageDimensions(null);
    setError(null);
    setIsConfirmingRemove(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              Manage Profile Picture
            </h3>
            <p className="text-xs text-slate-500">
              Meta WhatsApp Business Cloud API
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isUploading || isRemoving}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5">
          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium flex items-start gap-2.5">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-4 h-4 shrink-0 mt-0.5 text-red-500"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fillRule="evenodd"
                  d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z"
                  clipRule="evenodd"
                />
              </svg>
              <span>{error}</span>
            </div>
          )}

          {/* Picture Preview */}
          <div className="flex flex-col items-center justify-center">
            <div className="relative h-28 w-28 rounded-full ring-4 ring-slate-100 shadow-md overflow-hidden bg-slate-50 flex items-center justify-center">
              {previewUrl || currentPictureUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl || currentPictureUrl!}
                  alt="WhatsApp Business Profile"
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold text-3xl">
                  {businessName ? businessName.charAt(0).toUpperCase() : "W"}
                </div>
              )}
            </div>
            {previewUrl ? (
              <div className="mt-2 flex flex-col items-center gap-1">
                <span className="text-[11px] font-semibold text-emerald-600">
                  New Image Selected
                </span>
                {imageDimensions && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="w-3 h-3 text-emerald-600"
                      viewBox="0 0 20 20"
                      fill="currentColor"
                    >
                      <path
                        fillRule="evenodd"
                        d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                        clipRule="evenodd"
                      />
                    </svg>
                    {imageDimensions.width} × {imageDimensions.height} px
                  </span>
                )}
              </div>
            ) : currentPictureUrl ? (
              <span className="mt-2 text-[11px] font-medium text-slate-500">
                Current WhatsApp Photo
              </span>
            ) : (
              <span className="mt-2 text-[11px] font-medium text-slate-400">
                No Photo Set (Initials Avatar)
              </span>
            )}
          </div>

          {/* Confirmation panel for removing photo */}
          {isConfirmingRemove ? (
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 space-y-3 animate-in fade-in duration-150">
              <div className="flex items-start gap-2.5">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-5 h-5 shrink-0 text-rose-500 mt-0.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
                <div className="text-xs">
                  <p className="font-semibold text-rose-900">
                    Remove profile picture?
                  </p>
                  <p className="text-rose-700 mt-0.5 text-[11px] leading-relaxed">
                    This will remove the current photo and reset your display avatar to your company initials.
                  </p>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsConfirmingRemove(false)}
                  disabled={isRemoving}
                  className="px-3 py-1.5 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleRemove}
                  disabled={isRemoving}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 disabled:opacity-50 rounded-lg shadow-2xs transition-all cursor-pointer"
                >
                  {isRemoving ? (
                    <>
                      <svg
                        className="w-3 h-3 animate-spin text-white"
                        fill="none"
                        viewBox="0 0 24 24"
                      >
                        <circle
                          className="opacity-25"
                          cx="12"
                          cy="12"
                          r="10"
                          stroke="currentColor"
                          strokeWidth="4"
                        />
                        <path
                          className="opacity-75"
                          fill="currentColor"
                          d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                        />
                      </svg>
                      <span>Removing...</span>
                    </>
                  ) : (
                    <span>Yes, Remove Photo</span>
                  )}
                </button>
              </div>
            </div>
          ) : (
            /* Dropzone */
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragOver(true);
              }}
              onDragLeave={() => setIsDragOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all duration-150 ${
                isDragOver
                  ? "border-emerald-500 bg-emerald-50/50"
                  : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/60"
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png, image/jpeg, image/jpg"
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    handleFileChange(e.target.files[0]);
                  }
                }}
              />
              <div className="mx-auto w-10 h-10 rounded-xl bg-emerald-100/60 text-emerald-600 flex items-center justify-center mb-2">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  className="w-5 h-5"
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
              <p className="text-xs font-semibold text-slate-800">
                Click to browse or drag and drop
              </p>
              <p className="text-[11px] text-slate-400 mt-1">
                JPG or PNG (Square 1:1, minimum 192 × 192 px, max 5MB)
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2.5 px-6 py-4 bg-slate-50 border-t border-slate-100">
          <div>
            {currentPictureUrl && !selectedFile && !isConfirmingRemove && (
              <button
                type="button"
                onClick={() => setIsConfirmingRemove(true)}
                disabled={isUploading || isRemoving}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-rose-600 hover:text-rose-700 hover:bg-rose-50 rounded-xl transition-colors cursor-pointer disabled:opacity-50"
              >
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
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
                <span>Remove Photo</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleClose}
              disabled={isUploading || isRemoving}
              className="px-4 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 bg-white border border-slate-200 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleUpload}
              disabled={!selectedFile || isUploading || isRemoving}
              className="inline-flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 rounded-xl shadow-xs transition-all cursor-pointer"
            >
              {isUploading ? (
                <>
                  <svg
                    className="w-3.5 h-3.5 animate-spin text-white"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                  <span>Uploading to Meta...</span>
                </>
              ) : (
                <span>Save Picture</span>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

