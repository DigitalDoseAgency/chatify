import React from "react";

export function SolutionsViewSkeleton() {
  return (
    <div className="space-y-10 animate-pulse">
      {/* 2. Business Solutions Grid Skeleton */}
      <div className="bg-slate-50 py-10 sm:py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
          <div className="h-8 w-64 bg-slate-200 rounded-xl mx-auto" />
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-72 bg-white rounded-2xl border border-slate-200 p-6" />
            ))}
          </div>
        </div>
      </div>

      {/* 3. Alternating Goals Skeleton */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="h-64 bg-slate-100 rounded-2xl" />
          <div className="h-80 bg-white border border-slate-200 rounded-2xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
          <div className="h-80 bg-white border border-slate-200 rounded-2xl" />
          <div className="h-64 bg-slate-100 rounded-2xl" />
        </div>
      </div>
    </div>
  );
}
