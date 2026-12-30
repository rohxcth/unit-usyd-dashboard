export default function Loading() {
  return (
    <div className="space-y-5 animate-pulse">
      <div className="h-10 bg-rule rounded-xl w-48" />
      <div className="flex gap-2">
        {[1,2,3,4].map((i) => <div key={i} className="h-8 w-24 bg-rule rounded-lg" />)}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[1,2,3,4].map((i) => <div key={i} className="h-16 bg-white rounded-xl border border-line" />)}
      </div>
      <div className="space-y-3">
        {[1,2,3].map((i) => <div key={i} className="h-24 bg-white rounded-xl border border-line" />)}
      </div>
    </div>
  )
}
