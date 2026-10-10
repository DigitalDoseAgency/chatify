"use client";

import React, { useEffect, useState } from "react";
import type { LinkPreviewData } from "@/lib/utils/link-preview";

interface LinkPreviewCardProps {
  url: string;
  isOutbound?: boolean;
}

export const LinkPreviewCard: React.FC<LinkPreviewCardProps> = ({
  url,
  isOutbound = false,
}) => {
  const [data, setData] = useState<LinkPreviewData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<boolean>(false);
  const [imageError, setImageError] = useState<boolean>(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);
    setImageError(false);

    fetch(`/api/utils/link-preview?url=${encodeURIComponent(url)}`)
      .then((res) => {
        if (!res.ok) throw new Error("Preview fetch failed");
        return res.json();
      })
      .then((json) => {
        if (!active) return;
        if (json.success && json.data && (json.data.title || json.data.image || json.data.description)) {
          setData(json.data);
        } else {
          setError(true);
        }
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [url]);

  // If failed or no meaningful preview data, gracefully collapse
  if (error || (!loading && !data)) {
    return null;
  }

  // Loading skeleton matching WhatsApp Web card dimensions
  if (loading) {
    return (
      <div
        className={`mt-2 rounded-xl border p-2.5 transition-all overflow-hidden animate-pulse select-none ${
          isOutbound
            ? "bg-emerald-100/60 border-emerald-300/60"
            : "bg-slate-50 border-slate-200/80"
        }`}
      >
        <div
          className={`h-28 rounded-lg mb-2 w-full ${
            isOutbound ? "bg-emerald-200/50" : "bg-slate-200/80"
          }`}
        />
        <div className="space-y-1.5 px-0.5">
          <div
            className={`h-3.5 rounded w-3/4 ${
              isOutbound ? "bg-emerald-200/60" : "bg-slate-200"
            }`}
          />
          <div
            className={`h-2.5 rounded w-1/2 ${
              isOutbound ? "bg-emerald-200/40" : "bg-slate-100"
            }`}
          />
        </div>
      </div>
    );
  }

  if (!data) return null;

  const showImage = Boolean(data.image && !imageError);

  return (
    <a
      href={data.url}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      className={`group mt-2 block rounded-xl border overflow-hidden transition-all duration-150 cursor-pointer text-left shadow-2xs ${
        isOutbound
          ? "bg-[#c8f2d5]/60 hover:bg-[#bcf0cb]/80 border-emerald-300/70 text-slate-900"
          : "bg-slate-50/90 hover:bg-slate-100 border-slate-200 text-slate-800"
      }`}
    >
      {/* Banner Image */}
      {showImage && (
        <div className="relative w-full h-32 sm:h-36 overflow-hidden bg-slate-900/5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={data.image!}
            alt={data.title || data.domain}
            onError={() => setImageError(true)}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
            loading="lazy"
          />
        </div>
      )}

      {/* Text Meta Container */}
      <div className="p-2.5 space-y-1">
        {/* Domain pill & Favicon */}
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500 font-medium">
          {data.favicon ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={data.favicon}
              alt=""
              className="w-3.5 h-3.5 rounded-xs shrink-0 object-contain"
              onError={(e) => {
                (e.currentTarget as HTMLElement).style.display = "none";
              }}
            />
          ) : (
            <svg
              className="w-3.5 h-3.5 text-slate-400 shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"
              />
            </svg>
          )}
          <span className="truncate">{data.siteName || data.domain}</span>
          <svg
            className="w-3 h-3 ml-auto text-slate-400 group-hover:text-emerald-700 transition-colors shrink-0"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
            />
          </svg>
        </div>

        {/* Title */}
        {data.title && (
          <h4 className="text-xs sm:text-sm font-bold text-slate-900 line-clamp-1 leading-snug group-hover:text-emerald-800 transition-colors">
            {data.title}
          </h4>
        )}

        {/* Description */}
        {data.description && (
          <p className="text-[11px] text-slate-600 line-clamp-2 leading-relaxed">
            {data.description}
          </p>
        )}
      </div>
    </a>
  );
};
