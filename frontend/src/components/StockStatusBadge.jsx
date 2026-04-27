/**
 * StockStatusBadge
 * Green  — balance >= reorderLevel
 * Amber  — balance >= reorderLevel * 0.8 AND balance < reorderLevel
 * Red    — balance < reorderLevel * 0.8
 * All transitions animate over 300ms ease-out
 */
export default function StockStatusBadge({ balance, reorderLevel }) {
  const b = Number(balance)
  const r = Number(reorderLevel)

  let color = 'bg-success/15 text-success'
  let label = 'OK'

  if (r > 0) {
    if (b < r * 0.8) {
      color = 'bg-danger/15 text-danger'
      label = 'Low'
    } else if (b < r) {
      color = 'bg-warning/15 text-warning'
      label = 'Low Soon'
    }
  }

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-mono font-medium transition-all duration-300 ease-out ${color}`}
    >
      {label}
    </span>
  )
}
