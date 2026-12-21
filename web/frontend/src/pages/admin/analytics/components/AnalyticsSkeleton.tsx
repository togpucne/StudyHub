export function AnalyticsSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      {/* Toolbar Skeleton */}
      <div className="bg-white border border-slate-200/80 rounded-[7px] p-4 shadow-2xs flex justify-between items-center h-16">
        <div className="h-9 w-44 bg-slate-200 rounded-[7px]" />
        <div className="h-9 w-28 bg-slate-200 rounded-[7px]" />
      </div>



      {/* 4 Charts 2x2 Skeleton */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="bg-white border border-slate-200/80 rounded-[7px] p-6 h-[400px] flex flex-col justify-between">
            <div>
              <div className="h-5 w-56 bg-slate-200 rounded mb-2" />
              <div className="h-3 w-40 bg-slate-100 rounded mb-4" />
            </div>
            <div className="h-[280px] bg-slate-100 rounded-[7px]" />
          </div>
        ))}
      </div>
    </div>
  );
}
