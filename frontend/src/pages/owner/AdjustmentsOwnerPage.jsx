import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getAdjustments, approveAdjustment, rejectAdjustment } from '../../api/adjustments'
import PageHeader from '../../components/PageHeader'
import EmptyState from '../../components/EmptyState'
import ConfirmDialog from '../../components/ConfirmDialog'
import CardSkeleton from '../../components/CardSkeleton'
import { format } from 'date-fns'

const SERVER_PAGE_SIZE = 50

export default function AdjustmentsOwnerPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [confirmAction, setConfirmAction] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['adjustments', page],
    queryFn: () => getAdjustments({ page }).then((r) => r.data),
    refetchInterval: 30_000,
  })

  const adjustments = data?.results ?? []
  const totalCount = data?.count ?? 0
  const totalPages = Math.ceil(totalCount / SERVER_PAGE_SIZE)

  useEffect(() => {
    if (page > 1 && adjustments.length === 0) setPage((p) => p - 1)
  }, [adjustments.length, page])

  const approveMutation = useMutation({
    mutationFn: approveAdjustment,
    onSuccess: () => { qc.invalidateQueries(['adjustments']); setConfirmAction(null) },
  })
  const rejectMutation = useMutation({
    mutationFn: rejectAdjustment,
    onSuccess: () => { qc.invalidateQueries(['adjustments']); setConfirmAction(null) },
  })

  const STATUS_LABEL = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected' }
  const statusBadge = (s) => {
    const c = { pending: 'text-warning bg-warning/10', approved: 'text-success bg-success/10', rejected: 'text-danger bg-danger/10' }
    return <span className={`text-xs px-2 py-0.5 rounded-full font-mono ${c[s]}`}>{STATUS_LABEL[s] ?? s}</span>
  }

  if (isLoading) return (
    <div className="space-y-6">
      <PageHeader title="Adjustment Requests" />
      <CardSkeleton count={3} />
    </div>
  )

  const isApprove = confirmAction?.type === 'approve'
  const adj = confirmAction?.adjustment

  return (
    <div className="space-y-6">
      <PageHeader title="Adjustment Requests" />
      {adjustments.length === 0 && totalCount === 0 ? (
        <EmptyState message="No adjustment requests pending." />
      ) : (
        <>
          <div className="space-y-3">
            {adjustments.map((a) => (
              <div key={a.id} className="bg-surface border border-border rounded-lg p-4">
                <div className="flex items-start justify-between mb-2">
                  <div>
                    <p className="font-medium text-text">{a.item_name}</p>
                    <p className="text-sm text-text-muted mt-0.5">
                      Flagged by {a.flagged_by_name}
                      {a.flagged_at && (
                        <span className="ml-1 text-xs font-mono text-text-muted/70">
                          · {format(new Date(a.flagged_at), 'dd MMM HH:mm')}
                        </span>
                      )}
                    </p>
                    {a.reviewed_by_name && a.reviewed_at && (
                      <p className="text-xs text-text-muted mt-0.5">
                        Reviewed by {a.reviewed_by_name}
                        <span className="ml-1 font-mono text-text-muted/70">
                          · {format(new Date(a.reviewed_at), 'dd MMM HH:mm')}
                        </span>
                      </p>
                    )}
                  </div>
                  {statusBadge(a.status)}
                </div>
                <div className="grid grid-cols-3 gap-3 text-sm mt-3">
                  <div>
                    <p className="text-text-muted text-xs">System Balance</p>
                    <p className="font-mono">{a.system_balance} {a.item_unit}</p>
                  </div>
                  <div>
                    <p className="text-text-muted text-xs">Physical Count</p>
                    <p className="font-mono">{a.physical_count} {a.item_unit}</p>
                  </div>
                  <div>
                    <p className="text-text-muted text-xs">Difference</p>
                    <p className={`font-mono ${Number(a.physical_count) - Number(a.system_balance) !== 0 ? 'text-warning' : 'text-text'}`}>
                      {(Number(a.physical_count) - Number(a.system_balance)).toFixed(3)}
                    </p>
                  </div>
                </div>
                <p className="text-sm text-text mt-2">{a.reason}</p>
                {a.status === 'pending' && (
                  <>
                    <div className="flex gap-3 mt-3">
                      <button
                        onClick={() => setConfirmAction({ type: 'approve', adjustment: a })}
                        className="bg-success text-white px-4 py-2 rounded text-sm font-medium"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => setConfirmAction({ type: 'reject', adjustment: a })}
                        className="border border-danger text-danger px-4 py-2 rounded text-sm font-medium"
                      >
                        Reject
                      </button>
                    </div>
                    <p className="text-xs text-text-muted mt-2">Approving will update the system balance to match the physical count.</p>
                  </>
                )}
              </div>
            ))}
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>Showing {(page - 1) * SERVER_PAGE_SIZE + 1}–{Math.min(page * SERVER_PAGE_SIZE, totalCount)} of {totalCount}</span>
              <div className="flex gap-2">
                <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}
                  className="px-2 py-1 border border-border rounded disabled:opacity-40 hover:bg-bg">Prev</button>
                <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                  className="px-2 py-1 border border-border rounded disabled:opacity-40 hover:bg-bg">Next</button>
              </div>
            </div>
          )}
        </>
      )}

      <ConfirmDialog
        open={!!confirmAction}
        title={isApprove ? `Approve adjustment for "${adj?.item_name}"?` : `Reject adjustment for "${adj?.item_name}"?`}
        message={isApprove
          ? `The system balance will be updated from ${adj?.system_balance} to ${adj?.physical_count} ${adj?.item_unit}. This cannot be undone.`
          : 'The reported count will be dismissed. System balance remains unchanged.'}
        confirmLabel={isApprove ? 'Approve' : 'Reject'}
        confirmVariant={isApprove ? 'success' : 'danger'}
        onConfirm={() => isApprove ? approveMutation.mutate(adj.id) : rejectMutation.mutate(adj.id)}
        onCancel={() => setConfirmAction(null)}
      />
    </div>
  )
}
