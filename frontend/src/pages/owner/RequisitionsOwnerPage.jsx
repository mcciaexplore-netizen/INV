import { useState, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getRequisitions, fulfilRequisition } from '../../api/requisitions'
import PageHeader from '../../components/PageHeader'
import EmptyState from '../../components/EmptyState'
import ConfirmDialog from '../../components/ConfirmDialog'
import TableSkeleton from '../../components/TableSkeleton'
import { format } from 'date-fns'

const SERVER_PAGE_SIZE = 50

export default function RequisitionsOwnerPage() {
  const qc = useQueryClient()
  const [page, setPage] = useState(1)
  const [fulfilTarget, setFulfilTarget] = useState(null)

  const { data, isLoading } = useQuery({
    queryKey: ['requisitions', page],
    queryFn: () => getRequisitions({ page }).then((r) => r.data),
    refetchInterval: 30_000,
  })

  const reqs = data?.results ?? []
  const totalCount = data?.count ?? 0
  const totalPages = Math.ceil(totalCount / SERVER_PAGE_SIZE)

  // If a fulfil/cancel causes the last item on a non-first page to disappear, go back one page
  useEffect(() => {
    if (page > 1 && reqs.length === 0) setPage((p) => p - 1)
  }, [reqs.length, page])

  const fulfilMutation = useMutation({
    mutationFn: fulfilRequisition,
    onSuccess: () => { qc.invalidateQueries(['requisitions']); setFulfilTarget(null) },
  })

  const STATUS_LABEL = { pending: 'Pending', fulfilled: 'Issued', cancelled: 'Cancelled' }
  const statusBadge = (s) => {
    const c = { pending: 'text-warning bg-warning/10', fulfilled: 'text-success bg-success/10', cancelled: 'text-text-muted bg-bg' }
    return <span className={`text-xs px-2 py-0.5 rounded-full font-mono ${c[s]}`}>{STATUS_LABEL[s] ?? s}</span>
  }

  if (isLoading) return (
    <div className="space-y-6">
      <PageHeader title="Material Requests" />
      <TableSkeleton rows={5} cols={7} />
    </div>
  )

  return (
    <div className="space-y-6">
      <PageHeader title="Material Requests" />
      {reqs.length === 0 && totalCount === 0 ? (
        <EmptyState message="No requests yet." />
      ) : (
        <>
          <div className="bg-surface border border-border rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border">
                <tr>{['Item', 'Qty', 'Raised By', 'Date', 'Status', 'Fulfilled By', 'Action'].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-text-muted text-xs uppercase font-medium whitespace-nowrap">{h}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-border">
                {reqs.map((r) => (
                  <tr key={r.id} className="hover:bg-bg/50">
                    <td className="px-4 py-3 font-medium text-text">{r.item_name}</td>
                    <td className="px-4 py-3 font-mono">{r.quantity_requested} {r.item_unit}</td>
                    <td className="px-4 py-3 text-text-muted">{r.raised_by_name}</td>
                    <td className="px-4 py-3 text-text-muted text-xs font-mono whitespace-nowrap">
                      {format(new Date(r.raised_at), 'dd MMM HH:mm')}
                    </td>
                    <td className="px-4 py-3">{statusBadge(r.status)}</td>
                    <td className="px-4 py-3 text-text-muted">
                      {r.fulfilled_by_name || '—'}
                      {r.fulfilled_at && (
                        <span className="block text-xs font-mono text-text-muted/70 mt-0.5">
                          {format(new Date(r.fulfilled_at), 'dd MMM HH:mm')}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {r.status === 'pending' && (
                        <button onClick={() => setFulfilTarget(r)}
                          className="text-xs text-primary hover:underline">
                          Fulfil
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
        open={!!fulfilTarget}
        title={`Fulfil request for "${fulfilTarget?.item_name}"?`}
        message={`This will mark ${fulfilTarget?.quantity_requested} ${fulfilTarget?.item_unit} as issued to ${fulfilTarget?.raised_by_name}. Stock will be deducted accordingly.`}
        confirmLabel="Fulfil"
        confirmVariant="success"
        onConfirm={() => fulfilMutation.mutate(fulfilTarget.id)}
        onCancel={() => setFulfilTarget(null)}
      />
    </div>
  )
}
