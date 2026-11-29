export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="flex items-center justify-between">
        <div className="space-y-2">
          <div className="h-8 w-32 bg-slate-100 rounded-lg" />
          <div className="h-4 w-16 bg-slate-100 rounded" />
        </div>
        <div className="h-9 w-32 bg-slate-100 rounded-lg" />
      </div>
      <div className="space-y-3">
        {[...Array(5)].map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-slate-100 h-20" />
        ))}
      </div>
    </div>
  )
}
