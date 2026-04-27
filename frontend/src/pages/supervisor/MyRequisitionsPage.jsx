import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getRequisitions, cancelRequisition } from '../../api/requisitions'
import EmptyState from '../../components/EmptyState'
import ConfirmDialog from '../../components/ConfirmDialog'
import CardSkeleton from '../../components/CardSkeleton'
import { format } from 'date-fns'

export default function MyRequisitionsPage() {
  const qc = useQueryClient()
  const { data, isLoading } = useQuery({
    queryKey: ['my-requisitions'],
    queryFn: () => getRequisitions().then((r) => r.data),
    refetchInterval: 30_000,
  })
  const reqs = data?.results ?? data ?? []

  const [cancelTarget, setCancelTarget] = useState(null)

  const cancelMutation = useMutation({
    mutationFn: cancelRequisition,
    onSuccess: () => { qc.invalidateQueries(['my-requisitions']); setCancelTarget(null) },
  })

  const STATUS_LABEL = { pending: 'Pending', fulfilled: 'Issued', cancelled: 'Cancelled' }
  const statusColor = {
    pending: 'text-warning bg-warning/10',
    fulfilled: 'text-success bg-success/10',
    cancelled: 'text-text-muted bg-bg',
  }

  if (isLoading) return <CardSkeleton count={4} />

  return (
    <div className="p-4">
      <h1 className="font-heading font-semibold text-lg text-text mb-4">My Requests</h1>
      {reqs.length === 0 ? (
        <EmptyState message="No requests yet." />
      ) : (
        <div className="space-y-3">
          {reqs.map((r) => (
            <div key={r.id} className="bg-surface border border-border rounded-lg p-4">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-medium text-text">{r.item_name}</p>
                  <p className="font-mono text-sm text-text-muted mt-0.5">{r.quantity_requested} {r.item_unit}</p>
                </div>
                <span className={`text-xs px-2 py-0.5 rounded-full font-mono ${statusColor[r.status]}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
              </div>
              <p className="text-xs text-text-muted mt-2 font-mono">{format(new Date(r.raised_at), 'dd MMM HH:mm')}</p>
              {r.status === 'pending' && (
                <button onClick={() => setCancelTarget(r)}
                  className="mt-3 text-xs text-danger hover:underline">Cancel</button>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={!!cancelTarget}
        title={`Cancel request for "${cancelTarget?.item_name}"?`}
        message="This will cancel the request. The store team will no longer see it as pending."
        confirmLabel="Cancel Request"
        onConfirm={() => cancelMutation.mutate(cancelTarget.id)}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  )
}
