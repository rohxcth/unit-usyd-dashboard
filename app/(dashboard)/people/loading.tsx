export default function Loading() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-8 w-24 bg-rule rounded-lg" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <div key={i} className="bg-white rounded-2xl border border-line h-28" />
        ))}
      </div>
    </div>
  )
}
