import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import ConfirmScreen from '../../components/ConfirmScreen'
import SearchableSelect from '../../components/SearchableSelect'
import { useTransactionForm } from '../../hooks/useTransactionForm'
import { format } from 'date-fns'

const PURPOSES = [
  { value: 'production_issue', label: 'Production Issue' },
  { value: 'wastage', label: 'Wastage' },
  { value: 'other', label: 'Other' },
]
const emptyForm = () => ({ item: '', quantity: '', purpose: 'production_issue', wastage_reason: '', transaction_date: format(new Date(), 'yyyy-MM-dd') })

export default function StockOutPage() {
  const [form, setForm] = useState(emptyForm)
  const { data: items = [] } = useQuery({ queryKey: ['items-all'], queryFn: () => import('../../api/inventory').then(m => m.getItemsAll()).then(r => r.data) })
  const selectedItem = items.find((i) => String(i.id) === String(form.item))

  const { confirming, setConfirming, error, setError, successMsg, submit, loading } = useTransactionForm({
    type: 'outward',
    buildPayload: (f) => ({ ...f, type: 'outward' }),
    onSuccess: () => setForm(emptyForm()),
  })

  const handleProceed = (e) => {
    e.preventDefault()
    if (form.purpose === 'wastage' && !form.wastage_reason) { setError('Wastage reason is required.'); return }
    if (selectedItem && parseFloat(form.quantity) > parseFloat(selectedItem.current_balance)) {
      setError(`Quantity exceeds current stock (${selectedItem.current_balance} ${selectedItem.unit}).`)
      return
    }
    setError('')
    setConfirming(true)
  }

  const itemOptions = items.map((i) => ({ value: i.id, label: `${i.name} (${i.current_balance} ${i.unit})` }))

  const confirmData = {
    'Item': selectedItem?.name,
    'Quantity': `${form.quantity} ${selectedItem?.unit || ''}`,
    'Purpose': PURPOSES.find((p) => p.value === form.purpose)?.label,
    'Wastage Reason': form.wastage_reason || undefined,
    'Date': form.transaction_date,
  }

  return (
    <div className="p-4 max-w-sm mx-auto">
      <h1 className="font-heading font-semibold text-lg text-text mb-4">Stock Out</h1>

      {error && <div className="bg-danger/10 border border-danger/30 text-danger text-sm rounded px-3 py-2 mb-4">{error}</div>}
      {successMsg && <div className="bg-success/10 border border-success/30 text-success text-sm rounded px-3 py-2 mb-4">{successMsg}</div>}

      <form onSubmit={handleProceed} className="space-y-4">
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
          <label className="block text-sm text-text-muted mb-1">Quantity *</label>
          <input type="number" min="0.001" step="0.001"
            max={selectedItem?.current_balance}
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary font-mono min-h-[52px]" required />
        </div>
        <div>
          <label className="block text-sm text-text-muted mb-1">Purpose *</label>
          <select value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary min-h-[52px]">
            {PURPOSES.map((p) => <option key={p.value} value={p.value}>{p.label}</option>)}
          </select>
        </div>
        {form.purpose === 'wastage' && (
          <div>
            <label className="block text-sm text-text-muted mb-1">Wastage Reason *</label>
            <textarea value={form.wastage_reason} onChange={(e) => setForm({ ...form, wastage_reason: e.target.value })}
              rows={2} required
              className="w-full border border-border rounded px-3 py-2 text-sm bg-bg focus:outline-none focus:border-primary resize-none" />
          </div>
        )}
        <div>
          <label className="block text-sm text-text-muted mb-1">Date *</label>
          <input type="date" value={form.transaction_date}
            onChange={(e) => setForm({ ...form, transaction_date: e.target.value })}
            className="w-full border border-border rounded px-3 py-3 text-sm bg-bg focus:outline-none focus:border-primary min-h-[52px]" required />
        </div>
        <button type="submit"
          className="w-full bg-primary text-white py-3 rounded font-medium text-sm hover:bg-primary/90 min-h-[52px]">
          Review Entry
        </button>
      </form>

      {confirming && <ConfirmScreen data={confirmData} onConfirm={() => submit(form)} onEdit={() => setConfirming(false)} loading={loading} />}
    </div>
  )
}
