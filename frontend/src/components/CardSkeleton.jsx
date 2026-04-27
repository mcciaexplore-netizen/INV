export default function CardSkeleton({ count = 3 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-surface border border-border rounded-lg p-4 space-y-3 animate-pulse">
          <div className="flex items-start justify-between">
            <div className="space-y-2 flex-1">
              <div className="h-4 bg-border/50 rounded w-40" />
              <div className="h-3 bg-border/40 rounded w-24" />
            </div>
            <div className="h-5 bg-border/40 rounded-full w-16 ml-4" />
          </div>
          <div className="h-3 bg-border/30 rounded w-full" />
          <div className="h-3 bg-border/30 rounded w-3/4" />
        </div>
      ))}
    </div>
  )
}
