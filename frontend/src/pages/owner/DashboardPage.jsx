import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { getDashboardSummary } from '../../api/dashboard'
import StockStatusBadge from '../../components/StockStatusBadge'
import PageHeader from '../../components/PageHeader'
import { format } from 'date-fns'

const TYPE_LABEL = { inward: 'Stock In', outward: 'Stock Out', fg_inward: 'FG Inward', dispatch: 'Dispatch' }

function MetricCard({ label, value, sub, variant }) {
  const colors = {
    default: 'border-border',
    danger: 'border-danger/40 bg-danger/5',
    warning: 'border-warning/40 bg-warning/5',
    success: 'border-success/40 bg-success/5',
  }
  return (
    <div className={`bg-surface border rounded-lg px-5 py-4 transition-all ${colors[variant || 'default']}`}>
      <p className="text-xs text-text-muted uppercase tracking-wide">{label}</p>
      <p className="font-mono text-2xl font-semibold text-text mt-1">{value}</p>
      {sub && <p className="text-xs text-text-muted mt-1">{sub}</p>}
    </div>
  )
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1,2,3,4].map((i) => (
          <div key={i} className="bg-surface border border-border rounded-lg px-5 py-4 space-y-2">
            <div className="h-3 bg-border/50 rounded w-20" />
            <div className="h-7 bg-border/40 rounded w-12" />
          </div>
        ))}
      </div>
      <div className="bg-surface border border-border rounded-lg p-5 space-y-3">
        {[1,2,3].map((i) => <div key={i} className="h-4 bg-border/40 rounded w-full" />)}
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => getDashboardSummary().then((r) => r.data),
    refetchInterval: 30_000,
  })

  if (isLoading) return <DashboardSkeleton />
  if (!data) return null

  return (
    <div className="space-y-6 animate-[fadeIn_300ms_ease-out]">
      <PageHeader title="Dashboard" />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <MetricCard label="Total Items" value={data.total_items} />
        <MetricCard
          label="Needs Reorder"
          value={data.items_below_reorder_count}
          variant={data.items_below_reorder_count > 0 ? 'danger' : 'default'}
        />
        <MetricCard
          label="Near Reorder"
          value={data.items_approaching_reorder_count}
          variant={data.items_approaching_reorder_count > 0 ? 'warning' : 'default'}
        />
        <MetricCard
          label="Pending Actions"
          value={data.pending_adjustments + data.pending_requisitions}
          sub={`${data.pending_adjustments} adj · ${data.pending_requisitions} req`}
          variant={(data.pending_adjustments + data.pending_requisitions) > 0 ? 'warning' : 'default'}
        />
      </div>

      {data.items_below_reorder.length > 0 && (
        <div className="bg-surface border border-danger/30 rounded-lg p-5">
          <h2 className="font-heading font-semibold text-sm text-danger mb-3">Items Needing Reorder</h2>
          <div className="space-y-1">
            {data.items_below_reorder.map((item) => (
              <Link key={item.id} to="/items"
                className="flex items-center justify-between text-sm hover:bg-bg/50 -mx-2 px-2 py-1.5 rounded transition-colors">
                <span className="text-text">{item.name}</span>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-danger">{item.current_balance} {item.unit}</span>
                  <StockStatusBadge balance={item.current_balance} reorderLevel={item.reorder_level} />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      <div>
        <h2 className="font-heading font-semibold text-sm text-text-muted uppercase tracking-wide mb-3">
          Recent Movements
        </h2>
        <div className="bg-surface border border-border rounded-lg divide-y divide-border">
          {data.recent_transactions.length === 0 ? (
            <p className="px-4 py-4 text-sm text-text-muted">No transactions yet.</p>
          ) : (
            data.recent_transactions.map((tx) => (
              <div key={tx.id} className="px-4 py-3 flex items-center justify-between text-sm">
                <div>
                  <span className="font-medium text-text">{tx.item_name}</span>
                  <span className="text-text-muted ml-2">{TYPE_LABEL[tx.type] ?? tx.type}</span>
                </div>
                <div className="text-right">
                  <span className="font-mono text-text">{tx.quantity} {tx.item_unit}</span>
                  <p className="text-xs text-text-muted">{tx.user_name}</p>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
