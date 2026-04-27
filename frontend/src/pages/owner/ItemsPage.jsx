import { useState, useRef, useEffect } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { getItems, createItem, updateItem, deleteItem } from '../../api/inventory'
import StockStatusBadge from '../../components/StockStatusBadge'
import PageHeader from '../../components/PageHeader'
import EmptyState from '../../components/EmptyState'
import ConfirmDialog from '../../components/ConfirmDialog'
import TableSkeleton from '../../components/TableSkeleton'

const CATEGORIES = [
  { value: 'raw_material', label: 'Raw Material' },
  { value: 'finished_good', label: 'Finished Good' },
  { value: 'consumable', label: 'Consumable' },
]

const EMPTY_FORM = { name: '', item_code: '', category: 'raw_material', unit: '', reorder_level: '' }
const SERVER_PAGE_SIZE = 50

export default function ItemsPage() {
  const qc = useQueryClient()

  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState(null)
  const [form, setForm] = useState(EMPTY_FORM)
  const [error, setError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [catFilter, setCatFilter] = useState('')
  const [page, setPage] = useState(1)
  const formRef = useRef(null)

  // Debounce search so we only fire a request after the user stops typing
  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300)
    return () => clearTimeout(t)
  }, [search])

  // Reset to page 1 whenever filters change
  useEffect(() => { setPage(1) }, [debouncedSearch, catFilter])

  const { data, isLoading } = useQuery({
    queryKey: ['items', debouncedSearch, catFilter, page],
    queryFn: () => getItems({
      search: debouncedSearch || undefined,
      category: catFilter || undefined,
      page,
    }).then((r) => r.data),
  })

  const items = data?.results ?? []
  const totalCount = data?.count ?? 0
  const totalPages = Math.ceil(totalCount / SERVER_PAGE_SIZE)

  const saveMutation = useMutation({
    mutationFn: (data) => editing ? updateItem(editing.id, data) : createItem(data),
    onSuccess: () => {
      qc.invalidateQueries(['items'])
      setShowForm(false)
      setEditing(null)
      setForm(EMPTY_FORM)
    },
    onError: (err) => setError(err.response?.data?.name?.[0] || err.response?.data?.detail || 'Save failed.'),
  })

  const deleteMutation = useMutation({
    mutationFn: deleteItem,
    onSuccess: () => { qc.invalidateQueries(['items']); setDeleteTarget(null) },
  })

  const openAdd = () => {
    setShowForm(true); setEditing(null); setForm(EMPTY_FORM); setError('')
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  const openEdit = (item) => {
    setEditing(item)
    setForm({ name: item.name, item_code: item.item_code || '', category: item.category, unit: item.unit, reorder_level: item.reorder_level })
    setShowForm(true)
    setError('')
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)
  }

  const handleSubmit = (e) => { e.preventDefault(); setError(''); saveMutation.mutate(form) }

  if (isLoading) return (
    <div className="space-y-6">
      <PageHeader title="Items" />
      <TableSkeleton rows={6} cols={8} />
    </div>
  )

  return (
    <div className="space-y-6">
      <PageHeader
        title="Items"
        action={
          <button onClick={openAdd} className="bg-primary text-white px-4 py-2 rounded text-sm font-medium">
            + Add Item
          </button>
        }
      />

      <div className="flex gap-3 flex-wrap">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search items…"
          className="border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary w-48"
        />
        <select
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
          className="border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary"
        >
          <option value="">All Categories</option>
          {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
        </select>
      </div>

      {showForm && (
        <div ref={formRef} className="bg-surface border border-border rounded-lg p-5">
          <h2 className="font-heading font-semibold mb-4">{editing ? 'Edit Item' : 'New Item'}</h2>
          {error && <p className="text-danger text-sm mb-3">{error}</p>}
          <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm text-text-muted mb-1">Name *</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary"
                required />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Item Code</label>
              <input value={form.item_code} onChange={(e) => setForm({ ...form, item_code: e.target.value })}
                className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary" />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Category *</label>
              <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary">
                {CATEGORIES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Unit *</label>
              <input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary"
                placeholder="kg / piece / litre…" required maxLength={20} />
            </div>
            <div>
              <label className="block text-sm text-text-muted mb-1">Reorder Level *</label>
              <input type="number" min="0" step="0.001" value={form.reorder_level}
                onChange={(e) => setForm({ ...form, reorder_level: e.target.value })}
                className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary font-mono"
                required />
            </div>
            <div className="sm:col-span-2 flex gap-3 justify-end pt-2">
              <button type="button" onClick={() => { setShowForm(false); setEditing(null) }}
                className="border border-border px-4 py-2 rounded text-sm">Cancel</button>
              <button type="submit" disabled={saveMutation.isPending}
                className="bg-primary text-white px-4 py-2 rounded text-sm disabled:opacity-60">
                {saveMutation.isPending ? 'Saving…' : 'Save'}
              </button>
            </div>
          </form>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState message={debouncedSearch || catFilter ? 'No items match your filter.' : 'No items yet. Add your first item to get started.'} />
      ) : (
        <>
          <div className="bg-surface border border-border rounded-lg overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border">
                <tr>
                  {['Name', 'Code', 'Category', 'Unit', 'Balance', 'Reorder', 'Status', ''].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-text-muted font-medium text-xs uppercase tracking-wide whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-bg/50">
                    <td className="px-4 py-3 font-medium text-text whitespace-nowrap">{item.name}</td>
                    <td className="px-4 py-3 font-mono text-text-muted text-xs">{item.item_code || '—'}</td>
                    <td className="px-4 py-3 text-text-muted capitalize whitespace-nowrap">{item.category.replace('_', ' ')}</td>
                    <td className="px-4 py-3 font-mono text-text-muted">{item.unit}</td>
                    <td className="px-4 py-3 font-mono text-text">{item.current_balance ?? 0}</td>
                    <td className="px-4 py-3 font-mono text-text-muted">{item.reorder_level}</td>
                    <td className="px-4 py-3">
                      <StockStatusBadge balance={item.current_balance ?? 0} reorderLevel={item.reorder_level} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button onClick={() => openEdit(item)} className="text-xs text-primary hover:underline">Edit</button>
                        <button onClick={() => setDeleteTarget(item)} className="text-xs text-danger hover:underline">Delete</button>
                      </div>
                    </td>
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

      <ConfirmDialog
        open={!!deleteTarget}
        title={`Delete "${deleteTarget?.name}"?`}
        message="The item will be deactivated and hidden from all views. This can be reversed by support."
        confirmLabel="Delete"
        onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  )
}
