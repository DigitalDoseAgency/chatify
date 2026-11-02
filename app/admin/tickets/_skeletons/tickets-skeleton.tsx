import React from "react";

export default function TicketsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Header Skeleton */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-slate-200/80">
        <div className="space-y-2">
          <div className="h-6 w-56 bg-slate-200 rounded-md" />
          <div className="h-3.5 w-80 bg-slate-100 rounded" />
        </div>
        <div className="flex items-center gap-2">
          <div className="h-8 w-28 bg-slate-100 rounded-lg" />
          <div className="h-8 w-28 bg-slate-100 rounded-lg" />
        </div>
      </div>

      {/* Metric Cards Skeleton */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="p-4 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-3"
          >
            <div className="flex items-center justify-between">
              <div className="h-3 w-24 bg-slate-200 rounded" />
              <div className="h-3.5 w-3.5 bg-slate-200 rounded" />
            </div>
            <div className="flex items-baseline gap-2">
              <div className="h-7 w-12 bg-slate-200 rounded" />
              <div className="h-3 w-16 bg-slate-100 rounded" />
            </div>
          </div>
        ))}
      </div>

      {/* Segmented Tab Row Skeleton */}
      <div className="h-10 bg-slate-100 rounded-xl w-full max-w-lg" />

      {/* Toolbar Skeleton */}
      <div className="p-3.5 rounded-xl bg-white border border-slate-200/80 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="flex-1 h-8 bg-slate-100 rounded-lg" />
          <div className="w-28 h-8 bg-slate-100 rounded-lg" />
          <div className="w-32 h-8 bg-slate-100 rounded-lg" />
          <div className="w-28 h-8 bg-slate-100 rounded-lg" />
        </div>
      </div>

      {/* Table Skeleton */}
      <div className="rounded-xl bg-white border border-slate-200/80 shadow-2xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex items-center justify-between">
          <div className="h-3.5 w-32 bg-slate-200 rounded" />
          <div className="h-3.5 w-20 bg-slate-200 rounded" />
        </div>
        <div className="divide-y divide-slate-100">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="px-4 py-3.5 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="h-8 w-8 rounded-lg bg-slate-100" />
                <div className="space-y-1.5">
                  <div className="h-3.5 w-36 bg-slate-200 rounded" />
                  <div className="h-2.5 w-24 bg-slate-100 rounded" />
                </div>
              </div>
              <div className="h-5 w-24 bg-slate-100 rounded" />
              <div className="h-5 w-16 bg-slate-100 rounded" />
              <div className="h-5 w-20 bg-slate-100 rounded" />
              <div className="h-7 w-20 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
