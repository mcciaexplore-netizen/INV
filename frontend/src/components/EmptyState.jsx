export default function EmptyState({ message = 'Nothing here yet.', action }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <p className="text-text-muted text-sm">{message}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}
