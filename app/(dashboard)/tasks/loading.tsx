export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-24 bg-slate-100 rounded-lg" />
          <div className="h-4 w-16 bg-slate-100 rounded" />
        </div>
        <div className="h-9 w-24 bg-slate-100 rounded-lg" />
      </div>
      <div className="flex gap-3">
        <div className="h-10 w-72 bg-slate-100 rounded-lg" />
        <div className="h-10 w-36 bg-slate-100 rounded-lg" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[...Array(2)].map((_, i) => (
          <div key={i} className="space-y-3">
            <div className="h-6 w-28 bg-slate-100 rounded-full" />
            {[...Array(3)].map((_, j) => (
              <div key={j} className="bg-white rounded-2xl border border-slate-100 h-24" />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}
