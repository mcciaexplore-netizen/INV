import { useState, useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getCurrentStock } from '../../api/inventory'
import StockStatusBadge from '../../components/StockStatusBadge'
import CardSkeleton from '../../components/CardSkeleton'

export default function CurrentStockPage() {
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [category, setCategory] = useState('')

  // Debounce: only fire the API call 300ms after the user stops typing
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  const { data: items = [], isLoading } = useQuery({
    queryKey: ['stock', debouncedSearch, category],
    queryFn: () => getCurrentStock({
      search: debouncedSearch || undefined,
      category: category || undefined,
    }).then((r) => r.data.results ?? r.data),
  })

  return (
    <div className="p-4">
      <h1 className="font-heading font-semibold text-lg text-text mb-4">Current Stock</h1>

      <div className="flex gap-2 mb-4">
        <input value={search} onChange={(e) => setSearch(e.target.value)}
          placeholder="Search items…"
          className="flex-1 border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary" />
        <select value={category} onChange={(e) => setCategory(e.target.value)}
          className="border border-border rounded px-3 py-2.5 text-sm bg-bg focus:outline-none focus:border-primary">
          <option value="">All</option>
          <option value="raw_material">Raw Material</option>
          <option value="finished_good">Finished Good</option>
          <option value="consumable">Consumable</option>
        </select>
      </div>

      {isLoading ? (
        <CardSkeleton count={6} />
      ) : items.length === 0 ? (
        <p className="text-text-muted text-sm text-center py-8">No items found.</p>
      ) : (
        <div className="space-y-2">
          {items.map((item) => (
            <div key={item.id} className="bg-surface border border-border rounded-lg px-4 py-3 flex items-center justify-between">
              <div>
                <p className="font-medium text-text text-sm">{item.name}</p>
                <p className="text-xs text-text-muted capitalize">{item.category.replace('_', ' ')}</p>
              </div>
              <div className="text-right flex items-center gap-3">
                <div>
                  <p className="font-mono text-text font-semibold">{item.current_balance ?? 0}</p>
                  <p className="text-xs text-text-muted">{item.unit}</p>
                </div>
                <StockStatusBadge balance={item.current_balance ?? 0} reorderLevel={item.reorder_level} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
