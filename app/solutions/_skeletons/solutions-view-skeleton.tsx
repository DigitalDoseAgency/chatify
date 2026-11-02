export function SolutionsViewSkeleton() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-12 animate-pulse">
      {/* Top 2-Column Hero Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-4 pb-6">
        <div className="lg:col-span-7 space-y-5">
          <div className="h-7 w-48 bg-pink-100 rounded-full" />
          <div className="h-14 w-4/5 bg-slate-200 rounded-2xl" />
          <div className="h-6 w-3/5 bg-slate-100 rounded-lg" />
          <div className="flex gap-4 pt-2">
            <div className="h-12 w-36 bg-emerald-200 rounded-xl" />
            <div className="h-12 w-32 bg-slate-200 rounded-xl" />
          </div>
        </div>
        <div className="lg:col-span-5 h-[340px] bg-slate-100 rounded-3xl" />
      </div>

      {/* Hero Bento Spotlight Card Skeleton */}
      <div className="rounded-3xl border border-slate-200 bg-white p-8 space-y-8">
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-slate-200" />
            <div className="h-6 w-36 bg-slate-200 rounded-full" />
          </div>
          <div className="h-10 w-2/3 bg-slate-200 rounded-xl" />
          <div className="h-5 w-4/5 bg-slate-100 rounded-lg" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="h-24 bg-slate-50 border border-slate-200/80 rounded-2xl" />
          <div className="h-24 bg-slate-50 border border-slate-200/80 rounded-2xl" />
          <div className="h-24 bg-slate-50 border border-slate-200/80 rounded-2xl" />
        </div>
      </div>

      {/* Bento Grid & Simulator Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-44 bg-white border border-slate-200 rounded-2xl p-5" />
          ))}
        </div>
        <div className="lg:col-span-5 h-[480px] bg-slate-900 rounded-[2.5rem] border-4 border-slate-800" />
      </div>
    </div>
  );
}
