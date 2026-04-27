import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createAdjustment } from '../../api/adjustments'
import SearchableSelect from '../../components/SearchableSelect'

const EMPTY = { item: '', physical_count: '', reason: '' }

export default function AdjustmentFlagPage() {
  const qc = useQueryClient()
  const { data: items = [] } = useQuery({
    queryKey: ['items-all'],
    queryFn: () => import('../../api/inventory').then(m => m.getItemsAll()).then(r => r.data),
  })

  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const mutation = useMutation({
    mutationFn: createAdjustment,
    onSuccess: () => {
      setForm(EMPTY)
      setSuccess('Discrepancy reported. Owner will review.')
      setTimeout(() => setSuccess(''), 4000)
    },
    onError: (err) => setError(err.response?.data?.detail || 'Failed to flag adjustment.'),
  })

  const selectedItem = items.find((i) => String(i.id) === String(form.item))
  const itemOptions = items.map((i) => ({ value: i.id, label: `${i.name} (system: ${i.current_balance} ${i.unit})` }))

  return (
    <div className="p-4 max-w-sm mx-auto">
      <h1 className="font-heading font-semibold text-lg text-text mb-1">Report Discrepancy</h1>
      <p className="text-sm text-text-muted mb-4">Owner will review before any stock balance is changed.</p>

      {error && <div className="bg-danger/10 border border-danger/30 text-danger text-sm rounded px-3 py-2 mb-4">{error}</div>}
      {success && <div className="bg-success/10 border border-success/30 text-success text-sm rounded px-3 py-2 mb-4">{success}</div>}

      <form onSubmit={(e) => { e.preventDefault(); if (!form.item) { setError('Please select an item.'); return } setError(''); mutation.mutate(form) }} className="space-y-4">
        <div>
          <label className="block text-sm text-text-muted mb-1">Item *</label>
          <SearchableSelect
            value={form.item}
            onChange={(v) => setForm({ ...form, item: v })}
            options={itemOptions}
            placeholder="Select item…"
          />
        </div>

        <div>
          <label className="block text-sm text-text-muted mb-1">Physical Count *</label>
          <input type="number" min="0" step="0.001" value={form.physical_count}
            onChange={(e) => setForm({ ...form, physical_count: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary font-mono min-h-[52px]"
            required />
          {selectedItem && <p className="text-xs text-text-muted mt-1">System balance: {selectedItem.current_balance} {selectedItem.unit}</p>}
        </div>

        <div>
          <label className="block text-sm text-text-muted mb-1">Reason *</label>
          <textarea value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })}
            rows={3} required
            className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary resize-none"
            placeholder="Describe the discrepancy…" />
        </div>

        <button type="submit" disabled={mutation.isPending}
          className="w-full bg-accent text-white py-3 rounded font-medium text-sm hover:bg-accent/90 min-h-[52px] disabled:opacity-60">
          {mutation.isPending ? 'Submitting…' : 'Submit Discrepancy'}
        </button>
      </form>
    </div>
  )
}
