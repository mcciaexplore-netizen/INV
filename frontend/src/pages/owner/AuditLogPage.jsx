import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getAuditLog } from '../../api/dashboard'
import PageHeader from '../../components/PageHeader'
import TableSkeleton from '../../components/TableSkeleton'
import { format } from 'date-fns'

const ACTION_TYPES = [
  { value: 'stock_in', label: 'Stock In' },
  { value: 'stock_out', label: 'Stock Out' },
  { value: 'fg_inward', label: 'FG Inward' },
  { value: 'dispatch', label: 'Dispatch' },
  { value: 'adjustment_flagged', label: 'Adjustment Flagged' },
  { value: 'adjustment_approved', label: 'Adjustment Approved' },
  { value: 'adjustment_rejected', label: 'Adjustment Rejected' },
  { value: 'requisition_raised', label: 'Requisition Raised' },
  { value: 'requisition_cancelled', label: 'Requisition Cancelled' },
  { value: 'requisition_fulfilled', label: 'Requisition Fulfilled' },
  { value: 'user_invited', label: 'User Invited' },
  { value: 'user_deactivated', label: 'User Deactivated' },
  { value: 'user_reactivated', label: 'User Reactivated' },
  { value: 'item_created', label: 'Item Created' },
  { value: 'item_updated', label: 'Item Updated' },
  { value: 'supplier_created', label: 'Supplier Created' },
  { value: 'supplier_updated', label: 'Supplier Updated' },
  { value: 'settings_updated', label: 'Settings Updated' },
]

const SERVER_PAGE_SIZE = 50

export default function AuditLogPage() {
  const [filters, setFilters] = useState({ action_type: '', date_from: '', date_to: '' })
  const [page, setPage] = useState(1)

  // Reset to page 1 when filters change
  useEffect(() => { setPage(1) }, [filters])

  const activeFilters = Object.fromEntries(Object.entries(filters).filter(([, v]) => v))

  const { data, isLoading } = useQuery({
    queryKey: ['audit-log', filters, page],
    queryFn: () => getAuditLog({ ...activeFilters, page }).then((r) => r.data),
  })

  const entries = data?.results ?? []
  const totalCount = data?.count ?? 0
  const totalPages = Math.ceil(totalCount / SERVER_PAGE_SIZE)

  return (
    <div className="space-y-6">
      <PageHeader title="Activity Log" subtitle="Complete history of all recorded actions" />

      <div className="bg-surface border border-border rounded-lg p-4 flex flex-wrap gap-3">
        <select
          value={filters.action_type}
          onChange={(e) => setFilters({ ...filters, action_type: e.target.value })}
          className="border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary w-52"
        >
          <option value="">All Actions</option>
          {ACTION_TYPES.map(({ value, label }) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </select>
        <input type="date" value={filters.date_from}
          onChange={(e) => setFilters({ ...filters, date_from: e.target.value })}
          className="border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary" />
        <input type="date" value={filters.date_to}
          onChange={(e) => setFilters({ ...filters, date_to: e.target.value })}
          className="border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary" />
        <button onClick={() => setFilters({ action_type: '', date_from: '', date_to: '' })}
          className="text-sm text-text-muted hover:text-text">Clear</button>
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} cols={4} />
      ) : entries.length === 0 ? (
        <p className="text-text-muted text-sm">No entries found.</p>
      ) : (
        <>
          <div className="bg-surface border border-border rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border">
                <tr>{['When', 'User', 'Action', 'Entity'].map((h) => (
                  <th key={h} className="text-left px-4 py-3 text-text-muted text-xs uppercase font-medium">{h}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-border">
                {entries.map((e) => (
                  <tr key={e.id} className="hover:bg-bg/50">
                    <td className="px-4 py-3 font-mono text-xs text-text-muted whitespace-nowrap">
                      {format(new Date(e.created_at), 'dd MMM HH:mm')}
                    </td>
                    <td className="px-4 py-3 text-text">{e.user?.name || '—'}</td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs bg-bg border border-border px-2 py-0.5 rounded text-text">
                        {e.action_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-text-muted text-xs">{e.entity_type}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-xs text-text-muted">
              <span>
                Showing {(page - 1) * SERVER_PAGE_SIZE + 1}–{Math.min(page * SERVER_PAGE_SIZE, totalCount)} of {totalCount}
              </span>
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
    </div>
  )
}
