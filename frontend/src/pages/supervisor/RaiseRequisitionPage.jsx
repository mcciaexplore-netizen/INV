import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { createRequisition } from '../../api/requisitions'
import SearchableSelect from '../../components/SearchableSelect'

const EMPTY = { item: '', quantity_requested: '' }

export default function RaiseRequisitionPage() {
  const qc = useQueryClient()
  const { data: items = [] } = useQuery({
    queryKey: ['items-all'],
    queryFn: () => import('../../api/inventory').then(m => m.getItemsAll()).then((r) => r.data.filter((i) => i.category === 'raw_material')),
  })

  const [form, setForm] = useState(EMPTY)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')

  const mutation = useMutation({
    mutationFn: createRequisition,
    onSuccess: () => {
      setForm(EMPTY)
      setSuccess('Request raised. Store team notified.')
      setTimeout(() => setSuccess(''), 4000)
      qc.invalidateQueries(['requisitions'])
    },
    onError: (err) => setError(err.response?.data?.detail || 'Failed to raise request.'),
  })

  const materialOptions = items.map((i) => ({ value: i.id, label: i.name }))

  return (
    <div className="p-4 max-w-sm mx-auto">
      <h1 className="font-heading font-semibold text-lg text-text mb-1">Raise Material Request</h1>
      <p className="text-sm text-text-muted mb-4">Store team will be notified immediately.</p>

      {error && <div className="bg-danger/10 border border-danger/30 text-danger text-sm rounded px-3 py-2 mb-4">{error}</div>}
      {success && <div className="bg-success/10 border border-success/30 text-success text-sm rounded px-3 py-2 mb-4">{success}</div>}

      <form onSubmit={(e) => { e.preventDefault(); if (!form.item) { setError('Please select a material.'); return } setError(''); mutation.mutate(form) }} className="space-y-4">
        <div>
          <label className="block text-sm text-text-muted mb-1">Material *</label>
          <SearchableSelect
            value={form.item}
            onChange={(v) => setForm({ ...form, item: v })}
            options={materialOptions}
            placeholder="Select material…"
          />
        </div>
        <div>
          <label className="block text-sm text-text-muted mb-1">Quantity *</label>
          <input type="number" min="0.001" step="0.001" value={form.quantity_requested}
            onChange={(e) => setForm({ ...form, quantity_requested: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary font-mono min-h-[52px]" required />
        </div>
        <button type="submit" disabled={mutation.isPending}
          className="w-full bg-primary text-white py-3 rounded font-medium text-sm min-h-[52px] disabled:opacity-60">
          {mutation.isPending ? 'Submitting…' : 'Raise Request'}
        </button>
      </form>
    </div>
  )
}
