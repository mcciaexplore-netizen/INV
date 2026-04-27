import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { getTransactions } from '../../api/transactions'
import PageHeader from '../../components/PageHeader'
import EmptyState from '../../components/EmptyState'
import TableSkeleton from '../../components/TableSkeleton'

const TYPE_LABEL = { inward: 'Stock In', outward: 'Stock Out', fg_inward: 'FG Inward', dispatch: 'Dispatch' }
const TYPE_COLOR = {
  inward:    'text-success bg-success/10',
  outward:   'text-warning bg-warning/10',
  fg_inward: 'text-primary bg-primary/10',
  dispatch:  'text-text-muted bg-bg',
}

function typeBadge(type) {
  return (
    <span className={`text-xs px-2 py-0.5 rounded font-mono ${TYPE_COLOR[type] ?? 'text-text-muted bg-bg'}`}>
      {TYPE_LABEL[type] ?? type}
    </span>
  )
}

function detail(tx) {
  if (tx.type === 'inward') return [tx.supplier_name, tx.challan_ref].filter(Boolean).join(' · ') || '—'
  if (tx.type === 'dispatch') return tx.customer_name || '—'
  if (tx.type === 'outward') {
    const base = tx.purpose ?? ''
    return tx.wastage_reason ? `${base} — ${tx.wastage_reason}` : base || '—'
  }
  return '—'
}

const SERVER_PAGE_SIZE = 50

export default function TransactionLogPage() {
  const [typeFilter, setTypeFilter] = useState('')
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [page, setPage] = useState(1)

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  // Reset to page 1 on any filter change
  useEffect(() => { setPage(1) }, [typeFilter, debouncedSearch])

  const { data, isLoading } = useQuery({
    queryKey: ['transactions', typeFilter, debouncedSearch, page],
    queryFn: () => getTransactions({
      type: typeFilter || undefined,
      search: debouncedSearch || undefined,
      page,
    }).then((r) => r.data),
  })

  const txns = data?.results ?? []
  const totalCount = data?.count ?? 0
  const totalPages = Math.ceil(totalCount / SERVER_PAGE_SIZE)

  return (
    <div className="space-y-4">
      <PageHeader title="Transaction Log" />

      <div className="flex gap-3 flex-wrap">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search item…"
          className="border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary w-48"
        />
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary"
        >
          <option value="">All Types</option>
          <option value="inward">Stock In</option>
          <option value="outward">Stock Out</option>
          <option value="fg_inward">FG Inward</option>
          <option value="dispatch">Dispatch</option>
        </select>
      </div>

      {isLoading ? (
        <TableSkeleton rows={8} cols={6} />
      ) : txns.length === 0 ? (
        <EmptyState message="No transactions found." />
      ) : (
        <>
          <div className="bg-surface border border-border rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border">
                <tr>
                  {['Date', 'Type', 'Item', 'Qty', 'Details', 'By'].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-text-muted text-xs uppercase font-medium whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {txns.map((tx) => (
                  <tr key={tx.id} className="hover:bg-bg/50">
                    <td className="px-4 py-3 text-xs font-mono text-text-muted whitespace-nowrap">
                      {format(new Date(tx.transaction_date), 'dd MMM yyyy')}
                    </td>
                    <td className="px-4 py-3">{typeBadge(tx.type)}</td>
                    <td className="px-4 py-3 font-medium text-text">{tx.item_name}</td>
                    <td className="px-4 py-3 font-mono">{tx.quantity} {tx.item_unit}</td>
                    <td className="px-4 py-3 text-text-muted text-xs">{detail(tx)}</td>
                    <td className="px-4 py-3 text-text-muted text-xs">{tx.user_name}</td>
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
