export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-48 bg-rule rounded-lg" />
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-line p-5 h-28" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <div className="grid grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-line h-48" />
            <div className="bg-white rounded-2xl border border-line h-48" />
          </div>
          <div className="bg-white rounded-2xl border border-line h-64" />
        </div>
        <div className="space-y-6">
          <div className="bg-white rounded-2xl border border-line h-48" />
          <div className="bg-white rounded-2xl border border-line h-48" />
        </div>
      </div>
    </div>
  )
}
