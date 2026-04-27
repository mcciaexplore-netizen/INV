import { useQuery } from '@tanstack/react-query'
import { getMyAuditLog } from '../../api/dashboard'
import CardSkeleton from '../../components/CardSkeleton'
import { format } from 'date-fns'

export default function MyActivityPage() {
  const { data: entries = [], isLoading } = useQuery({
    queryKey: ['my-activity'],
    queryFn: () => getMyAuditLog().then((r) => r.data?.results || r.data),
  })

  return (
    <div className="p-4">
      <h1 className="font-heading font-semibold text-lg text-text mb-4">My Activity</h1>
      {isLoading ? (
        <CardSkeleton count={5} />
      ) : entries.length === 0 ? (
        <p className="text-text-muted text-sm text-center py-8">No activity yet.</p>
      ) : (
        <div className="space-y-2">
          {entries.map((e) => (
            <div key={e.id} className="bg-surface border border-border rounded-lg px-4 py-3 text-sm">
              <div className="flex justify-between">
                <span className="font-mono text-xs bg-bg border border-border px-2 py-0.5 rounded">{e.action_type}</span>
                <span className="text-xs text-text-muted font-mono">{format(new Date(e.created_at), 'dd MMM HH:mm')}</span>
              </div>
              <p className="text-text-muted text-xs mt-1">{e.entity_type}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
