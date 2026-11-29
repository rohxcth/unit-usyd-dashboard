export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="bg-slate-100 rounded-2xl h-36" />
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="bg-white rounded-2xl border border-slate-100 h-64" />
          <div className="bg-white rounded-2xl border border-slate-100 h-48" />
        </div>
        <div className="bg-white rounded-2xl border border-slate-100 h-64" />
      </div>
    </div>
  )
}
